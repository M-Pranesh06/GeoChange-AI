from __future__ import annotations

from io import BytesIO
from pathlib import Path
import textwrap

from PIL import Image, ImageDraw, ImageFont

from .database import ARTIFACT_FILENAMES, StoredAnalysisRecord

# A4 portrait at 150 DPI
PAGE_WIDTH = 1240
PAGE_HEIGHT = 1754
MARGIN = 64

COLOR_TEAL = (15, 118, 110)      # #0F766E
COLOR_SLATE = (51, 65, 85)       # #334155
COLOR_MUTED = (100, 116, 139)    # #64748B
COLOR_RED = (185, 28, 28)        # #B91C1C
COLOR_WARN = (180, 83, 9)        # #B45309
COLOR_BORDER = (203, 213, 225)   # #CBD5E1
COLOR_SUBTLE_BG = (241, 245, 249)
COLOR_WHITE = (255, 255, 255)


def _load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def _draw_wrapped_text(
    draw: ImageDraw.ImageDraw,
    text: str,
    x: int,
    y: int,
    max_chars: int,
    line_height: int,
    font: ImageFont.FreeTypeFont | ImageFont.ImageFont,
    fill: tuple[int, int, int],
) -> int:
    for line in textwrap.wrap(text, width=max_chars) or [text]:
        draw.text((x, y), line, fill=fill, font=font)
        y += line_height
    return y


def _fit_image_into_box(img_path: Path, box_w: int, box_h: int) -> Image.Image:
    with Image.open(img_path) as src:
        rgb = src.convert("RGB")
        rgb.thumbnail((box_w, box_h), Image.Resampling.LANCZOS)
        canvas = Image.new("RGB", (box_w, box_h), (238, 242, 246))
        offset_x = (box_w - rgb.width) // 2
        offset_y = (box_h - rgb.height) // 2
        canvas.paste(rgb, (offset_x, offset_y))
        return canvas


