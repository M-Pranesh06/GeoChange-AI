import { useState } from 'react'
import type { FormEvent } from 'react'
import { SpinnerIcon } from '../components/Icons'
import { StateBanner } from '../components/StateBanner'
import { DEFAULT_APP_SETTINGS } from '../data/demoData'
import { fetchBackendHealth, normalizeBackendUrl } from '../services/api'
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
  const [formError, setFormError] = useState<string | null>(null)
  const [connectionState, setConnectionState] =
    useState<ConnectionTestState>('idle')
  const [connectionNote, setConnectionNote] = useState('')

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)
    try {
      const normalizedUrl = normalizeBackendUrl(draft.backendUrl)
      const cleanedDraft: AppSettings = { ...draft, backendUrl: normalizedUrl }
      setDraft(cleanedDraft)
      onSaveSettings(cleanedDraft)
      setSavedBanner(true)
    } catch (error) {
      setSavedBanner(false)
      setFormError(
        error instanceof Error ? error.message : 'Invalid backend API URL.',
      )
    }
  }

  const handleReset = () => {
    setDraft(DEFAULT_APP_SETTINGS)
    onSaveSettings(DEFAULT_APP_SETTINGS)
    setFormError(null)
    setSavedBanner(true)
  }

  const handleTestConnection = async () => {
    setConnectionState('testing')
    setFormError(null)

    try {
      const cleanUrl = normalizeBackendUrl(draft.backendUrl)
      setConnectionNote(`Checking ${cleanUrl}/api/health...`)
      const health = await fetchBackendHealth(cleanUrl)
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
          : 'Could not connect to the backend. Check that the API server is running.',
      )
      onBackendReachableChange?.(false)
    }
  }

  return (
    <>
      <header className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Configure the FastAPI backend URL, local upload limits, and default
            comparison layout.
          </p>
        </div>
      </header>

      {savedBanner ? (
        <StateBanner
          tone="success"
          title="Settings saved"
          message="Your preferences have been saved locally in this browser."
        />
      ) : null}

      {formError ? (
        <StateBanner
          tone="error"
          title="Invalid settings"
          message={formError}
        />
      ) : null}

      <form className="panel" onSubmit={handleSubmit}>
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Backend connection</h2>
            <p className="panel-description">
              Base URL used for health checks, image comparison, and SQLite
              history endpoints.
            </p>
          </div>
        </div>

        <div className="form-grid">
          <div className="field-group">
            <label htmlFor="backend-url" className="field-label">
              Backend API URL
            </label>
            <input
              id="backend-url"
              type="url"
              className="text-input cell-mono"
              value={draft.backendUrl}
              onChange={(event) => {
                setSavedBanner(false)
                setFormError(null)
                setDraft({ ...draft, backendUrl: event.target.value })
              }}
              placeholder="http://127.0.0.1:8000"
              required
            />
            <span className="field-help">
              Default local FastAPI address: http://127.0.0.1:8000
            </span>
          </div>
        </div>

        <div
          className="panel-header"
          style={{
            paddingBlockStart: '0.75rem',
            borderBlockStart: '1px solid var(--border-subtle)',
          }}
        >
          <div>
            <h2 className="panel-title">Viewer &amp; validation defaults</h2>
            <p className="panel-description">
              Controls local file validation and how before/after pairs open by
              default.
            </p>
          </div>
        </div>

        <div className="form-grid">
          <div className="field-group">
            <label htmlFor="default-comparison" className="field-label">
              Default comparison view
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
              <option value="slider">Split slider</option>
              <option value="side-by-side">Side-by-side</option>
            </select>
            <span className="field-help">
              Initial layout when inspecting a before/after pair.
            </span>
          </div>

          <div className="field-group">
            <label htmlFor="max-upload-mb" className="field-label">
              Maximum image file size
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
              Client-side limit before sending files to the backend.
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
              Warn when before and after image dimensions differ
            </span>
            <span className="field-help">
              Alerts you before running analysis when resizing will be required.
            </span>
          </div>
        </label>

        <div className="page-actions" style={{ paddingBlockStart: '0.25rem' }}>
          <button type="submit" className="btn btn-primary">
            Save settings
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
                Testing connection...
              </>
            ) : (
              'Test backend connection'
            )}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleReset}
          >
            Reset defaults
          </button>
        </div>
      </form>

      {connectionState === 'testing' ? (
        <StateBanner
          tone="loading"
          title="Checking backend availability"
          message={connectionNote}
        />
      ) : null}

      {connectionState === 'unavailable' ? (
        <StateBanner
          tone="error"
          title="Backend unavailable"
          message={connectionNote}
        />
      ) : null}

      {connectionState === 'reachable' ? (
        <StateBanner
          tone="success"
          title="Backend connected"
          message={connectionNote}
        />
      ) : null}
    </>
  )
}
