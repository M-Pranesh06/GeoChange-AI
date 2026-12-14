from __future__ import annotations

import base64
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path
import re

import cv2
import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg"}
ALLOWED_MIME_TYPES = {"image/png", "image/jpeg", "image/jpg"}
MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024  # 25 MB
DEFAULT_THRESHOLD = 30


class ImageValidationError(ValueError):
    """Raised when an uploaded file fails validation or decoding."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.status_code = status_code


@dataclass(frozen=True)
class DecodedImage:
    filename: str
    width: int
    height: int
    bgr: np.ndarray


@dataclass(frozen=True)
class ChangeDetectionResult:
    before_width: int
    before_height: int
    after_width: int
    after_height: int
    processed_width: int
    processed_height: int
    resized: bool
    warnings: list[str]
    changed_percentage: float
    changed_pixels: int
    total_pixels: int
    threshold: int
    mean_difference: float
    max_difference: int
    before_png_bytes: bytes
    after_png_bytes: bytes
    difference_map_png_bytes: bytes
    binary_mask_png_bytes: bytes
    red_overlay_png_bytes: bytes
    before_data_uri: str
    after_data_uri: str
    difference_map_data_uri: str
    binary_mask_data_uri: str
    red_overlay_data_uri: str


def sanitize_filename(raw_name: str | None, fallback: str) -> str:
    """Extract a safe display filename without path components or control chars."""
    if not raw_name:
        return fallback
    base = raw_name.replace("\\", "/").rsplit("/", maxsplit=1)[-1]
    cleaned = re.sub(r"[^\w.\- ]+", "_", base).strip()
    return cleaned or fallback


def validate_and_decode_image(
    raw_bytes: bytes,
    filename: str | None,
    content_type: str | None,
    slot_label: str,
    max_bytes: int = MAX_FILE_SIZE_BYTES,
) -> DecodedImage:
    """Validate uploaded bytes and decode to an OpenCV BGR uint8 array."""
    safe_name = sanitize_filename(filename, f"{slot_label}.png")
    ext = Path(safe_name).suffix.lower()
    mime = (content_type or "").lower().strip()

    if ext and ext not in ALLOWED_EXTENSIONS:
        raise ImageValidationError(
            f"{slot_label}: Unsupported file extension '{ext}' for '{safe_name}'. Please upload PNG, JPG, or JPEG.",
            status_code=400,
        )

    if mime and mime not in ALLOWED_MIME_TYPES:
        raise ImageValidationError(
            f"{slot_label}: Unsupported MIME type '{mime}' for '{safe_name}'. Please upload PNG, JPG, or JPEG.",
            status_code=400,
        )

    if not ext and not mime:
        raise ImageValidationError(
            f"{slot_label}: Could not verify image format for '{safe_name}'. Please upload PNG, JPG, or JPEG.",
            status_code=400,
        )

    if len(raw_bytes) == 0:
        raise ImageValidationError(
            f"{slot_label}: Uploaded file '{safe_name}' is empty (0 bytes).",
            status_code=400,
        )

    if len(raw_bytes) > max_bytes:
        max_mb = max_bytes / (1024 * 1024)
        raise ImageValidationError(
            f"{slot_label}: File '{safe_name}' exceeds the {max_mb:.0f} MB upload limit.",
            status_code=413,
        )

    try:
        with Image.open(BytesIO(raw_bytes)) as pil_img:
            pil_img.load()
            if pil_img.format not in {"PNG", "JPEG"}:
                raise ImageValidationError(
                    f"{slot_label}: Decoded format '{pil_img.format}' is not supported. Only PNG and JPEG are allowed.",
                    status_code=400,
                )
            transposed = ImageOps.exif_transpose(pil_img)
            rgb_img = transposed.convert("RGB")
            rgb_array = np.asarray(rgb_img, dtype=np.uint8)
    except ImageValidationError:
        raise
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ImageValidationError(
            f"{slot_label}: Unable to decode '{safe_name}' as a valid PNG or JPEG image.",
            status_code=400,
        ) from exc

    height, width = rgb_array.shape[:2]
    if width == 0 or height == 0:
        raise ImageValidationError(
            f"{slot_label}: Image '{safe_name}' has invalid dimensions ({width}x{height}).",
            status_code=400,
        )

    bgr_array = cv2.cvtColor(rgb_array, cv2.COLOR_RGB2BGR)
    return DecodedImage(
        filename=safe_name,
        width=width,
        height=height,
        bgr=bgr_array,
    )


def _encode_png_bytes(image: np.ndarray) -> bytes:
    success, encoded = cv2.imencode(".png", image)
    if not success:
        raise RuntimeError("Failed to encode processed image to PNG.")
    return encoded.tobytes()


def _bytes_to_png_data_uri(png_bytes: bytes) -> str:
    b64 = base64.b64encode(png_bytes).decode("ascii")
    return f"data:image/png;base64,{b64}"


def analyze_image_pair(
    before: DecodedImage,
    after: DecodedImage,
    threshold: int = DEFAULT_THRESHOLD,
) -> ChangeDetectionResult:
    """Compute OpenCV pixel difference, binary change mask, red overlay, and metrics."""
    if not (0 <= threshold <= 255):
        raise ImageValidationError(
            "Threshold must be an integer between 0 and 255.",
            status_code=400,
        )

    warnings: list[str] = []
    before_bgr = before.bgr
    after_bgr = after.bgr
    resized = False

    if (before.width, before.height) != (after.width, after.height):
        resized = True
        interpolation = (
            cv2.INTER_AREA
            if (after.width * after.height) > (before.width * before.height)
            else cv2.INTER_LINEAR
        )
        after_bgr = cv2.resize(
            after_bgr,
            (before.width, before.height),
            interpolation=interpolation,
        )
        warnings.append(
            f"After image ({after.width}×{after.height} px) was resized to match Before image dimensions "
            f"({before.width}×{before.height} px) for pixel comparison. Resizing adjusts pixel dimensions only "
            "and does not geographically align or co-register satellite images."
        )

    diff_bgr = cv2.absdiff(before_bgr, after_bgr)
    diff_gray = cv2.cvtColor(diff_bgr, cv2.COLOR_BGR2GRAY)

    # Colorized difference map (dark -> low change, bright orange/yellow -> high change)
    diff_heatmap = cv2.applyColorMap(diff_gray, cv2.COLORMAP_INFERNO)

    # Binary mask: 255 for changed pixels, 0 for unchanged pixels
    _, binary_mask = cv2.threshold(diff_gray, threshold, 255, cv2.THRESH_BINARY)

    # Red overlay blended onto the After image where binary_mask is active
    red_overlay = after_bgr.copy()
    changed_bool = binary_mask > 0
    if np.any(changed_bool):
        red_fill = np.zeros_like(after_bgr)
        red_fill[:, :] = (55, 55, 240)  # BGR vivid coral-red
        blended = cv2.addWeighted(after_bgr, 0.42, red_fill, 0.58, 0.0)
        red_overlay[changed_bool] = blended[changed_bool]

    total_pixels = int(binary_mask.size)
    changed_pixels = int(np.count_nonzero(binary_mask))
    changed_percentage = round((changed_pixels / total_pixels) * 100.0, 2)
    mean_difference = round(float(np.mean(diff_gray)), 2)
    max_difference = int(np.max(diff_gray))

    before_png = _encode_png_bytes(before_bgr)
    after_png = _encode_png_bytes(after_bgr)
    diff_png = _encode_png_bytes(diff_heatmap)
    mask_png = _encode_png_bytes(binary_mask)
    overlay_png = _encode_png_bytes(red_overlay)

    return ChangeDetectionResult(
        before_width=before.width,
        before_height=before.height,
        after_width=after.width,
        after_height=after.height,
        processed_width=before.width,
        processed_height=before.height,
        resized=resized,
        warnings=warnings,
        changed_percentage=changed_percentage,
        changed_pixels=changed_pixels,
        total_pixels=total_pixels,
        threshold=threshold,
        mean_difference=mean_difference,
        max_difference=max_difference,
        before_png_bytes=before_png,
        after_png_bytes=after_png,
        difference_map_png_bytes=diff_png,
        binary_mask_png_bytes=mask_png,
        red_overlay_png_bytes=overlay_png,
        before_data_uri=_bytes_to_png_data_uri(before_png),
        after_data_uri=_bytes_to_png_data_uri(after_png),
        difference_map_data_uri=_bytes_to_png_data_uri(diff_png),
        binary_mask_data_uri=_bytes_to_png_data_uri(mask_png),
        red_overlay_data_uri=_bytes_to_png_data_uri(overlay_png),
    )
