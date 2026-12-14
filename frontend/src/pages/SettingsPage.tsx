import { useState } from 'react'
import type { FormEvent } from 'react'
import { SpinnerIcon } from '../components/Icons'
import { StateBanner } from '../components/StateBanner'
import { DEFAULT_APP_SETTINGS } from '../data/demoData'
import { fetchBackendHealth } from '../services/api'
import type { AppSettings, ComparisonMode } from '../types/analysis'

interface SettingsPageProps {
  settings: AppSettings
  onSaveSettings: (next: AppSettings) => void
  onBackendReachableChange?: (reachable: boolean) => void
}

type ConnectionTestState = 'idle' | 'testing' | 'unavailable' | 'reachable'

export function SettingsPage({
  settings,
  onSaveSettings,
  onBackendReachableChange,
}: SettingsPageProps) {
  const [draft, setDraft] = useState<AppSettings>(settings)
  const [savedBanner, setSavedBanner] = useState(false)
  const [connectionState, setConnectionState] =
    useState<ConnectionTestState>('idle')
  const [connectionNote, setConnectionNote] = useState('')

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSaveSettings(draft)
    setSavedBanner(true)
  }

  const handleReset = () => {
    setDraft(DEFAULT_APP_SETTINGS)
    onSaveSettings(DEFAULT_APP_SETTINGS)
    setSavedBanner(true)
  }

  const handleTestConnection = async () => {
    setConnectionState('testing')
    const cleanUrl = draft.backendUrl.trim().replace(/\/+$/, '')
    setConnectionNote(`Checking ${cleanUrl}/api/health...`)

    try {
      const health = await fetchBackendHealth(draft.backendUrl)
      setConnectionState('reachable')
      setConnectionNote(
        `${health.service} responded (${health.engine}): ${health.message}`,
      )
      onBackendReachableChange?.(true)
    } catch (error) {
      setConnectionState('unavailable')
      setConnectionNote(
        error instanceof Error
          ? error.message
          : `No backend service is currently reachable at ${cleanUrl}.`,
      )
      onBackendReachableChange?.(false)
    }
  }

  return (
    <>
      <header className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">Workspace Settings</h1>
          <p className="page-subtitle">
            Configure upload limits, comparison defaults, and the GeoChange AI
            FastAPI backend endpoint.
          </p>
        </div>
      </header>

      {savedBanner ? (
        <StateBanner
          tone="success"
          title="Settings Saved"
          message="Your preferences have been saved locally in this browser."
        />
      ) : null}

      <form className="panel" onSubmit={handleSubmit}>
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Analysis &amp; Viewer Preferences</h2>
            <p className="panel-description">
              These options control local image validation, the backend API URL,
              and how comparison panels open by default.
            </p>
          </div>
        </div>

        <div className="form-grid">
          <div className="field-group">
            <label htmlFor="backend-url" className="field-label">
              Backend API Base URL
            </label>
            <input
              id="backend-url"
              type="url"
              className="text-input"
              value={draft.backendUrl}
              onChange={(event) => {
                setSavedBanner(false)
                setDraft({ ...draft, backendUrl: event.target.value })
              }}
              placeholder="http://localhost:8000"
              required
            />
            <span className="field-help">
              Base URL for the FastAPI service (uses /api/health and
              /api/analyze).
            </span>
          </div>

          <div className="field-group">
            <label htmlFor="default-comparison" className="field-label">
              Default Comparison View
            </label>
            <select
              id="default-comparison"
              className="select-input"
              value={draft.defaultComparisonMode}
              onChange={(event) => {
                setSavedBanner(false)
                setDraft({
                  ...draft,
                  defaultComparisonMode: event.target.value as ComparisonMode,
                })
              }}
            >
              <option value="slider">Interactive Split Slider</option>
              <option value="side-by-side">Side-by-Side Comparison</option>
            </select>
            <span className="field-help">
              Initial layout when inspecting a Before/After pair.
            </span>
          </div>

          <div className="field-group">
            <label htmlFor="max-upload-mb" className="field-label">
              Maximum Image File Size
            </label>
            <select
              id="max-upload-mb"
              className="select-input"
              value={draft.maxFileSizeMb}
              onChange={(event) => {
                setSavedBanner(false)
                setDraft({
                  ...draft,
                  maxFileSizeMb: Number(event.target.value),
                })
              }}
            >
              <option value={5}>5 MB</option>
              <option value={10}>10 MB</option>
              <option value={25}>25 MB (Recommended)</option>
              <option value={50}>50 MB</option>
            </select>
            <span className="field-help">
              Prevents accidental browser memory spikes from oversized files.
            </span>
          </div>
        </div>

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={draft.showDimensionWarnings}
            onChange={(event) => {
              setSavedBanner(false)
              setDraft({
                ...draft,
                showDimensionWarnings: event.target.checked,
              })
            }}
          />
          <div>
            <span className="field-label" style={{ display: 'block' }}>
              Warn when Before and After image dimensions differ
            </span>
            <span className="field-help">
              Reminds you when resizing is needed and clarifies that resizing
              does not geographically align images.
            </span>
          </div>
        </label>

        <div className="page-actions" style={{ paddingBlockStart: '0.25rem' }}>
          <button type="submit" className="btn btn-primary">
            Save Settings
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              void handleTestConnection()
            }}
            disabled={connectionState === 'testing'}
          >
            {connectionState === 'testing' ? (
              <>
                <SpinnerIcon width={15} height={15} />
                Testing Connection...
              </>
            ) : (
              'Test Backend Connection'
            )}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleReset}
          >
            Reset Defaults
          </button>
        </div>
      </form>

      {connectionState === 'testing' ? (
        <StateBanner
          tone="loading"
          title="Checking Backend Availability"
          message={connectionNote}
        />
      ) : null}

      {connectionState === 'unavailable' ? (
        <StateBanner
          tone="error"
          title="Backend Unavailable"
          message={connectionNote}
        />
      ) : null}

      {connectionState === 'reachable' ? (
        <StateBanner
          tone="success"
          title="Backend Connected"
          message={connectionNote}
        />
      ) : null}
    </>
  )
}
