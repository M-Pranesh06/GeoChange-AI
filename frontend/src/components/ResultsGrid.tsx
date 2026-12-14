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
  statusTone: 'badge-info' | 'badge-success' | 'badge-neutral'
  caption: string
  placeholderTitle: string
  placeholderDesc: string
}

export function ResultsGrid({
  visuals,
  backendPendingMessage = 'Run Compare Images to generate this output layer.',
}: ResultsGridProps) {
  const hasRealResults = Boolean(
    visuals.differenceMapUrl &&
      visuals.binaryMaskUrl &&
      visuals.redOverlayUrl,
  )

  const computedBadgeTone = hasRealResults ? 'badge-success' : 'badge-neutral'
  const computedBadgeLabel = hasRealResults
    ? visuals.analysisMethodLabel ?? 'OpenCV'
    : 'Pending'

  const layers: LayerSpec[] = [
    {
      key: 'before',
      title: 'Before image',
      imageUrl: visuals.beforeUrl,
      statusLabel: visuals.beforeUrl
        ? visuals.beforeDimensions ?? 'Loaded'
        : 'Empty',
      statusTone: visuals.beforeUrl ? 'badge-info' : 'badge-neutral',
      caption: 'Earlier baseline image used as the reference frame.',
      placeholderTitle: 'No before image',
      placeholderDesc: 'Select a before image above to preview it here.',
    },
    {
      key: 'after',
      title: 'After image',
      imageUrl: visuals.afterUrl,
      statusLabel: visuals.afterUrl
        ? visuals.afterDimensions ?? 'Loaded'
        : 'Empty',
      statusTone: visuals.afterUrl ? 'badge-info' : 'badge-neutral',
      caption: 'Later follow-up image compared against the baseline frame.',
      placeholderTitle: 'No after image',
      placeholderDesc: 'Select an after image above to preview it here.',
    },
    {
      key: 'difference',
      title: 'Difference map',
      imageUrl: visuals.differenceMapUrl ?? null,
      statusLabel: computedBadgeLabel,
      statusTone: computedBadgeTone,
      caption:
        'Colorized absolute pixel difference (darker = low change, brighter = higher difference).',
      placeholderTitle: 'Not generated yet',
      placeholderDesc: backendPendingMessage,
    },
    {
      key: 'mask',
      title: 'Binary mask',
      imageUrl: visuals.binaryMaskUrl ?? null,
      statusLabel: computedBadgeLabel,
      statusTone: computedBadgeTone,
      caption:
        'Thresholded black-and-white mask where white pixels exceed the difference cutoff.',
      placeholderTitle: 'Not generated yet',
      placeholderDesc: backendPendingMessage,
    },
    {
      key: 'overlay',
      title: 'Red overlay',
      imageUrl: visuals.redOverlayUrl ?? null,
      statusLabel: computedBadgeLabel,
      statusTone: computedBadgeTone,
      caption:
        'Pixels above threshold highlighted in red on top of the after image.',
      placeholderTitle: 'Not generated yet',
      placeholderDesc: backendPendingMessage,
    },
  ]

  return (
    <section className="panel" aria-labelledby="results-layout-heading">
      <div className="panel-header">
        <div>
          <h2 id="results-layout-heading" className="panel-title">
            Output layers
          </h2>
          <p className="panel-description">
            {hasRealResults
              ? 'Generated from the uploaded pair using OpenCV absolute pixel differencing and thresholding.'
              : 'Uploaded images are previewed locally. Output layers populate after running Compare Images.'}
          </p>
        </div>
        {hasRealResults ? (
          <span className="badge badge-success">OpenCV absdiff</span>
        ) : (
          <span className="badge badge-neutral">5 layers</span>
        )}
      </div>

      <div className="results-stack">
        <div className="results-row-inputs">
          {layers.slice(0, 2).map((layer) => (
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
                    <LayersIcon width={20} height={20} />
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

        <div className="results-row-outputs">
          {layers.slice(2).map((layer) => (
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
                    <LayersIcon width={20} height={20} />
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
      </div>
    </section>
  )
}
