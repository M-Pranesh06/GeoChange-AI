import { ChangeStatisticsChart } from '../components/ChangeStatisticsChart'
import { LayersIcon } from '../components/Icons'
import { RecentAnalysesTable } from '../components/RecentAnalysesTable'
import { StateBanner } from '../components/StateBanner'
import { SummaryCards } from '../components/SummaryCards'
import {
  DEMO_ANALYSIS_RECORDS,
  DEMO_SUMMARY_METRICS,
} from '../data/demoData'
import type { DemoAnalysisRecord, NavSection } from '../types/analysis'

interface OverviewPageProps {
  onNavigate: (section: NavSection) => void
  onInspectSampleRecord: (record: DemoAnalysisRecord) => void
}

export function OverviewPage({
  onNavigate,
  onInspectSampleRecord,
}: OverviewPageProps) {
  return (
    <>
      <header className="page-header">
        <div className="page-title-group">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <h1 className="page-title">Geospatial Change Overview</h1>
            <span className="badge badge-demo">Demonstration Mode</span>
          </div>
          <p className="page-subtitle">
            Monitor satellite image pairs, inspect surface changes between two
            dates, and prepare inputs for AI change detection.
          </p>
        </div>

        <div className="page-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate('new-analysis')}
          >
            <LayersIcon width={16} height={16} />
            New Analysis
          </button>
        </div>
      </header>

      <StateBanner
        tone="info"
        title="Overview Displays Demonstration Data Only"
        message="The summary cards, statistics chart, and sample table below display illustrative demonstration data and are never user results. Go to New Analysis to upload your own Before and After images and run OpenCV pixel-difference detection via the FastAPI backend (U-Net deep-learning inference will be added in a later phase)."
      />

      <SummaryCards metrics={DEMO_SUMMARY_METRICS} />

      <div className="overview-split">
        <ChangeStatisticsChart records={DEMO_ANALYSIS_RECORDS} />

        <section className="panel" aria-labelledby="overview-recent-heading">
          <div className="panel-header">
            <div>
              <h2 id="overview-recent-heading" className="panel-title">
                Recent Sample Analyses
              </h2>
              <p className="panel-description">
                Example satellite pairs showing the output structure for
                completed runs.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onNavigate('history')}
            >
              View All Samples
            </button>
          </div>

          <RecentAnalysesTable
            records={DEMO_ANALYSIS_RECORDS.slice(0, 4)}
            caption="Recent demonstration satellite change detection runs"
            onInspectSample={(record) => {
              onInspectSampleRecord(record)
              onNavigate('history')
            }}
          />
        </section>
      </div>
    </>
  )
}

