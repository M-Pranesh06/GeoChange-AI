from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str = Field(..., examples=["ok"])
    service: str = Field(..., examples=["GeoChange AI Backend"])
    engine: str = Field(..., examples=["opencv-absdiff"])
    model_status: str = Field(..., examples=["classical-baseline-only"])
    message: str


class ImageDimensions(BaseModel):
    width: int
    height: int


class AnalysisMetrics(BaseModel):
    changed_percentage: float = Field(
        ...,
        description="Percentage of pixels classified as changed (0.0 to 100.0).",
    )
    changed_pixels: int = Field(
        ...,
        description="Count of pixels exceeding the difference threshold.",
    )
    total_pixels: int = Field(
        ...,
        description="Total pixel count evaluated in the processed image frame.",
    )
    threshold: int = Field(
        ...,
        description="Grayscale difference threshold (0-255) used for binary masking.",
    )
    mean_difference: float = Field(
        ...,
        description="Mean grayscale absolute pixel difference (0.0-255.0).",
    )
    max_difference: int = Field(
        ...,
        description="Maximum grayscale absolute pixel difference (0-255).",
    )


class AnalysisImages(BaseModel):
    before_image: str = Field(
        ...,
        description="Processed Before Image encoded as a PNG base64 data URI.",
    )
    after_image: str = Field(
        ...,
        description="Processed After Image encoded as a PNG base64 data URI.",
    )
    difference_map: str = Field(
        ...,
        description="Colorized OpenCV absdiff heatmap encoded as a PNG base64 data URI.",
    )
    binary_mask: str = Field(
        ...,
        description="Thresholded binary change mask encoded as a PNG base64 data URI.",
    )
    red_overlay: str = Field(
        ...,
        description="After image with detected changed pixels highlighted in red.",
    )


class AnalyzeResponse(BaseModel):
    analysis_id: str = Field(
        ...,
        description="Unique UUID assigned when the analysis is persisted to SQLite.",
    )
    created_at: str = Field(
        ...,
        description="UTC ISO-8601 timestamp when the analysis record was created.",
    )
    status: str = Field(..., examples=["completed"])
    method: str = Field(..., examples=["opencv-absdiff"])
    before_filename: str
    after_filename: str
    before_dimensions: ImageDimensions
    after_dimensions: ImageDimensions
    processed_dimensions: ImageDimensions
    resized: bool
    warnings: list[str]
    metrics: AnalysisMetrics
    images: AnalysisImages


class HistoryRecordSummary(BaseModel):
    analysis_id: str
    created_at: str
    before_filename: str
    after_filename: str
    before_dimensions: ImageDimensions
    after_dimensions: ImageDimensions
    processed_dimensions: ImageDimensions
    resized: bool
    warnings: list[str]
    metrics: AnalysisMetrics
    method: str
    status: str
    artifacts_available: bool


class HistoryImageUrls(BaseModel):
    before_image: str
    after_image: str
    difference_map: str
    binary_mask: str
    red_overlay: str


class HistoryRecordDetail(HistoryRecordSummary):
    image_urls: HistoryImageUrls | None = None


class HistoryListResponse(BaseModel):
    items: list[HistoryRecordSummary]
    total: int
    retention_limit: int


class DeleteHistoryResponse(BaseModel):
    status: str = Field(..., examples=["deleted"])
    analysis_id: str
