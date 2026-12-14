import { useMemo, useState } from 'react'
import { SearchIcon } from '../components/Icons'
import { ImageComparison } from '../components/ImageComparison'
import { RecentAnalysesTable } from '../components/RecentAnalysesTable'
import { ResultsGrid } from '../components/ResultsGrid'
import { StateBanner } from '../components/StateBanner'
import {
  DEMO_ANALYSIS_RECORDS,
  buildDemoSampleVisuals,
} from '../data/demoData'
import type { AppSettings, DemoAnalysisRecord } from '../types/analysis'

interface HistoryPageProps {
  settings: AppSettings
  initialSelectedRecord: DemoAnalysisRecord | null
}

export function HistoryPage({
  settings,
  initialSelectedRecord,
}: HistoryPageProps) {
  const [query, setQuery] = useState('')
  const [sensorFilter, setSensorFilter] = useState('all')
  const [selectedRecord, setSelectedRecord] =
    useState<DemoAnalysisRecord | null>(
      initialSelectedRecord ?? DEMO_ANALYSIS_RECORDS[0],
    )

  const demoVisuals = useMemo(() => buildDemoSampleVisuals(), [])

  const filteredRecords = useMemo(() => {
    const trimmed = query.trim().toLowerCase()
    return DEMO_ANALYSIS_RECORDS.filter((record) => {
      const matchesSensor =
        sensorFilter === 'all' ||
        record.sensor.toLowerCase().includes(sensorFilter)
      const matchesQuery =
        trimmed.length === 0 ||
        record.region.toLowerCase().includes(trimmed) ||
        record.coordinates.toLowerCase().includes(trimmed) ||
        record.sensor.toLowerCase().includes(trimmed) ||
        record.id.toLowerCase().includes(trimmed)
      return matchesSensor && matchesQuery
    })
  }, [query, sensorFilter])

  const clearFilters = () => {
    setQuery('')
    setSensorFilter('all')
  }

  return (
    <>
      <header className="page-header">
        <div className="page-title-group">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <h1 className="page-title">Analysis History</h1>
            <span className="badge badge-demo">Demonstration Records</span>
          </div>
          <p className="page-subtitle">
            Browse sample demonstration entries and inspect how completed
            change-detection layers appear once backend storage is connected.
          </p>
        </div>
      </header>

      <StateBanner
        tone="info"
        title="Sample History Dataset"
        message="No real user analyses are stored yet because the backend is not connected. The records and synthetic sample tiles below are for demonstration only."
      />

      <section className="panel" aria-label="Filter demonstration history">
        <div className="filter-toolbar">
          <div className="search-input-wrap">
            <span className="search-input-icon">
              <SearchIcon width={16} height={16} />
            </span>
            <input
              type="search"
              className="text-input search-input"
              placeholder="Search region, coordinates, or ID..."
              aria-label="Search sample analysis records"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <label htmlFor="sensor-filter" className="field-label">
              Sensor
            </label>
            <select
              id="sensor-filter"
              className="select-input"
              style={{ inlineSize: 'auto', minInlineSize: '165px' }}
              value={sensorFilter}
              onChange={(event) => setSensorFilter(event.target.value)}
            >
              <option value="all">All Sample Sensors</option>
              <option value="sentinel-2">Sentinel-2 (Sample)</option>
              <option value="landsat-9">Landsat-9 (Sample)</option>
              <option value="planetscope">PlanetScope (Sample)</option>
            </select>
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-title">No Matching Sample Records</p>
            <p className="empty-state-text">
              No demonstration entries matched your current search or sensor
              filter.
            </p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={clearFilters}
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <RecentAnalysesTable
            records={filteredRecords}
            caption="Demonstration satellite change detection history"
            onInspectSample={(record) => setSelectedRecord(record)}
            selectedRecordId={selectedRecord?.id ?? null}
          />
        )}
      </section>

      {selectedRecord ? (
        <>
          <StateBanner
            tone="warning"
            title={`Inspecting Sample Record: ${selectedRecord.region} (${selectedRecord.id})`}
            message={`${selectedRecord.summary} Sample changed area: ${selectedRecord.changedAreaPct.toFixed(1)}% (Demonstration graphic — not real model output).`}
          />

          <ImageComparison
            key={`${selectedRecord.id}-${settings.defaultComparisonMode}`}
            beforeUrl={demoVisuals.beforeUrl}
            afterUrl={demoVisuals.afterUrl}
            beforeLabel={`Demo Before (${selectedRecord.beforeDate})`}
            afterLabel={`Demo After (${selectedRecord.afterDate})`}
            beforeDimensions={selectedRecord.dimensions}
            afterDimensions={selectedRecord.dimensions}
            defaultMode={settings.defaultComparisonMode}
            isDemoSample={true}
          />

          <ResultsGrid
            visuals={{
              beforeUrl: demoVisuals.beforeUrl,
              afterUrl: demoVisuals.afterUrl,
              beforeLabel: `Demo Before (${selectedRecord.beforeDate})`,
              afterLabel: `Demo After (${selectedRecord.afterDate})`,
              differenceMapUrl: demoVisuals.differenceMapUrl,
              binaryMaskUrl: demoVisuals.binaryMaskUrl,
              redOverlayUrl: demoVisuals.redOverlayUrl,
              isDemoSample: true,
            }}
          />
        </>
      ) : null}
    </>
  )
}

