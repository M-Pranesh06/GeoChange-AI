import { useEffect, useMemo, useState } from 'react'
import {
  DownloadIcon,
  LayersIcon,
  ReplaceIcon,
  SearchIcon,
  SpinnerIcon,
} from '../components/Icons'
import { StateBanner } from '../components/StateBanner'
import {
  downloadHistoryReport,
  fetchBackendHealth,
  fetchHistoryList,
  resolveBackendAssetUrl,
} from '../services/api'
import type {
  AppSettings,
  BackendHealthResponse,
  HistoryRecordSummary,
  NavSection,
} from '../types/analysis'
import { formatDimensions } from '../utils/imageValidation'

interface OverviewPageProps {
  settings: AppSettings
  onNavigate: (section: NavSection) => void
  onOpenHistoryRecord: (analysisId: string) => void
  onBackendReachableChange?: (reachable: boolean) => void
}

type DateFilterOption = 'all' | '24h' | '7d' | '30d'
type SortOrder = 'newest' | 'oldest'

function formatDateCompact(isoString: string): string {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  return date.toLocaleString(undefined, {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function OverviewPage({
  settings,
  onNavigate,
  onOpenHistoryRecord,
  onBackendReachableChange,
}: OverviewPageProps) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [health, setHealth] = useState<BackendHealthResponse | null>(null)
  const [records, setRecords] = useState<HistoryRecordSummary[]>([])
  const [totalSaved, setTotalSaved] = useState<number | null>(null)
  const [retentionLimit, setRetentionLimit] = useState<number | null>(null)
  const [refreshTick, setRefreshTick] = useState(0)

  const [searchQuery, setSearchQuery] = useState('')
  const [dateFilter, setDateFilter] = useState<DateFilterOption>('all')
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest')
  const [referenceNowMs, setReferenceNowMs] = useState(() => Date.now())
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [reportError, setReportError] = useState<string | null>(null)

  const handleRefresh = () => {
    setLoading(true)
    setError(null)
    setReportError(null)
    setReferenceNowMs(Date.now())
    setRefreshTick((prev) => prev + 1)
  }

  useEffect(() => {
    let active = true

    const loadOverview = async () => {
      const [healthRes, historyRes] = await Promise.allSettled([
        fetchBackendHealth(settings.backendUrl, 2500),
        fetchHistoryList(settings.backendUrl, 100),
      ])

      if (!active) return

      if (healthRes.status === 'fulfilled') {
        setHealth(healthRes.value)
        onBackendReachableChange?.(true)
      } else {
        setHealth(null)
        onBackendReachableChange?.(false)
      }

      if (historyRes.status === 'fulfilled') {
        setRecords(historyRes.value.items)
        setTotalSaved(historyRes.value.total)
        setRetentionLimit(historyRes.value.retention_limit)
        setReferenceNowMs(Date.now())
        setError(null)
      } else {
        setRecords([])
        setTotalSaved(null)
        setRetentionLimit(null)
        setError(
          'Could not connect to the backend. Check that the API server is running.',
        )
      }

      setLoading(false)
    }

    void loadOverview()

    return () => {
      active = false
    }
  }, [settings.backendUrl, refreshTick, onBackendReachableChange])

  const latestRun = records[0] ?? null

  const filteredRecords = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase()
    const cutoffMs =
      dateFilter === '24h'
        ? referenceNowMs - 24 * 60 * 60 * 1000
        : dateFilter === '7d'
          ? referenceNowMs - 7 * 24 * 60 * 60 * 1000
          : dateFilter === '30d'
            ? referenceNowMs - 30 * 24 * 60 * 60 * 1000
            : null

    const matching = records.filter((record) => {
      if (trimmed) {
        const matchesText =
          record.before_filename.toLowerCase().includes(trimmed) ||
          record.after_filename.toLowerCase().includes(trimmed) ||
          record.analysis_id.toLowerCase().includes(trimmed)
        if (!matchesText) return false
      }

      if (cutoffMs !== null) {
        const createdMs = Date.parse(record.created_at)
        if (!Number.isNaN(createdMs) && createdMs < cutoffMs) {
          return false
        }
      }

      return true
    })

    const sorted = [...matching].sort((a, b) => {
      const ta = Date.parse(a.created_at) || 0
      const tb = Date.parse(b.created_at) || 0
      return sortOrder === 'newest' ? tb - ta : ta - tb
    })

    return sorted
  }, [records, searchQuery, dateFilter, sortOrder, referenceNowMs])

  const hasActiveFilters =
    searchQuery.trim().length > 0 || dateFilter !== 'all'

  const clearFilters = () => {
    setSearchQuery('')
    setDateFilter('all')
    setSortOrder('newest')
  }

  const handleDownloadReport = async (analysisId: string) => {
    setDownloadingId(analysisId)
    setReportError(null)
    try {
      await downloadHistoryReport(settings.backendUrl, analysisId)
    } catch (err) {
      setReportError(
        err instanceof Error ? err.message : 'Failed to download PDF report.',
      )
    } finally {
      setDownloadingId(null)
    }
  }

  return (
    <>
      <header className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">Workspace overview</h1>
          <p className="page-subtitle">
            Compare before-and-after satellite images with OpenCV pixel
            differencing and review saved runs in SQLite.
          </p>
        </div>

        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleRefresh}
            disabled={loading}
          >
            {loading ? (
              <SpinnerIcon width={15} height={15} />
            ) : (
              <ReplaceIcon width={15} height={15} />
            )}
            Refresh
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate('new-analysis')}
          >
            <LayersIcon width={15} height={15} />
            Compare two images
          </button>
        </div>
      </header>

      <section aria-label="Operational summary">
        <div className="telemetry-strip">
          <div className="telemetry-cell">
            <div className="metric-card-top">
              <span className="metric-label">Saved analyses</span>
              <span className="badge badge-neutral">SQLite</span>
            </div>
            <p className="metric-value">
              {loading
                ? '—'
                : totalSaved !== null
                  ? totalSaved.toLocaleString()
                  : 'Unavailable'}
            </p>
            <p className="metric-detail">
              {totalSaved !== null
                ? 'Persisted comparisons'
                : 'Backend connection required'}
            </p>
          </div>

          <div className="telemetry-cell">
            <div className="metric-card-top">
              <span className="metric-label">Latest changed pixels</span>
              <span className="badge badge-neutral">Pixel diff</span>
            </div>
            <p
              className={`metric-value ${latestRun ? 'metric-value--change' : ''}`}
            >
              {loading
                ? '—'
                : latestRun
                  ? `${latestRun.metrics.changed_percentage.toFixed(2)}%`
                  : totalSaved === 0
                    ? 'No runs yet'
                    : 'Unavailable'}
            </p>
            <p className="metric-detail">
              {latestRun
                ? `${latestRun.before_filename} → ${latestRun.after_filename}`
                : 'Above threshold in latest run'}
            </p>
          </div>

          <div className="telemetry-cell">
            <div className="metric-card-top">
              <span className="metric-label">Processing engine</span>
              <span
                className={`badge ${health ? 'badge-success' : 'badge-warning'}`}
              >
                {health ? 'Online' : loading ? 'Checking' : 'Offline'}
              </span>
            </div>
            <p className="metric-value metric-value--compact">
              {health ? health.engine : loading ? '—' : 'Disconnected'}
            </p>
            <p className="metric-detail">OpenCV baseline (U-Net planned)</p>
          </div>

          <div className="telemetry-cell">
            <div className="metric-card-top">
              <span className="metric-label">Artifact retention</span>
              <span className="badge badge-neutral">Disk</span>
            </div>
            <p className="metric-value metric-value--compact">
              {loading
                ? '—'
                : retentionLimit !== null
                  ? `${retentionLimit} newest runs`
                  : 'Unavailable'}
            </p>
            <p className="metric-detail">PNG layers retained on disk</p>
          </div>
        </div>
      </section>

      {error ? (
        <StateBanner
          tone="error"
          title="Backend unavailable"
          message={error}
          action={
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate('settings')}
            >
              Check Settings
            </button>
          }
        />
      ) : null}

      {reportError ? (
        <StateBanner
          tone="error"
          title="Report download failed"
          message={reportError}
        />
      ) : null}

      <section className="panel" aria-labelledby="overview-recent-heading">
        <div className="panel-header">
          <div>
            <h2 id="overview-recent-heading" className="panel-title">
              Recent analyses
            </h2>
            <p className="panel-description">
              Search, filter, inspect saved comparisons, or download a PDF
              report.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onNavigate('history')}
          >
            View all history
          </button>
        </div>

        {!loading && !error && records.length > 0 ? (
          <div className="filter-toolbar">
            <div className="search-input-wrap">
              <span className="search-input-icon">
                <SearchIcon width={15} height={15} />
              </span>
              <input
                type="search"
                className="text-input search-input"
                placeholder="Search filenames or analysis ID..."
                aria-label="Search saved analysis filenames"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </div>

            <div className="filter-controls-group">
              <label htmlFor="overview-date-filter" className="sr-only">
                Filter by date
              </label>
              <select
                id="overview-date-filter"
                className="select-input filter-select"
                value={dateFilter}
                onChange={(event) => {
                  setReferenceNowMs(Date.now())
                  setDateFilter(event.target.value as DateFilterOption)
                }}
              >
                <option value="all">All dates</option>
                <option value="24h">Last 24 hours</option>
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
              </select>

              <label htmlFor="overview-sort-order" className="sr-only">
                Sort analyses
              </label>
              <select
                id="overview-sort-order"
                className="select-input filter-select"
                value={sortOrder}
                onChange={(event) =>
                  setSortOrder(event.target.value as SortOrder)
                }
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </div>
          </div>
        ) : null}

        {loading ? (
          <StateBanner
            tone="loading"
            title="Loading recent analyses"
            message={`Reading saved history from ${settings.backendUrl}...`}
          />
        ) : error ? (
          <div className="empty-state">
            <p className="empty-state-title">History unavailable</p>
            <p className="empty-state-text">
              Start the FastAPI backend at {settings.backendUrl} and click
              Refresh to load recent analyses.
            </p>
          </div>
        ) : records.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-title">
              No analyses yet. Run your first comparison to see it here.
            </p>
            <p className="empty-state-text">
              Upload a before and after satellite image in New Analysis to
              compute pixel differences and save the result.
            </p>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onNavigate('new-analysis')}
            >
              Compare two images
            </button>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-title">No matching analyses</p>
            <p className="empty-state-text">
              No saved analyses matched your current search or date filter.
            </p>
            {hasActiveFilters ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={clearFilters}
              >
                Clear filters
              </button>
            ) : null}
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="overview-recent-heading"
            className="table-wrapper"
          >
            <table className="data-table">
              <thead>
                <tr>
                  <th>Preview</th>
                  <th>Image pair</th>
                  <th>Date</th>
                  <th className="th-num">Dimensions</th>
                  <th className="th-num">Changed pixels</th>
                  <th className="th-num">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((record) => {
                  const isDownloading = downloadingId === record.analysis_id
                  return (
                    <tr key={record.analysis_id}>
                      <td data-label="Preview">
                        {record.artifacts_available ? (
                          <div className="thumb-pair">
                            <img
                              src={resolveBackendAssetUrl(
                                settings.backendUrl,
                                `/api/history/${record.analysis_id}/images/before_image`,
                              )}
                              alt={`Before thumbnail for ${record.before_filename}`}
                              className="thumb-img"
                              loading="lazy"
                            />
                            <img
                              src={resolveBackendAssetUrl(
                                settings.backendUrl,
                                `/api/history/${record.analysis_id}/images/after_image`,
                              )}
                              alt={`After thumbnail for ${record.after_filename}`}
                              className="thumb-img"
                              loading="lazy"
                            />
                          </div>
                        ) : (
                          <span className="badge badge-neutral">
                            Metrics only
                          </span>
                        )}
                      </td>
                      <th>
                        <span
                          title={`${record.before_filename} → ${record.after_filename}`}
                        >
                          {record.before_filename} → {record.after_filename}
                        </span>
                        <span className="cell-sub cell-mono">
                          {record.analysis_id.slice(0, 8)} • {record.method}
                        </span>
                      </th>
                      <td data-label="Date">
                        {formatDateCompact(record.created_at)}
                      </td>
                      <td data-label="Dimensions" className="cell-num">
                        {formatDimensions(
                          record.processed_dimensions.width,
                          record.processed_dimensions.height,
                        )}
                      </td>
                      <td data-label="Changed pixels" className="cell-num">
                        {record.metrics.changed_percentage.toFixed(2)}%
                      </td>
                      <td data-label="Actions" style={{ textAlign: 'end' }}>
                        <div
                          className="page-actions"
                          style={{ justifyContent: 'flex-end' }}
                        >
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() =>
                              onOpenHistoryRecord(record.analysis_id)
                            }
                          >
                            View
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            disabled={isDownloading}
                            aria-label={`Download PDF report for ${record.before_filename} to ${record.after_filename}`}
                            onClick={() => {
                              void handleDownloadReport(record.analysis_id)
                            }}
                          >
                            {isDownloading ? (
                              <SpinnerIcon width={13} height={13} />
                            ) : (
                              <DownloadIcon width={13} height={13} />
                            )}
                            PDF
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <aside className="method-note" aria-label="Current method limitations">
        <strong>Method &amp; limitations:</strong> GeoChange AI currently
        compares images using OpenCV absolute pixel differencing (
        <code>cv2.absdiff</code>) and grayscale thresholding. Lighting, cloud
        cover, seasonal shifts, or unaligned crops can affect results; resizing
        mismatched inputs does not geographically co-register images.
      </aside>
    </>
  )
}
