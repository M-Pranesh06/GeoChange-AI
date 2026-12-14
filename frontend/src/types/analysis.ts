export type NavSection = 'overview' | 'new-analysis' | 'history' | 'settings'

export type ImageSlot = 'before' | 'after'

export type ComparisonMode = 'slider' | 'side-by-side'

export type AnalysisRunState =
  | 'idle'
  | 'loading'
  | 'success'
  | 'backend-unavailable'
  | 'error'

export type BackendConnectionStatus = 'checking' | 'connected' | 'offline'

export interface BackendHealthResponse {
  status: string
  service: string
  engine: string
  model_status: string
  message: string
}

export interface ImageDimensions {
  width: number
  height: number
}

export interface AnalysisMetrics {
  changed_percentage: number
  changed_pixels: number
  total_pixels: number
  threshold: number
  mean_difference: number
  max_difference: number
}

export interface AnalysisImages {
  before_image: string
  after_image: string
  difference_map: string
  binary_mask: string
  red_overlay: string
}

export interface AnalyzeApiResponse {
  analysis_id?: string
  created_at?: string
  status: string
  method: string
  before_filename: string
  after_filename: string
  before_dimensions: ImageDimensions
  after_dimensions: ImageDimensions
  processed_dimensions: ImageDimensions
  resized: boolean
  warnings: string[]
  metrics: AnalysisMetrics
  images: AnalysisImages
}

export interface HistoryRecordSummary {
  analysis_id: string
  created_at: string
  before_filename: string
  after_filename: string
  before_dimensions: ImageDimensions
  after_dimensions: ImageDimensions
  processed_dimensions: ImageDimensions
  resized: boolFlag
  warnings: string[]
  metrics: AnalysisMetrics
  method: string
  status: string
  artifacts_available: boolean
}

type boolFlag = boolean

export interface HistoryImageUrls {
  before_image: string
  after_image: string
  difference_map: string
  binary_mask: string
  red_overlay: string
}

export interface HistoryRecordDetail extends HistoryRecordSummary {
  image_urls: HistoryImageUrls | null
}

export interface HistoryListResponse {
  items: HistoryRecordSummary[]
  total: number
  retention_limit: number
}

export interface DeleteHistoryResponse {
  status: string
  analysis_id: string
}

export interface UploadedImageInfo {
  file: File
  previewUrl: string
  name: string
  sizeBytes: number
  mimeType: string
  width: number
  height: number
}

export interface CategoryBreakdown {
  urban: number
  vegetation: number
  water: number
  bareSoil: number
}

export interface DemoAnalysisRecord {
  id: string
  region: string
  coordinates: string
  sensor: string
  beforeDate: string
  afterDate: string
  dimensions: string
  changedAreaPct: number
  categoryBreakdown: CategoryBreakdown
  status: 'Demonstration Sample'
  summary: string
}

export interface DemoSummaryMetric {
  id: string
  label: string
  value: string
  detail: string
  tag: 'Demonstration Data'
}

export interface AppSettings {
  backendUrl: string
  defaultComparisonMode: ComparisonMode
  showDimensionWarnings: boolean
  maxFileSizeMb: number
}

export interface ResultsVisualSet {
  beforeUrl: string | null
  afterUrl: string | null
  beforeLabel: string
  afterLabel: string
  beforeDimensions?: string
  afterDimensions?: string
  isDemoSample: boolean
  differenceMapUrl?: string | null
  binaryMaskUrl?: string | null
  redOverlayUrl?: string | null
  analysisMethodLabel?: string
}
