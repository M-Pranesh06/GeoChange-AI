import { useEffect, useMemo, useState } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import {
  DownloadIcon,
  HistoryIcon,
  LayersIcon,
  ReplaceIcon,
  SearchIcon,
  SpinnerIcon,
  TrashIcon,
} from '../components/Icons'
import { ImageComparison } from '../components/ImageComparison'
import { ResultsGrid } from '../components/ResultsGrid'
import { StateBanner } from '../components/StateBanner'
import {
  BackendApiError,
  deleteHistoryRecordRequest,
  downloadHistoryReport,
  fetchHistoryDetail,
  fetchHistoryList,
  resolveBackendAssetUrl,
} from '../services/api'
import type {
  AppSettings,
  HistoryRecordDetail,
  HistoryRecordSummary,
  NavSection,
} from '../types/analysis'
import { formatDimensions } from '../utils/imageValidation'

interface HistoryPageProps {
  settings: AppSettings
  initialSelectedId?: string | null
  onNavigate: (section: NavSection) => void
  onBackendReachableChange?: (reachable: boolean) => void
}

function formatTimestamp(isoString: string): string {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function HistoryPage({
  settings,
  initialSelectedId = null,
  onNavigate,
  onBackendReachableChange,
}: HistoryPageProps) {
  const [records, setRecords] = useState<HistoryRecordSummary[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [retentionLimit, setRetentionLimit] = useState(20)
  const [loadingList, setLoadingList] = useState(true)
  const [listError, setListError] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId)
  const [selectedDetail, setSelectedDetail] =
    useState<HistoryRecordDetail | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(Boolean(initialSelectedId))
  const [detailError, setDetailError] = useState<string | null>(null)

  const [recordToDelete, setRecordToDelete] =
    useState<HistoryRecordSummary | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [downloadingReport, setDownloadingReport] = useState(false)
  const [refreshTick, setRefreshTick] = useState(0)

  const handleRefresh = () => {
    setLoadingList(true)
    setListError(null)
    setRefreshTick((prev) => prev + 1)
  }

  useEffect(() => {
    let active = true

    const fetchInitial = async () => {
      try {
        const data = await fetchHistoryList(settings.backendUrl, 50)
        if (!active) return
        setRecords(data.items)
        setTotalCount(data.total)
        setRetentionLimit(data.retention_limit)
        setListError(null)
        onBackendReachableChange?.(true)
      } catch (error) {
        if (!active) return
        if (error instanceof BackendApiError && error.isNetworkError) {
          setListError(
            'Could not connect to the backend. Check that the API server is running.',
          )
          onBackendReachableChange?.(false)
        } else {
          setListError(
            error instanceof Error
              ? error.message
              : 'Failed to load analysis history.',
          )
        }
      } finally {
        if (active) {
          setLoadingList(false)
        }
      }
    }

    void fetchInitial()

    return () => {
      active = false
    }
  }, [settings.backendUrl, refreshTick, onBackendReachableChange])

  useEffect(() => {
    if (!initialSelectedId) return
    let active = true

    const loadInitialDetail = async () => {
      try {
        const detail = await fetchHistoryDetail(
          settings.backendUrl,
          initialSelectedId,
        )
        if (!active) return
        setSelectedDetail(detail)
        setDetailError(null)
      } catch (error) {
        if (!active) return
        setSelectedDetail(null)
        setDetailError(
          error instanceof Error
            ? error.message
            : 'Failed to load saved record details.',
        )
      } finally {
        if (active) {
          setLoadingDetail(false)
        }
      }
    }

    void loadInitialDetail()

    return () => {
      active = false
    }
  }, [initialSelectedId, settings.backendUrl])

  const handleOpenRecord = async (analysisId: string) => {
    setSelectedId(analysisId)
    setLoadingDetail(true)
    setDetailError(null)
    setActionSuccess(null)
    setActionError(null)
    try {
      const detail = await fetchHistoryDetail(settings.backendUrl, analysisId)
      setSelectedDetail(detail)
    } catch (error) {
      setSelectedDetail(null)
      setDetailError(
        error instanceof Error
          ? error.message
          : 'Failed to load saved record details.',
      )
    } finally {
      setLoadingDetail(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!recordToDelete) return
    const targetId = recordToDelete.analysis_id
    setDeleting(true)
    setActionError(null)
    setActionSuccess(null)
    try {
      await deleteHistoryRecordRequest(settings.backendUrl, targetId)
      if (selectedId === targetId) {
        setSelectedId(null)
        setSelectedDetail(null)
        setDetailError(null)
      }
      setRecordToDelete(null)
      setActionSuccess(
        `Deleted analysis record ${targetId.slice(0, 8)} from SQLite history.`,
      )
      // Refresh list from backend after deletion
      handleRefresh()
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Failed to delete analysis record.',
      )
    } finally {
      setDeleting(false)
    }
  }

  const filteredRecords = useMemo(() => {
    const trimmed = query.trim().toLowerCase()
    if (!trimmed) return records
    return records.filter(
      (record) =>
        record.before_filename.toLowerCase().includes(trimmed) ||
        record.after_filename.toLowerCase().includes(trimmed) ||
        record.analysis_id.toLowerCase().includes(trimmed) ||
        record.method.toLowerCase().includes(trimmed),
    )
  }, [query, records])

  const detailDimensions = selectedDetail
    ? formatDimensions(
        selectedDetail.processed_dimensions.width,
        selectedDetail.processed_dimensions.height,
      )
    : undefined

  return (
    <>
      <header className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">Analysis history</h1>
          <p className="page-subtitle">
            Review saved OpenCV pixel-difference comparisons stored in SQLite
            ({totalCount} total; PNG artifacts retained for the newest{' '}
            {retentionLimit} runs).
          </p>
        </div>

        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleRefresh}
            disabled={loadingList}
          >
            {loadingList ? (
              <SpinnerIcon width={14} height={14} />
            ) : (
              <ReplaceIcon width={14} height={14} />
            )}
            Refresh
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onNavigate('new-analysis')}
          >
            <LayersIcon width={14} height={14} />
            Compare two images
          </button>
        </div>
      </header>

      {actionSuccess ? (
        <StateBanner
          tone="success"
          title="Record deleted"
          message={actionSuccess}
        />
      ) : null}

      {actionError ? (
        <StateBanner
          tone="error"
          title="Deletion failed"
          message={actionError}
        />
      ) : null}

      {loadingList ? (
        <StateBanner
          tone="loading"
          title="Loading analysis history"
          message={`Fetching saved records from ${settings.backendUrl}/api/history...`}
        />
      ) : null}

      {!loadingList && listError ? (
        <StateBanner
          tone="error"
          title="Unable to load analysis history"
          message={listError}
          action={
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleRefresh}
            >
              Retry
            </button>
          }
        />
      ) : null}

      {!loadingList && !listError && records.length === 0 ? (
        <section className="empty-state" aria-label="Empty analysis history">
          <HistoryIcon width={24} height={24} color="var(--text-muted)" />
          <h2 className="empty-state-title">
            No analyses yet. Run your first comparison to see it here.
          </h2>
          <p className="empty-state-text">
            Completed comparisons from New Analysis are saved automatically to
            the backend SQLite database.
          </p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onNavigate('new-analysis')}
          >
            <LayersIcon width={14} height={14} />
            Compare two images
          </button>
        </section>
      ) : null}

      {!loadingList && !listError && records.length > 0 ? (
        <section className="panel" aria-label="Saved analyses table">
          <div className="filter-toolbar">
            <div className="search-input-wrap">
              <span className="search-input-icon">
                <SearchIcon width={15} height={15} />
              </span>
              <input
                type="search"
                className="text-input search-input"
                placeholder="Search filenames, ID, or method..."
                aria-label="Search saved analysis records"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>

            <span className="badge badge-neutral">
              Showing {filteredRecords.length} of {records.length}
            </span>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="empty-state">
              <p className="empty-state-title">No matching records</p>
              <p className="empty-state-text">
                No saved analyses matched &ldquo;{query}&rdquo;.
              </p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setQuery('')}
              >
                Clear search
              </button>
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="saved-history-caption"
              className="table-wrapper"
            >
              <table className="data-table">
                <caption id="saved-history-caption" className="sr-only">
                  Persisted satellite image change-detection analyses stored in
                  SQLite, ordered newest first
                </caption>
                <thead>
                  <tr>
                    <th>Image pair</th>
                    <th>Date</th>
                    <th className="th-num">Dimensions</th>
                    <th className="th-num">Changed pixels</th>
                    <th>Method &amp; status</th>
                    <th className="th-num">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map((record) => {
                    const isSelected = selectedId === record.analysis_id
                    return (
                      <tr key={record.analysis_id}>
                        <th>
                          {record.before_filename} → {record.after_filename}
                          <span className="cell-sub cell-mono">
                            {record.analysis_id.slice(0, 8)}
                            {record.artifacts_available
                              ? ' • PNGs saved'
                              : ' • Metrics only'}
                          </span>
                        </th>
                        <td data-label="Date">
                          {formatTimestamp(record.created_at)}
                        </td>
                        <td data-label="Dimensions" className="cell-mono">
                          {formatDimensions(
                            record.processed_dimensions.width,
                            record.processed_dimensions.height,
                          )}
                          {record.resized ? (
                            <span className="cell-sub">After resized</span>
                          ) : null}
                        </td>
                        <td data-label="Changed pixels" className="cell-mono">
                          {record.metrics.changed_percentage.toFixed(2)}%
                          <span className="cell-sub">
                            {record.metrics.changed_pixels.toLocaleString()} px
                            (T={record.metrics.threshold})
                          </span>
                        </td>
                        <td data-label="Method & status">
                          <span className="badge badge-neutral">
                            {record.method}
                          </span>
                          <span className="cell-sub">{record.status}</span>
                        </td>
                        <td data-label="Actions">
                          <div className="page-actions">
                            <button
                              type="button"
                              className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                              onClick={() => {
                                void handleOpenRecord(record.analysis_id)
                              }}
                            >
                              {isSelected ? 'Viewing' : 'View'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger-ghost btn-sm"
                              aria-label={`Delete analysis ${record.before_filename} to ${record.after_filename}`}
                              onClick={() => setRecordToDelete(record)}
                            >
                              <TrashIcon width={14} height={14} />
                              Delete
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
      ) : null}

      {loadingDetail ? (
        <StateBanner
          tone="loading"
          title="Loading saved record"
          message="Retrieving saved metrics and output image links..."
        />
      ) : null}

      {detailError ? (
        <StateBanner
          tone="error"
          title="Could not open record"
          message={detailError}
        />
      ) : null}

      {selectedDetail && !loadingDetail ? (
        <>
          <StateBanner
            tone="info"
            title={`${selectedDetail.before_filename} → ${selectedDetail.after_filename}`}
            message={`Saved ${formatTimestamp(selectedDetail.created_at)} • ID ${selectedDetail.analysis_id} • Method: ${selectedDetail.method}`}
            action={
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={downloadingReport}
                onClick={() => {
                  setDownloadingReport(true)
                  setActionError(null)
                  void downloadHistoryReport(
                    settings.backendUrl,
                    selectedDetail.analysis_id,
                  )
                    .catch((err) => {
                      setActionError(
                        err instanceof Error
                          ? err.message
                          : 'Failed to download PDF report.',
                      )
                    })
                    .finally(() => {
                      setDownloadingReport(false)
                    })
                }}
              >
                {downloadingReport ? (
                  <SpinnerIcon width={14} height={14} />
                ) : (
                  <DownloadIcon width={14} height={14} />
                )}
                Download PDF report
              </button>
            }
          />

          {selectedDetail.warnings.map((warningText, index) => (
            <StateBanner
              key={`${index}-${warningText}`}
              tone="warning"
              title="Resizing & alignment notice"
              message={warningText}
            />
          ))}

          <section aria-label="Saved analysis metrics">
            <div className="telemetry-strip">
              <div className="telemetry-cell">
                <div className="metric-card-top">
                  <span className="metric-label">Changed pixels</span>
                  <span className="badge badge-danger">Pixel diff</span>
                </div>
                <p className="metric-value metric-value--change">
                  {selectedDetail.metrics.changed_percentage.toFixed(2)}%
                </p>
                <p className="metric-detail">
                  {selectedDetail.metrics.changed_pixels.toLocaleString()} of{' '}
                  {selectedDetail.metrics.total_pixels.toLocaleString()} px (not
                  verified geographical change)
                </p>
              </div>

              <div className="telemetry-cell">
                <div className="metric-card-top">
                  <span className="metric-label">Threshold</span>
                  <span className="badge badge-neutral">Cutoff</span>
                </div>
                <p className="metric-value">
                  {selectedDetail.metrics.threshold} / 255
                </p>
                <p className="metric-detail">
                  Saved grayscale threshold
                </p>
              </div>

              <div className="telemetry-cell">
                <div className="metric-card-top">
                  <span className="metric-label">Mean / max diff</span>
                  <span className="badge badge-neutral">Intensity</span>
                </div>
                <p className="metric-value">
                  {selectedDetail.metrics.mean_difference.toFixed(2)} /{' '}
                  {selectedDetail.metrics.max_difference}
                </p>
                <p className="metric-detail">
                  Average and peak grayscale diff
                </p>
              </div>

              <div className="telemetry-cell">
                <div className="metric-card-top">
                  <span className="metric-label">Processed frame</span>
                  <span className="badge badge-neutral">
                    {selectedDetail.resized ? 'Resized' : 'Matched'}
                  </span>
                </div>
                <p className="metric-value metric-value--compact">
                  {selectedDetail.processed_dimensions.width} ×{' '}
                  {selectedDetail.processed_dimensions.height} px
                </p>
                <p className="metric-detail">
                  {selectedDetail.status} ({selectedDetail.method})
                </p>
              </div>
            </div>
          </section>

          {selectedDetail.artifacts_available && selectedDetail.image_urls ? (
            <>
              <ImageComparison
                key={`${selectedDetail.analysis_id}-${settings.defaultComparisonMode}`}
                beforeUrl={resolveBackendAssetUrl(
                  settings.backendUrl,
                  selectedDetail.image_urls.before_image,
                )}
                afterUrl={resolveBackendAssetUrl(
                  settings.backendUrl,
                  selectedDetail.image_urls.after_image,
                )}
                beforeLabel={`Before • ${selectedDetail.before_filename}`}
                afterLabel={`After • ${selectedDetail.after_filename}`}
                beforeDimensions={detailDimensions}
                afterDimensions={detailDimensions}
                defaultMode={settings.defaultComparisonMode}
                isDemoSample={false}
              />

              <ResultsGrid
                visuals={{
                  beforeUrl: resolveBackendAssetUrl(
                    settings.backendUrl,
                    selectedDetail.image_urls.before_image,
                  ),
                  afterUrl: resolveBackendAssetUrl(
                    settings.backendUrl,
                    selectedDetail.image_urls.after_image,
                  ),
                  beforeLabel: selectedDetail.before_filename,
                  afterLabel: selectedDetail.after_filename,
                  beforeDimensions: detailDimensions,
                  afterDimensions: detailDimensions,
                  differenceMapUrl: resolveBackendAssetUrl(
                    settings.backendUrl,
                    selectedDetail.image_urls.difference_map,
                  ),
                  binaryMaskUrl: resolveBackendAssetUrl(
                    settings.backendUrl,
                    selectedDetail.image_urls.binary_mask,
                  ),
                  redOverlayUrl: resolveBackendAssetUrl(
                    settings.backendUrl,
                    selectedDetail.image_urls.red_overlay,
                  ),
                  analysisMethodLabel: 'Saved',
                  isDemoSample: false,
                }}
              />
            </>
          ) : (
            <StateBanner
              tone="info"
              title="Image artifacts pruned by retention policy"
              message="Saved metrics remain in SQLite above, while the PNG files for this older run were removed to keep disk usage bounded."
            />
          )}
        </>
      ) : null}

      <ConfirmDialog
        open={Boolean(recordToDelete)}
        title="Delete analysis record?"
        message={
          recordToDelete
            ? `This will permanently remove "${recordToDelete.before_filename} → ${recordToDelete.after_filename}" (${recordToDelete.analysis_id.slice(0, 8)}) from SQLite and delete any retained PNG artifacts.`
            : ''
        }
        confirmLabel="Delete record"
        busy={deleting}
        onConfirm={() => {
          void handleConfirmDelete()
        }}
        onCancel={() => {
          if (!deleting) setRecordToDelete(null)
        }}
      />
    </>
  )
}
