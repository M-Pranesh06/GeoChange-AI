import type { ResultsVisualSet } from '../types/analysis'
import { LayersIcon } from './Icons'

interface ResultsGridProps {
  visuals: ResultsVisualSet
  backendPendingMessage?: string
}

interface LayerSpec {
  key: string
  title: string
  imageUrl: string | null | undefined
  statusLabel: string
  statusTone: 'badge-info' | 'badge-demo' | 'badge-success' | 'badge-neutral'
  caption: string
  placeholderTitle: string
  placeholderDesc: string
}

export function ResultsGrid({
  visuals,
  backendPendingMessage = 'Click Analyse Changes to generate this layer using the OpenCV backend.',
}: ResultsGridProps) {
  const hasRealResults = Boolean(
    !visuals.isDemoSample &&
      visuals.differenceMapUrl &&
      visuals.binaryMaskUrl &&
      visuals.redOverlayUrl,
  )

  const computedBadgeTone = visuals.isDemoSample
    ? 'badge-demo'
    : hasRealResults
      ? 'badge-success'
      : 'badge-neutral'

  const computedBadgeLabel = visuals.isDemoSample
    ? 'Sample Demo'
    : hasRealResults
      ? visuals.analysisMethodLabel ?? 'OpenCV Result'
      : 'Not Run Yet'

  const layers: LayerSpec[] = [
    {
      key: 'before',
      title: 'Before Image',
      imageUrl: visuals.beforeUrl,
      statusLabel: visuals.isDemoSample
        ? 'Sample Demo'
        : visuals.beforeUrl
          ? visuals.beforeDimensions ?? 'Local Preview'
          : 'Not Uploaded',
      statusTone: visuals.isDemoSample
        ? 'badge-demo'
        : visuals.beforeUrl
          ? 'badge-info'
          : 'badge-neutral',
      caption: 'Earlier baseline satellite capture used as the reference frame.',
      placeholderTitle: 'No Before Image',
      placeholderDesc: 'Upload a Before Image above to preview it here.',
    },
    {
      key: 'after',
      title: 'After Image',
      imageUrl: visuals.afterUrl,
      statusLabel: visuals.isDemoSample
        ? 'Sample Demo'
        : visuals.afterUrl
          ? visuals.afterDimensions ?? 'Local Preview'
          : 'Not Uploaded',
      statusTone: visuals.isDemoSample
        ? 'badge-demo'
        : visuals.afterUrl
          ? 'badge-info'
          : 'badge-neutral',
      caption: 'Later satellite capture compared against the baseline frame.',
      placeholderTitle: 'No After Image',
      placeholderDesc: 'Upload an After Image above to preview it here.',
    },
    {
      key: 'difference',
      title: 'Difference Map',
      imageUrl: visuals.differenceMapUrl ?? null,
      statusLabel: computedBadgeLabel,
      statusTone: computedBadgeTone,
      caption:
        'Highlights continuous pixel-level change intensity from low (dark) to high (bright).',
      placeholderTitle: 'Awaiting Analysis',
      placeholderDesc: backendPendingMessage,
    },
    {
      key: 'mask',
      title: 'Binary Change Mask',
      imageUrl: visuals.binaryMaskUrl ?? null,
      statusLabel: computedBadgeLabel,
      statusTone: computedBadgeTone,
      caption:
        'Clean black-and-white mask where white pixels mark detected surface change.',
      placeholderTitle: 'Awaiting Analysis',
      placeholderDesc: backendPendingMessage,
    },
    {
      key: 'overlay',
      title: 'Red Overlay',
      imageUrl: visuals.redOverlayUrl ?? null,
      statusLabel: computedBadgeLabel,
      statusTone: computedBadgeTone,
      caption:
        'Detected change regions tinted in red directly on top of the After Image.',
      placeholderTitle: 'Awaiting Analysis',
      placeholderDesc: backendPendingMessage,
    },
  ]

  return (
    <section className="panel" aria-labelledby="results-layout-heading">
      <div className="panel-header">
        <div>
          <h2 id="results-layout-heading" className="panel-title">
            Change Detection Output Layers
          </h2>
          <p className="panel-description">
            {visuals.isDemoSample
              ? 'Showing illustrative sample output layers to demonstrate how GeoChange AI presents results.'
              : hasRealResults
                ? 'Generated from your uploaded image pair using OpenCV pixel differencing (cv2.absdiff).'
                : 'Your uploaded Before and After images are previewed locally. Click Analyse Changes to compute the output layers.'}
          </p>
        </div>
        {visuals.isDemoSample ? (
          <span className="badge badge-demo">Sample Demonstration Only</span>
        ) : hasRealResults ? (
          <span className="badge badge-success">OpenCV Pixel Analysis</span>
        ) : (
          <span className="badge badge-neutral">5-Layer Result Layout</span>
        )}
      </div>

      <div className="results-grid">
        {layers.map((layer) => (
          <article key={layer.key} className="result-layer-card">
            <div className="result-layer-header">
              <h3 className="result-layer-title">{layer.title}</h3>
              <span className={`badge ${layer.statusTone}`}>
                {layer.statusLabel}
              </span>
            </div>

            <div className="result-layer-viewport">
              {layer.imageUrl ? (
                <img src={layer.imageUrl} alt={layer.title} />
              ) : (
                <div className="result-placeholder">
                  <LayersIcon width={22} height={22} />
                  <p className="result-placeholder-title">
                    {layer.placeholderTitle}
                  </p>
                  <p className="result-placeholder-desc">
                    {layer.placeholderDesc}
                  </p>
                </div>
              )}
            </div>

            <p className="result-layer-caption">{layer.caption}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
