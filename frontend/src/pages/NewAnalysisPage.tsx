import { useEffect, useId, useState } from 'react'
import { LayersIcon, SpinnerIcon, TrashIcon } from '../components/Icons'
import { ImageComparison } from '../components/ImageComparison'
import { ImageUploadCard } from '../components/ImageUploadCard'
import { ResultsGrid } from '../components/ResultsGrid'
import { StateBanner } from '../components/StateBanner'
import { analyzeImagePairRequest, BackendApiError } from '../services/api'
import type {
  AnalysisRunState,
  AnalyzeApiResponse,
  AppSettings,
  UploadedImageInfo,
} from '../types/analysis'
import { formatDimensions } from '../utils/imageValidation'

interface NewAnalysisPageProps {
  settings: AppSettings
  onBackendReachableChange?: (reachable: boolean) => void
}

export function NewAnalysisPage({
  settings,
  onBackendReachableChange,
}: NewAnalysisPageProps) {
  const [beforeImage, setBeforeImage] = useState<UploadedImageInfo | null>(null)
  const [afterImage, setAfterImage] = useState<UploadedImageInfo | null>(null)
  const [beforeError, setBeforeError] = useState<string | null>(null)
  const [afterError, setAfterError] = useState<string | null>(null)
  const [threshold, setThreshold] = useState<number>(30)
  const [runState, setRunState] = useState<AnalysisRunState>('idle')
  const [statusMessage, setStatusMessage] = useState<string>('')
  const [analysisResult, setAnalysisResult] =
    useState<AnalyzeApiResponse | null>(null)
  const thresholdId = useId()

  const beforeUrl = beforeImage?.previewUrl ?? null
  const afterUrl = afterImage?.previewUrl ?? null

  useEffect(() => {
    return () => {
      if (beforeUrl) URL.revokeObjectURL(beforeUrl)
    }
  }, [beforeUrl])

  useEffect(() => {
    return () => {
      if (afterUrl) URL.revokeObjectURL(afterUrl)
    }
  }, [afterUrl])

  const handleSelectBefore = (img: UploadedImageInfo) => {
    setBeforeImage(img)
    setBeforeError(null)
    setAnalysisResult(null)
    setRunState('idle')
    setStatusMessage('')
  }

  const handleSelectAfter = (img: UploadedImageInfo) => {
    setAfterImage(img)
    setAfterError(null)
    setAnalysisResult(null)
    setRunState('idle')
    setStatusMessage('')
  }

  const handleRemoveBefore = () => {
    setBeforeImage(null)
    setBeforeError(null)
    setAnalysisResult(null)
    setRunState('idle')
    setStatusMessage('')
  }

  const handleRemoveAfter = () => {
    setAfterImage(null)
    setAfterError(null)
    setAnalysisResult(null)
    setRunState('idle')
    setStatusMessage('')
  }

  const handleResetPair = () => {
    setBeforeImage(null)
    setAfterImage(null)
    setBeforeError(null)
    setAfterError(null)
    setAnalysisResult(null)
    setRunState('idle')
    setStatusMessage('')
  }

  const handleThresholdChange = (rawValue: string) => {
    const parsed = Number(rawValue)
    if (Number.isNaN(parsed)) return
    const clamped = Math.max(0, Math.min(255, Math.round(parsed)))
    setThreshold(clamped)
  }

  const bothUploaded = Boolean(beforeImage && afterImage)
  const hasAnyImage = Boolean(beforeImage || afterImage)
  const dimensionsMatch =
    beforeImage && afterImage
      ? beforeImage.width === afterImage.width &&
        beforeImage.height === afterImage.height
      : true

  const handleAnalyseChanges = async () => {
    if (!beforeImage || !afterImage) {
      setRunState('error')
      setStatusMessage(
        'Please upload both a Before Image and an After Image before running change analysis.',
      )
      return
    }

    setRunState('loading')
    setAnalysisResult(null)
    setStatusMessage(
      `Uploading image pair to ${settings.backendUrl} and running OpenCV pixel-difference analysis...`,
    )

    try {
      const response = await analyzeImagePairRequest(
        settings.backendUrl,
        beforeImage.file,
        afterImage.file,
        threshold,
      )
      setAnalysisResult(response)
      setRunState('success')
      setStatusMessage(
        `OpenCV pixel-difference analysis completed: ${response.metrics.changed_percentage.toFixed(2)}% of pixels (${response.metrics.changed_pixels.toLocaleString()} of ${response.metrics.total_pixels.toLocaleString()}) exceeded threshold ${response.metrics.threshold}. Note: This uses classical pixel differencing, not a trained U-Net model.`,
      )
      onBackendReachableChange?.(true)
    } catch (error) {
      if (error instanceof BackendApiError && error.isNetworkError) {
        setRunState('backend-unavailable')
        setStatusMessage(error.message)
        onBackendReachableChange?.(false)
      } else if (error instanceof Error) {
        setRunState('error')
        setStatusMessage(error.message)
      } else {
        setRunState('error')
        setStatusMessage('An unexpected error occurred during analysis.')
      }
    }
  }

  const activeBeforeUrl =
    analysisResult?.images.before_image ?? beforeImage?.previewUrl ?? null
  const activeAfterUrl =
    analysisResult?.images.after_image ?? afterImage?.previewUrl ?? null

  const processedDimsLabel = analysisResult
    ? formatDimensions(
        analysisResult.processed_dimensions.width,
        analysisResult.processed_dimensions.height,
      )
    : undefined

  return (
    <>
      <header className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">New Change Detection Analysis</h1>
          <p className="page-subtitle">
            Upload an earlier Before Image and a later After Image of the same
            area to compare them and run OpenCV pixel-difference analysis.
          </p>
        </div>

        {hasAnyImage ? (
          <div className="page-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleResetPair}
              disabled={runState === 'loading'}
            >
              <TrashIcon width={15} height={15} />
              Clear Pair
            </button>
          </div>
        ) : null}
      </header>

      <section
        className="upload-pair-grid"
        aria-label="Before and After image upload areas"
      >
        <ImageUploadCard
          slot="before"
          title="Before Image"
          subtitle="Baseline satellite image from the earlier date"
          image={beforeImage}
          error={beforeError}
          maxFileSizeMb={settings.maxFileSizeMb}
          onSelectImage={handleSelectBefore}
          onError={(msg) => {
            setBeforeError(msg)
          }}
          onRemove={handleRemoveBefore}
        />

        <ImageUploadCard
          slot="after"
          title="After Image"
          subtitle="Follow-up satellite image from the later date"
          image={afterImage}
          error={afterError}
          maxFileSizeMb={settings.maxFileSizeMb}
          onSelectImage={handleSelectAfter}
          onError={(msg) => {
            setAfterError(msg)
          }}
          onRemove={handleRemoveAfter}
        />
      </section>

      {bothUploaded &&
      settings.showDimensionWarnings &&
      !dimensionsMatch &&
      !analysisResult &&
      beforeImage &&
      afterImage ? (
        <StateBanner
          tone="warning"
          title="Image Dimensions Differ"
          message={`Before Image is ${formatDimensions(beforeImage.width, beforeImage.height)} and After Image is ${formatDimensions(afterImage.width, afterImage.height)}. The backend will resize the After Image to match Before dimensions, which does not geographically align images.`}
        />
      ) : null}

      {bothUploaded && dimensionsMatch && runState === 'idle' && beforeImage ? (
        <StateBanner
          tone="success"
          title="Image Pair Validated Locally"
          message={`Both PNG/JPEG captures loaded (${formatDimensions(beforeImage.width, beforeImage.height)}). Adjust threshold if needed and click Analyse Changes.`}
        />
      ) : null}

      <div className="action-toolbar">
        <div className="action-toolbar-info">
          <p className="panel-title">Run OpenCV Change Detection</p>
          <p className="panel-description">
            {bothUploaded
              ? 'Computes absdiff heatmap, thresholded binary mask, red overlay, and changed pixel percentage.'
              : 'Upload both Before and After images (PNG, JPG, or JPEG) to enable analysis.'}
          </p>
        </div>

        <div className="page-actions">
          <label htmlFor={thresholdId} className="threshold-control">
            <span>Threshold (0–255)</span>
            <input
              id={thresholdId}
              type="number"
              min={0}
              max={255}
              step={1}
              value={threshold}
              onChange={(event) => handleThresholdChange(event.target.value)}
              className="threshold-input"
              disabled={runState === 'loading'}
            />
          </label>

          <button
            type="button"
            className="btn btn-primary"
            disabled={!bothUploaded || runState === 'loading'}
            onClick={() => {
              void handleAnalyseChanges()
            }}
          >
            {runState === 'loading' ? (
              <>
                <SpinnerIcon width={16} height={16} />
                Analysing...
              </>
            ) : (
              <>
                <LayersIcon width={16} height={16} />
                Analyse Changes
              </>
            )}
          </button>
        </div>
      </div>

      {runState === 'loading' ? (
        <StateBanner
          tone="loading"
          title="Processing Image Pair"
          message={statusMessage}
        />
      ) : null}

      {runState === 'success' && analysisResult ? (
        <StateBanner
          tone="success"
          title="Change Detection Complete"
          message={statusMessage}
        />
      ) : null}

      {analysisResult && analysisResult.warnings.length > 0
        ? analysisResult.warnings.map((warningText, index) => (
            <StateBanner
              key={`${index}-${warningText}`}
              tone="warning"
              title="Preprocessing Notice"
              message={warningText}
            />
          ))
        : null}

      {runState === 'backend-unavailable' ? (
        <StateBanner
          tone="warning"
          title="Backend Server Unreachable"
          message={statusMessage}
          action={
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                void handleAnalyseChanges()
              }}
            >
              Retry Analysis
            </button>
          }
        />
      ) : null}

      {runState === 'error' ? (
        <StateBanner
          tone="error"
          title="Analysis Failed"
          message={statusMessage}
        />
      ) : null}

      {analysisResult ? (
        <section aria-label="Measured change detection metrics">
          <div className="summary-grid">
            <article className="metric-card">
              <div className="metric-card-top">
                <span className="metric-label">Changed Area</span>
                <span className="badge badge-success">Measured Result</span>
              </div>
              <p className="metric-value">
                {analysisResult.metrics.changed_percentage.toFixed(2)}%
              </p>
              <p className="metric-detail">
                {analysisResult.metrics.changed_pixels.toLocaleString()} of{' '}
                {analysisResult.metrics.total_pixels.toLocaleString()} pixels
                classified as changed
              </p>
            </article>

            <article className="metric-card">
              <div className="metric-card-top">
                <span className="metric-label">Mask Threshold</span>
                <span className="badge badge-info">OpenCV</span>
              </div>
              <p className="metric-value">
                {analysisResult.metrics.threshold} / 255
              </p>
              <p className="metric-detail">
                Grayscale pixel difference cutoff applied to cv2.absdiff
              </p>
            </article>

            <article className="metric-card">
              <div className="metric-card-top">
                <span className="metric-label">Mean / Max Diff</span>
                <span className="badge badge-info">Intensity</span>
              </div>
              <p className="metric-value">
                {analysisResult.metrics.mean_difference.toFixed(2)} /{' '}
                {analysisResult.metrics.max_difference}
              </p>
              <p className="metric-detail">
                Average and peak grayscale pixel difference across the pair
              </p>
            </article>

            <article className="metric-card">
              <div className="metric-card-top">
                <span className="metric-label">Processed Frame</span>
                <span className="badge badge-neutral">
                  {analysisResult.resized ? 'Resized' : 'Matched'}
                </span>
              </div>
              <p className="metric-value">
                {analysisResult.processed_dimensions.width} ×{' '}
                {analysisResult.processed_dimensions.height}
              </p>
              <p className="metric-detail">
                Method: {analysisResult.method} (classical pixel baseline)
              </p>
            </article>
          </div>
        </section>
      ) : null}

      {!hasAnyImage ? (
        <section className="empty-state" aria-label="Empty workspace state">
          <LayersIcon width={28} height={28} color="var(--accent)" />
          <h2 className="empty-state-title">No Satellite Images Uploaded Yet</h2>
          <p className="empty-state-text">
            Upload a Before Image and an After Image above to inspect them with
            the interactive comparison slider and run OpenCV change detection.
          </p>
        </section>
      ) : null}

      {bothUploaded && activeBeforeUrl && activeAfterUrl && beforeImage && afterImage ? (
        <ImageComparison
          key={`${settings.defaultComparisonMode}-${analysisResult ? 'processed' : 'local'}`}
          beforeUrl={activeBeforeUrl}
          afterUrl={activeAfterUrl}
          beforeLabel={`Before • ${beforeImage.name}`}
          afterLabel={`After • ${afterImage.name}`}
          beforeDimensions={
            processedDimsLabel ??
            formatDimensions(beforeImage.width, beforeImage.height)
          }
          afterDimensions={
            processedDimsLabel ??
            formatDimensions(afterImage.width, afterImage.height)
          }
          defaultMode={settings.defaultComparisonMode}
          isDemoSample={false}
        />
      ) : null}

      {hasAnyImage ? (
        <ResultsGrid
          visuals={{
            beforeUrl: activeBeforeUrl,
            afterUrl: activeAfterUrl,
            beforeLabel: beforeImage?.name ?? 'Before Image',
            afterLabel: afterImage?.name ?? 'After Image',
            beforeDimensions:
              processedDimsLabel ??
              (beforeImage
                ? formatDimensions(beforeImage.width, beforeImage.height)
                : undefined),
            afterDimensions:
              processedDimsLabel ??
              (afterImage
                ? formatDimensions(afterImage.width, afterImage.height)
                : undefined),
            differenceMapUrl: analysisResult?.images.difference_map ?? null,
            binaryMaskUrl: analysisResult?.images.binary_mask ?? null,
            redOverlayUrl: analysisResult?.images.red_overlay ?? null,
            analysisMethodLabel: analysisResult ? 'OpenCV Result' : undefined,
            isDemoSample: false,
          }}
          backendPendingMessage={
            runState === 'backend-unavailable'
              ? 'Backend could not be reached. Start the FastAPI server and click Analyse Changes.'
              : 'Click Analyse Changes to compute this layer via the FastAPI OpenCV backend.'
          }
        />
      ) : null}
    </>
  )
}
