from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.processing import (
    DEFAULT_THRESHOLD,
    ImageValidationError,
    analyze_image_pair,
    validate_and_decode_image,
)
from app.schemas import (
    AnalysisImages,
    AnalysisMetrics,
    AnalyzeResponse,
    HealthResponse,
    ImageDimensions,
)

app = FastAPI(
    title="GeoChange AI Backend",
    description=(
        "Satellite image change detection API using OpenCV pixel differencing. "
        "Deep-learning U-Net inference will be integrated in a later phase."
    ),
    version="0.2.0",
)

ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/api/health", response_model=HealthResponse, tags=["Health"])
def health_check() -> HealthResponse:
    """Report backend service health and active processing engine."""
    return HealthResponse(
        status="ok",
        service="GeoChange AI Backend",
        engine="opencv-absdiff",
        model_status="classical-baseline-only",
        message=(
            "OpenCV pixel-difference analysis is active. "
            "Trained U-Net inference is planned for a later phase."
        ),
    )


@app.post("/api/analyze", response_model=AnalyzeResponse, tags=["Analysis"])
async def analyze_images(
    before_image: UploadFile = File(..., description="Earlier baseline PNG/JPEG satellite image."),
    after_image: UploadFile = File(..., description="Later follow-up PNG/JPEG satellite image."),
    threshold: int = Form(
        default=DEFAULT_THRESHOLD,
        description="Grayscale difference threshold (0-255) for binary change masking.",
    ),
) -> AnalyzeResponse:
    """Analyze pixel-level changes between Before and After satellite images."""
    try:
        before_bytes = await before_image.read()
        after_bytes = await after_image.read()

        decoded_before = validate_and_decode_image(
            raw_bytes=before_bytes,
            filename=before_image.filename,
            content_type=before_image.content_type,
            slot_label="Before Image",
        )
        decoded_after = validate_and_decode_image(
            raw_bytes=after_bytes,
            filename=after_image.filename,
            content_type=after_image.content_type,
            slot_label="After Image",
        )

        result = analyze_image_pair(
            before=decoded_before,
            after=decoded_after,
            threshold=threshold,
        )
    except ImageValidationError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    finally:
        await before_image.close()
        await after_image.close()

    return AnalyzeResponse(
        status="completed",
        method="opencv-absdiff",
        before_filename=decoded_before.filename,
        after_filename=decoded_after.filename,
        before_dimensions=ImageDimensions(
            width=result.before_width,
            height=result.before_height,
        ),
        after_dimensions=ImageDimensions(
            width=result.after_width,
            height=result.after_height,
        ),
        processed_dimensions=ImageDimensions(
            width=result.processed_width,
            height=result.processed_height,
        ),
        resized=result.resized,
        warnings=result.warnings,
        metrics=AnalysisMetrics(
            changed_percentage=result.changed_percentage,
            changed_pixels=result.changed_pixels,
            total_pixels=result.total_pixels,
            threshold=result.threshold,
            mean_difference=result.mean_difference,
            max_difference=result.max_difference,
        ),
        images=AnalysisImages(
            before_image=result.before_data_uri,
            after_image=result.after_data_uri,
            difference_map=result.difference_map_data_uri,
            binary_mask=result.binary_mask_data_uri,
            red_overlay=result.red_overlay_data_uri,
        ),
    )

