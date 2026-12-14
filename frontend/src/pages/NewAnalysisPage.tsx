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
        'Select both a before image and an after image before comparing.',
      )
      return
    }

    setRunState('loading')
    setAnalysisResult(null)
    setStatusMessage(
      `Sending image pair to ${settings.backendUrl} for OpenCV pixel differencing...`,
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
        `Comparison saved to SQLite: ${response.metrics.changed_percentage.toFixed(2)}% changed pixels (${response.metrics.changed_pixels.toLocaleString()} of ${response.metrics.total_pixels.toLocaleString()}) above threshold ${response.metrics.threshold}.`,
      )
      onBackendReachableChange?.(true)
    } catch (error) {
      if (error instanceof BackendApiError && error.isNetworkError) {
        setRunState('backend-unavailable')
        setStatusMessage(
          'Could not connect to the backend. Check that the API server is running.',
        )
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
          <h1 className="page-title">New analysis</h1>
          <p className="page-subtitle">
            Upload a before-and-after satellite image pair of the same area to
            compute pixel-level differences and save results to history.
          </p>
        </div>

        {hasAnyImage ? (
          <div className="page-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleResetPair}
              disabled={runState === 'loading'}
            >
              <TrashIcon width={14} height={14} />
              Clear pair
            </button>
          </div>
        ) : null}
      </header>

      <section
        className="upload-pair-grid"
        aria-label="Before and after image upload areas"
      >
        <ImageUploadCard
          slot="before"
          title="Before image"
          subtitle="Earlier baseline capture of the target area"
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
          title="After image"
          subtitle="Later follow-up capture of the same area"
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
          title="Image dimensions do not match"
          message={`Before image is ${formatDimensions(beforeImage.width, beforeImage.height)} and after image is ${formatDimensions(afterImage.width, afterImage.height)}. The backend will resize the after image to match the before image, which adjusts pixel dimensions only and does not geographically align images.`}
        />
      ) : null}

      <div className="action-toolbar">
        <div className="action-toolbar-info">
          <p className="panel-title">Pixel-difference comparison</p>
          <p className="panel-description">
            Threshold (0–255) controls sensitivity: lower values flag subtle
            brightness changes; higher values isolate stronger shifts.
          </p>
        </div>

        <div className="page-actions">
          <label htmlFor={thresholdId} className="threshold-control">
            <span>Threshold</span>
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
                <SpinnerIcon width={15} height={15} />
                Comparing...
              </>
            ) : (
              <>
                <LayersIcon width={15} height={15} />
                Compare images
              </>
            )}
          </button>
        </div>
      </div>

      {runState === 'loading' ? (
        <StateBanner
          tone="loading"
          title="Processing image pair"
          message={statusMessage}
        />
      ) : null}

      {runState === 'success' && analysisResult ? (
        <StateBanner
          tone="success"
          title="Comparison complete"
          message={statusMessage}
        />
      ) : null}

      {analysisResult && analysisResult.warnings.length > 0
        ? analysisResult.warnings.map((warningText, index) => (
            <StateBanner
              key={`${index}-${warningText}`}
              tone="warning"
              title="Resizing & alignment notice"
              message={warningText}
            />
          ))
        : null}

      {runState === 'backend-unavailable' ? (
        <StateBanner
          tone="error"
          title="Backend unavailable"
          message={statusMessage}
          action={
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                void handleAnalyseChanges()
              }}
            >
              Retry
            </button>
          }
        />
      ) : null}

      {runState === 'error' ? (
        <StateBanner
          tone="error"
          title="Comparison failed"
          message={statusMessage}
        />
      ) : null}

      {analysisResult ? (
        <>
          <section aria-label="Pixel difference metrics">
            <div className="telemetry-strip">
              <div className="telemetry-cell">
                <div className="metric-card-top">
                  <span className="metric-label">Changed pixels</span>
                  <span className="badge badge-danger">Pixel diff</span>
                </div>
                <p className="metric-value metric-value--change">
                  {analysisResult.metrics.changed_percentage.toFixed(2)}%
                </p>
                <p className="metric-detail">
                  {analysisResult.metrics.changed_pixels.toLocaleString()} of{' '}
                  {analysisResult.metrics.total_pixels.toLocaleString()} px (not
                  verified geographical change)
                </p>
              </div>

              <div className="telemetry-cell">
                <div className="metric-card-top">
                  <span className="metric-label">Threshold</span>
                  <span className="badge badge-neutral">Cutoff</span>
                </div>
                <p className="metric-value">
                  {analysisResult.metrics.threshold} / 255
                </p>
                <p className="metric-detail">
                  Grayscale difference cutoff
                </p>
              </div>

              <div className="telemetry-cell">
                <div className="metric-card-top">
                  <span className="metric-label">Mean / max diff</span>
                  <span className="badge badge-neutral">Intensity</span>
                </div>
                <p className="metric-value">
                  {analysisResult.metrics.mean_difference.toFixed(2)} /{' '}
                  {analysisResult.metrics.max_difference}
                </p>
                <p className="metric-detail">
                  Average and peak grayscale diff
                </p>
              </div>

              <div className="telemetry-cell">
                <div className="metric-card-top">
                  <span className="metric-label">Processed frame</span>
                  <span className="badge badge-neutral">
                    {analysisResult.resized ? 'Resized' : 'Matched'}
                  </span>
                </div>
                <p className="metric-value metric-value--compact">
                  {analysisResult.processed_dimensions.width} ×{' '}
                  {analysisResult.processed_dimensions.height} px
                </p>
                <p className="metric-detail">
                  Method: {analysisResult.method}
                </p>
              </div>
            </div>
          </section>

          <aside className="method-note" aria-label="Interpretation note">
            <strong>Interpretation note:</strong> This result reflects
            pixel-intensity differences between the two files. Lighting
            variation, cloud shadows, seasonal shifts, or misalignment can
            register as changed pixels.
          </aside>
        </>
      ) : null}

      {!hasAnyImage ? (
        <section className="empty-state" aria-label="Empty workspace state">
          <LayersIcon width={24} height={24} color="var(--text-muted)" />
          <h2 className="empty-state-title">Select two images to begin</h2>
          <p className="empty-state-text">
            Upload a before image and an after image (PNG, JPG, or JPEG) to
            preview them side by side and run OpenCV pixel-difference analysis.
          </p>
        </section>
      ) : null}

      {bothUploaded &&
      activeBeforeUrl &&
      activeAfterUrl &&
      beforeImage &&
      afterImage ? (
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
            beforeLabel: beforeImage?.name ?? 'Before image',
            afterLabel: afterImage?.name ?? 'After image',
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
            analysisMethodLabel: analysisResult ? 'OpenCV' : undefined,
            isDemoSample: false,
          }}
          backendPendingMessage={
            runState === 'backend-unavailable'
              ? 'Backend unavailable. Start the FastAPI server and click Compare images.'
              : 'Click Compare images to generate this output layer.'
          }
        />
      ) : null}
    </>
  )
}
