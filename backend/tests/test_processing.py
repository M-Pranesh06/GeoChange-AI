from io import BytesIO

import numpy as np
from PIL import Image
import pytest

from app.processing import (
    ImageValidationError,
    analyze_image_pair,
    sanitize_filename,
    validate_and_decode_image,
)


def _make_png_bytes(array: np.ndarray) -> bytes:
    img = Image.fromarray(array, mode="RGB")
    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_identical_images_report_zero_change() -> None:
    base = np.full((64, 64, 3), 40, dtype=np.uint8)
    raw = _make_png_bytes(base)

    before = validate_and_decode_image(raw, "before.png", "image/png", "Before Image")
    after = validate_and_decode_image(raw, "after.png", "image/png", "After Image")
    result = analyze_image_pair(before, after, threshold=30)

    assert result.changed_pixels == 0
    assert result.changed_percentage == 0.0
    assert result.total_pixels == 64 * 64
    assert result.resized is False
    assert result.warnings == []
    assert result.before_data_uri.startswith("data:image/png;base64,")
    assert result.difference_map_data_uri.startswith("data:image/png;base64,")
    assert result.binary_mask_data_uri.startswith("data:image/png;base64,")
    assert result.red_overlay_data_uri.startswith("data:image/png;base64,")


def test_known_changed_region_calculates_expected_percentage() -> None:
    before_arr = np.zeros((100, 100, 3), dtype=np.uint8)
    after_arr = np.zeros((100, 100, 3), dtype=np.uint8)
    # 20x50 block = 1000 pixels out of 10000 = 10.0%
    after_arr[10:30, 20:70] = (255, 255, 255)

    before = validate_and_decode_image(
        _make_png_bytes(before_arr), "before.png", "image/png", "Before Image"
    )
    after = validate_and_decode_image(
        _make_png_bytes(after_arr), "after.png", "image/png", "After Image"
    )
    result = analyze_image_pair(before, after, threshold=30)

    assert result.changed_pixels == 1000
    assert result.total_pixels == 10000
    assert result.changed_percentage == 10.0
    assert result.max_difference == 255


def test_dimension_mismatch_resizes_after_and_emits_alignment_warning() -> None:
    before_arr = np.zeros((80, 80, 3), dtype=np.uint8)
    after_arr = np.zeros((160, 160, 3), dtype=np.uint8)

    before = validate_and_decode_image(
        _make_png_bytes(before_arr), "before.png", "image/png", "Before Image"
    )
    after = validate_and_decode_image(
        _make_png_bytes(after_arr), "after.png", "image/png", "After Image"
    )
    result = analyze_image_pair(before, after, threshold=30)

    assert result.resized is True
    assert result.processed_width == 80
    assert result.processed_height == 80
    assert len(result.warnings) == 1
    assert "does not geographically align" in result.warnings[0]


def test_threshold_controls_sensitivity() -> None:
    before_arr = np.full((40, 40, 3), 100, dtype=np.uint8)
    after_arr = np.full((40, 40, 3), 100, dtype=np.uint8)
    after_arr[0:10, 0:10] = (140, 140, 140)  # diff = 40

    before = validate_and_decode_image(
        _make_png_bytes(before_arr), "b.png", "image/png", "Before Image"
    )
    after = validate_and_decode_image(
        _make_png_bytes(after_arr), "a.png", "image/png", "After Image"
    )

    sensitive = analyze_image_pair(before, after, threshold=20)
    strict = analyze_image_pair(before, after, threshold=50)

    assert sensitive.changed_pixels == 100
    assert strict.changed_pixels == 0


def test_rejects_corrupt_and_unsupported_inputs() -> None:
    with pytest.raises(ImageValidationError) as exc_ext:
        validate_and_decode_image(b"hello", "notes.txt", "text/plain", "Before Image")
    assert exc_ext.value.status_code == 400

    with pytest.raises(ImageValidationError) as exc_corrupt:
        validate_and_decode_image(b"not-a-png", "bad.png", "image/png", "Before Image")
    assert exc_corrupt.value.status_code == 400

    with pytest.raises(ImageValidationError) as exc_size:
        validate_and_decode_image(
            b"12345", "big.png", "image/png", "Before Image", max_bytes=2
        )
    assert exc_size.value.status_code == 413


def test_sanitize_filename_strips_paths() -> None:
    assert sanitize_filename("../../etc/passwd.png", "fallback.png") == "passwd.png"
    assert sanitize_filename("C:\\fakepath\\scene 01.jpg", "fallback.png") == "scene 01.jpg"
