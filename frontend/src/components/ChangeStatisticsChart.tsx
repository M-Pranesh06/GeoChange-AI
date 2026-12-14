import type { DemoAnalysisRecord } from '../types/analysis'

interface ChangeStatisticsChartProps {
  records: DemoAnalysisRecord[]
}

export function ChangeStatisticsChart({ records }: ChangeStatisticsChartProps) {
  const maxChanged = Math.max(...records.map((r) => r.changedAreaPct), 30)

  return (
    <section className="panel" aria-labelledby="demo-chart-heading">
      <div className="panel-header">
        <div>
          <h2 id="demo-chart-heading" className="panel-title">
            Sample Change Statistics by Land-Cover Type
          </h2>
          <p className="panel-description">
            Illustrative breakdown from sample scenes. Actual user statistics
            will appear after backend analysis.
          </p>
        </div>
        <span className="badge badge-demo">Demonstration Data</span>
      </div>

      <div className="chart-container">
        <div
          className="chart-bars"
          role="img"
          aria-label="Demonstration horizontal stacked bar chart showing sample changed area percentages across five regions"
        >
          {records.map((record) => {
            const total = record.changedAreaPct
            const trackPct = Math.min(100, (total / maxChanged) * 100)
            const { urban, vegetation, water, bareSoil } =
              record.categoryBreakdown
            const sum = urban + vegetation + water + bareSoil || 1

            const urbanWidth = (urban / sum) * trackPct
            const vegWidth = (vegetation / sum) * trackPct
            const waterWidth = (water / sum) * trackPct
            const bareWidth = (bareSoil / sum) * trackPct

            return (
              <div key={record.id} className="chart-row">
                <div className="chart-row-meta">
                  <span className="chart-row-name" title={record.region}>
                    {record.region}
                  </span>
                  <span className="chart-row-val">
                    {total.toFixed(1)}% (sample)
                  </span>
                </div>

                <div
                  className="stacked-bar-track"
                  title={`${record.region}: Urban ${urban}%, Vegetation ${vegetation}%, Water ${water}%, Bare Soil ${bareSoil}% (Demonstration sample)`}
                >
                  <div
                    className="bar-seg-urban"
                    style={{ inlineSize: `${urbanWidth}%` }}
                  />
                  <div
                    className="bar-seg-vegetation"
                    style={{ inlineSize: `${vegWidth}%` }}
                  />
                  <div
                    className="bar-seg-water"
                    style={{ inlineSize: `${waterWidth}%` }}
                  />
                  <div
                    className="bar-seg-bare"
                    style={{ inlineSize: `${bareWidth}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>

        <div className="chart-legend" aria-label="Land cover categories">
          <span className="legend-item">
            <span className="legend-swatch bar-seg-urban" />
            Built-up / Urban
          </span>
          <span className="legend-item">
            <span className="legend-swatch bar-seg-vegetation" />
            Vegetation Shift
          </span>
          <span className="legend-item">
            <span className="legend-swatch bar-seg-water" />
            Water Boundary
          </span>
          <span className="legend-item">
            <span className="legend-swatch bar-seg-bare" />
            Cleared / Bare Soil
          </span>
        </div>
      </div>
    </section>
  )
}

