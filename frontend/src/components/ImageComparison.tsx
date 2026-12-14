import { useId, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import type { ComparisonMode } from '../types/analysis'
import { ColumnsIcon, SlidersIcon } from './Icons'

interface ImageComparisonProps {
  beforeUrl: string
  afterUrl: string
  beforeLabel?: string
  afterLabel?: string
  beforeDimensions?: string
  afterDimensions?: string
  defaultMode?: ComparisonMode
  isDemoSample?: boolean
}

export function ImageComparison({
  beforeUrl,
  afterUrl,
  beforeLabel = 'Before Image',
  afterLabel = 'After Image',
  beforeDimensions,
  afterDimensions,
  defaultMode = 'slider',
  isDemoSample = false,
}: ImageComparisonProps) {
  const [mode, setMode] = useState<ComparisonMode>(defaultMode)
  const [splitPct, setSplitPct] = useState(50)
  const [dragging, setDragging] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const rangeId = useId()

  const updateFromClientX = (clientX: number) => {
    const stage = stageRef.current
    if (!stage) return
    const rect = stage.getBoundingClientRect()
    if (rect.width <= 0) return
    const raw = ((clientX - rect.left) / rect.width) * 100
    const clamped = Math.max(0, Math.min(100, Math.round(raw)))
    setSplitPct(clamped)
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragging(true)
    updateFromClientX(event.clientX)
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return
    updateFromClientX(event.clientX)
  }

  const handlePointerUp = () => {
    setDragging(false)
  }

  return (
    <section className="panel" aria-labelledby="comparison-viewer-heading">
      <div className="panel-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <h2 id="comparison-viewer-heading" className="panel-title">
              Before / After Visual Comparison
            </h2>
            {isDemoSample ? (
              <span className="badge badge-demo">Sample Demo Preview</span>
            ) : (
              <span className="badge badge-info">Local Image Preview</span>
            )}
          </div>
          <p className="panel-description">
            {mode === 'slider'
              ? 'Drag across the image or use the slider below to wipe between earlier and later captures.'
              : 'Inspect both satellite captures next to each other at full view.'}
          </p>
        </div>

        <div className="segmented-control" role="group" aria-label="Comparison view mode">
          <button
            type="button"
            className="segmented-btn"
            aria-pressed={mode === 'slider'}
            onClick={() => setMode('slider')}
          >
            <SlidersIcon width={15} height={15} />
            Slider
          </button>
          <button
            type="button"
            className="segmented-btn"
            aria-pressed={mode === 'side-by-side'}
            onClick={() => setMode('side-by-side')}
          >
            <ColumnsIcon width={15} height={15} />
            Side-by-Side
          </button>
        </div>
      </div>

      {mode === 'slider' ? (
        <>
          <div
            ref={stageRef}
            className="comparison-stage"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            <img
              src={afterUrl}
              alt={afterLabel}
              className="comparison-img"
            />
            <img
              src={beforeUrl}
              alt={beforeLabel}
              className="comparison-img"
              style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
            />

            <div
              className="comparison-divider"
              style={{ insetInlineStart: `${splitPct}%` }}
              aria-hidden="true"
            >
              <div className="comparison-handle">
                <SlidersIcon width={16} height={16} />
              </div>
            </div>

            <span className="comparison-corner-label comparison-corner-label--left">
              {beforeLabel}
            </span>
            <span className="comparison-corner-label comparison-corner-label--right">
              {afterLabel}
            </span>
          </div>

          <div className="slider-control-row">
            <label htmlFor={rangeId} className="slider-control-label">
              Split position: <span className="cell-mono">{splitPct}%</span>
            </label>
            <input
              id={rangeId}
              type="range"
              min={0}
              max={100}
              value={splitPct}
              aria-label="Before and after comparison split percentage"
              aria-valuetext={`${splitPct}% Before, ${100 - splitPct}% After`}
              className="range-slider"
              style={{ ['--slider-progress' as string]: `${splitPct}%` }}
              onChange={(event) => setSplitPct(Number(event.target.value))}
            />
          </div>
        </>
      ) : (
        <div className="side-by-side-grid">
          <div className="result-layer-card">
            <div className="result-layer-header">
              <h3 className="result-layer-title">{beforeLabel}</h3>
              {beforeDimensions ? (
                <span className="badge badge-neutral">{beforeDimensions}</span>
              ) : null}
            </div>
            <div className="result-layer-viewport">
              <img src={beforeUrl} alt={beforeLabel} />
            </div>
          </div>

          <div className="result-layer-card">
            <div className="result-layer-header">
              <h3 className="result-layer-title">{afterLabel}</h3>
              {afterDimensions ? (
                <span className="badge badge-neutral">{afterDimensions}</span>
              ) : null}
            </div>
            <div className="result-layer-viewport">
              <img src={afterUrl} alt={afterLabel} />
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