def generate_analysis_pdf_report(
    record: StoredAnalysisRecord,
    artifact_paths: dict[str, Path] | None,
) -> bytes:
    """Render a structured A4 PDF report for a persisted analysis record."""
    page = Image.new("RGB", (PAGE_WIDTH, PAGE_HEIGHT), COLOR_WHITE)
    draw = ImageDraw.Draw(page)

    font_title = _load_font(30)
    font_h2 = _load_font(20)
    font_body = _load_font(16)
    font_small = _load_font(14)

    y = MARGIN

    # Top accent bar & header
    draw.rectangle([MARGIN, y, PAGE_WIDTH - MARGIN, y + 6], fill=COLOR_TEAL)
    y += 22
    draw.text(
        (MARGIN, y),
        "GeoChange AI — Pixel-Difference Analysis Report",
        fill=COLOR_SLATE,
        font=font_title,
    )
    y += 42
    draw.text(
        (MARGIN, y),
        f"Analysis ID: {record.analysis_id}   |   Created (UTC): {record.created_at}",
        fill=COLOR_MUTED,
        font=font_small,
    )
    y += 28
    draw.line([(MARGIN, y), (PAGE_WIDTH - MARGIN, y)], fill=COLOR_BORDER, width=2)
    y += 22

    # Summary Metrics Grid (2x2)
    draw.text((MARGIN, y), "Measured Pixel-Difference Summary", fill=COLOR_SLATE, font=font_h2)
    y += 32

    card_gap = 16
    card_w = (PAGE_WIDTH - 2 * MARGIN - card_gap) // 2
    card_h = 88

    metrics_cards = [
        (
            "Changed pixels (above threshold)",
            f"{record.changed_percentage:.2f}%",
            f"{record.changed_pixels:,} of {record.total_pixels:,} pixels",
            COLOR_RED,
        ),
        (
            "Threshold & intensity",
            f"T = {record.threshold} / 255",
            f"Mean diff: {record.mean_difference:.2f}   |   Max diff: {record.max_difference}",
            COLOR_SLATE,
        ),
        (
            "Image pair",
            f"{record.before_filename} -> {record.after_filename}",
            f"Method: {record.method}   |   Status: {record.status}",
            COLOR_SLATE,
        ),
        (
            "Dimensions",
            f"Processed: {record.processed_width} x {record.processed_height} px",
            (
                f"Before: {record.before_width}x{record.before_height}, "
                f"After: {record.after_width}x{record.after_height}"
                + (" (After resized)" if record.resized else "")
            ),
            COLOR_SLATE,
        ),
    ]

    for idx, (label, value, sub, val_color) in enumerate(metrics_cards):
        col = idx % 2
        row = idx // 2
        cx = MARGIN + col * (card_w + card_gap)
        cy = y + row * (card_h + card_gap)
        draw.rectangle(
            [cx, cy, cx + card_w, cy + card_h],
            fill=COLOR_SUBTLE_BG,
            outline=COLOR_BORDER,
            width=1,
        )
        draw.text((cx + 14, cy + 10), label, fill=COLOR_MUTED, font=font_small)
        val_display = value if len(value) <= 44 else f"{value[:41]}..."
        draw.text((cx + 14, cy + 32), val_display, fill=val_color, font=font_h2)
        sub_display = sub if len(sub) <= 58 else f"{sub[:55]}..."
        draw.text((cx + 14, cy + 60), sub_display, fill=COLOR_MUTED, font=font_small)

    y += 2 * card_h + card_gap + 22

    # Methodology & Limitations Box
    note_text = (
        "Method & Limitations: This report is generated using OpenCV absolute pixel differencing "
        "(cv2.absdiff) and grayscale thresholding. Changed-pixel percentage measures intensity differences "
        "between the two files and does NOT necessarily represent verified geographical or land-cover change. "
        "Lighting variation, clouds, seasonal vegetation, or unaligned crops can register as changed pixels."
    )
    wrapped_note = textwrap.wrap(note_text, width=102)
    note_box_h = 44 + len(wrapped_note) * 20
    draw.rectangle(
        [MARGIN, y, PAGE_WIDTH - MARGIN, y + note_box_h],
        fill=COLOR_WHITE,
        outline=COLOR_BORDER,
        width=1,
    )
    draw.rectangle([MARGIN, y, MARGIN + 5, y + note_box_h], fill=COLOR_TEAL)
    draw.text((MARGIN + 18, y + 10), "Methodology & Limitations", fill=COLOR_SLATE, font=font_body)
    ny = y + 34
    for line in wrapped_note:
        draw.text((MARGIN + 18, ny), line, fill=COLOR_MUTED, font=font_small)
        ny += 20
    y += note_box_h + 18

    # Preprocessing warnings (if any)
    if record.warnings:
        for warn in record.warnings:
            warn_lines = textwrap.wrap(f"Warning: {warn}", width=102)
            wh = 24 + len(warn_lines) * 20
            draw.rectangle(
                [MARGIN, y, PAGE_WIDTH - MARGIN, y + wh],
                fill=(255, 251, 235),
                outline=(253, 230, 138),
                width=1,
            )
            wy = y + 12
            for line in warn_lines:
                draw.text((MARGIN + 14, wy), line, fill=COLOR_WARN, font=font_small)
                wy += 20
            y += wh + 14

    # Output Visualizations (2 inputs on row 1, 3 computed outputs on row 2)
    draw.text((MARGIN, y), "Output Layers", fill=COLOR_SLATE, font=font_h2)
    y += 32

    if artifact_paths and all(k in artifact_paths for k in ARTIFACT_FILENAMES):
        top_w = (PAGE_WIDTH - 2 * MARGIN - 20) // 2
        top_h = 250
        top_layers = [
            ("1. Before image", artifact_paths["before_image"]),
            ("2. After image", artifact_paths["after_image"]),
        ]
        for idx, (title, path) in enumerate(top_layers):
            bx = MARGIN + idx * (top_w + 20)
            draw.rectangle(
                [bx, y, bx + top_w, y + top_h + 36],
                fill=COLOR_WHITE,
                outline=COLOR_BORDER,
                width=1,
            )
            draw.text((bx + 12, y + 8), title, fill=COLOR_SLATE, font=font_body)
            fitted = _fit_image_into_box(path, top_w - 16, top_h - 8)
            page.paste(fitted, (bx + 8, y + 34))

        y += top_h + 52

        bot_w = (PAGE_WIDTH - 2 * MARGIN - 32) // 3
        bot_h = 215
        bot_layers = [
            ("3. Difference map", artifact_paths["difference_map"]),
            ("4. Binary mask", artifact_paths["binary_mask"]),
            ("5. Red overlay", artifact_paths["red_overlay"]),
        ]
        for idx, (title, path) in enumerate(bot_layers):
            bx = MARGIN + idx * (bot_w + 16)
            draw.rectangle(
                [bx, y, bx + bot_w, y + bot_h + 36],
                fill=COLOR_WHITE,
                outline=COLOR_BORDER,
                width=1,
            )
            draw.text((bx + 10, y + 8), title, fill=COLOR_SLATE, font=font_body)
            fitted = _fit_image_into_box(path, bot_w - 16, bot_h - 8)
            page.paste(fitted, (bx + 8, y + 34))
    else:
        _draw_wrapped_text(
            draw,
            "Image artifacts are unavailable for this run (removed by the retention policy). Saved metrics and metadata remain preserved above.",
            MARGIN,
            y,
            max_chars=96,
            line_height=22,
            font=font_body,
            fill=COLOR_MUTED,
        )

    buf = BytesIO()
    page.save(buf, format="PDF", resolution=150.0)
    return buf.getvalue()
