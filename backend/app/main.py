from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response

from .database import (
    ARTIFACT_FILENAMES,
    AnalysisStore,
    InvalidAnalysisIdError,
    StoredAnalysisRecord,
    validate_uuid,
)
from .processing import (
    DEFAULT_THRESHOLD,
    ImageValidationError,
    analyze_image_pair,
    validate_and_decode_image,
)
from .report import generate_analysis_pdf_report
from .schemas import (
    AnalysisImages,
    AnalysisMetrics,
    AnalyzeResponse,
    DeleteHistoryResponse,
    HealthResponse,
    HistoryImageUrls,
    HistoryListResponse,
    HistoryRecordDetail,
    HistoryRecordSummary,
    ImageDimensions,
)


def get_store() -> AnalysisStore:
    store = getattr(app.state, "store", None)
    if store is None:
        store = AnalysisStore()
        store.initialize()
        app.state.store = store
    return store


@asynccontextmanager
async def lifespan(application: FastAPI) -> AsyncIterator[None]:
    if getattr(application.state, "store", None) is None:
        store = AnalysisStore()
        store.initialize()
        application.state.store = store
    yield


app = FastAPI(
    title="GeoChange AI Backend",
    description=(
        "Satellite image change detection API using OpenCV pixel differencing "
        "with SQLite analysis history persistence. "
        "Deep-learning U-Net inference will be integrated in a later phase."
    ),
    version="0.3.0",
    lifespan=lifespan,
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
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


def _record_to_summary(record: StoredAnalysisRecord) -> HistoryRecordSummary:
    return HistoryRecordSummary(
        analysis_id=record.analysis_id,
        created_at=record.created_at,
        before_filename=record.before_filename,
        after_filename=record.after_filename,
        before_dimensions=ImageDimensions(
            width=record.before_width,
            height=record.before_height,
        ),
        after_dimensions=ImageDimensions(
            width=record.after_width,
            height=record.after_height,
        ),
        processed_dimensions=ImageDimensions(
            width=record.processed_width,
            height=record.processed_height,
        ),
        resized=record.resized,
        warnings=record.warnings,
        metrics=AnalysisMetrics(
            changed_percentage=record.changed_percentage,
            changed_pixels=record.changed_pixels,
            total_pixels=record.total_pixels,
            threshold=record.threshold,
            mean_difference=record.mean_difference,
            max_difference=record.max_difference,
        ),
        method=record.method,
        status=record.status,
        artifacts_available=record.artifacts_available,
    )


def _record_to_detail(record: StoredAnalysisRecord) -> HistoryRecordDetail:
    summary = _record_to_summary(record)
    image_urls = (
        HistoryImageUrls(
            before_image=f"/api/history/{record.analysis_id}/images/before_image",
            after_image=f"/api/history/{record.analysis_id}/images/after_image",
            difference_map=f"/api/history/{record.analysis_id}/images/difference_map",
            binary_mask=f"/api/history/{record.analysis_id}/images/binary_mask",
            red_overlay=f"/api/history/{record.analysis_id}/images/red_overlay",
        )
        if record.artifacts_available
        else None
    )
    return HistoryRecordDetail(
        **summary.model_dump(),
        image_urls=image_urls,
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
            "OpenCV pixel-difference analysis and SQLite history storage are active. "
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
    store: AnalysisStore = Depends(get_store),
) -> AnalyzeResponse:
    """Analyze pixel-level changes between Before and After images and persist results."""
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

    stored = store.save_analysis(
        before_filename=decoded_before.filename,
        after_filename=decoded_after.filename,
        before_width=result.before_width,
        before_height=result.before_height,
        after_width=result.after_width,
        after_height=result.after_height,
        processed_width=result.processed_width,
        processed_height=result.processed_height,
        resized=result.resized,
        warnings=result.warnings,
        changed_pixels=result.changed_pixels,
        total_pixels=result.total_pixels,
        changed_percentage=result.changed_percentage,
        threshold=result.threshold,
        mean_difference=result.mean_difference,
        max_difference=result.max_difference,
        method="opencv-absdiff",
        status="completed",
        artifact_pngs={
            "before_image": result.before_png_bytes,
            "after_image": result.after_png_bytes,
            "difference_map": result.difference_map_png_bytes,
            "binary_mask": result.binary_mask_png_bytes,
            "red_overlay": result.red_overlay_png_bytes,
        },
    )

    return AnalyzeResponse(
        analysis_id=stored.analysis_id,
        created_at=stored.created_at,
        status=stored.status,
        method=stored.method,
        before_filename=stored.before_filename,
        after_filename=stored.after_filename,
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


@app.get("/api/history", response_model=HistoryListResponse, tags=["History"])
def list_history(
    limit: int = Query(default=50, ge=1, le=200, description="Maximum number of records to return."),
    store: AnalysisStore = Depends(get_store),
) -> HistoryListResponse:
    """List saved analysis records ordered newest first."""
    records, total = store.list_analyses(limit=limit)
    return HistoryListResponse(
        items=[_record_to_summary(record) for record in records],
        total=total,
        retention_limit=store.retention_limit,
    )


@app.get("/api/history/{analysis_id}", response_model=HistoryRecordDetail, tags=["History"])
def get_history_record(
    analysis_id: str,
    store: AnalysisStore = Depends(get_store),
) -> HistoryRecordDetail:
    """Retrieve a single analysis record and its artifact URLs if retained."""
    try:
        safe_id = validate_uuid(analysis_id)
    except InvalidAnalysisIdError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    record = store.get_analysis(safe_id)
    if record is None:
        raise HTTPException(status_code=404, detail=f"Analysis record '{safe_id}' was not found.")
    return _record_to_detail(record)


@app.get("/api/history/{analysis_id}/images/{layer}", tags=["History"])
def get_history_artifact(
    analysis_id: str,
    layer: str,
    store: AnalysisStore = Depends(get_store),
) -> FileResponse:
    """Serve a retained PNG output artifact for a saved analysis."""
    try:
        safe_id = validate_uuid(analysis_id)
    except InvalidAnalysisIdError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if layer not in ARTIFACT_FILENAMES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported image layer '{layer}'.",
        )

    artifact_path = store.get_artifact_path(safe_id, layer)
    if artifact_path is None:
        raise HTTPException(
            status_code=404,
            detail="Requested analysis artifact is unavailable or was removed by retention cleanup.",
        )

    return FileResponse(path=artifact_path, media_type="image/png")


@app.get("/api/history/{analysis_id}/report", tags=["History"])
def download_history_report(
    analysis_id: str,
    store: AnalysisStore = Depends(get_store),
) -> Response:
    """Generate and download a PDF summary report for a saved analysis."""
    try:
        safe_id = validate_uuid(analysis_id)
    except InvalidAnalysisIdError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    record = store.get_analysis(safe_id)
    if record is None:
        raise HTTPException(status_code=404, detail=f"Analysis record '{safe_id}' was not found.")

    artifact_paths: dict = {}
    if record.artifacts_available:
        for layer_key in ARTIFACT_FILENAMES:
            path = store.get_artifact_path(safe_id, layer_key)
            if path is not None:
                artifact_paths[layer_key] = path

    pdf_bytes = generate_analysis_pdf_report(
        record=record,
        artifact_paths=artifact_paths if len(artifact_paths) == len(ARTIFACT_FILENAMES) else None,
    )
    filename = f"geochange-report-{safe_id[:8]}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.delete("/api/history/{analysis_id}", response_model=DeleteHistoryResponse, tags=["History"])
def delete_history_record(
    analysis_id: str,
    store: AnalysisStore = Depends(get_store),
) -> DeleteHistoryResponse:
    """Delete a saved analysis record and its retained artifacts."""
    try:
        safe_id = validate_uuid(analysis_id)
    except InvalidAnalysisIdError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    deleted = store.delete_analysis(safe_id)
    if not deleted:
        raise HTTPException(status_code=404, detail=f"Analysis record '{safe_id}' was not found.")

    return DeleteHistoryResponse(status="deleted", analysis_id=safe_id)
