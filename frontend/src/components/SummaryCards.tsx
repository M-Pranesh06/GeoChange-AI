import type { DemoSummaryMetric } from '../types/analysis'

interface SummaryCardsProps {
  metrics: DemoSummaryMetric[]
}

export function SummaryCards({ metrics }: SummaryCardsProps) {
  return (
    <section aria-label="Demonstration summary metrics">
      <div className="summary-grid">
        {metrics.map((metric) => (
          <article key={metric.id} className="metric-card">
            <div className="metric-card-top">
              <span className="metric-label">{metric.label}</span>
              <span className="badge badge-demo">{metric.tag}</span>
            </div>
            <p className="metric-value">{metric.value}</p>
            <p className="metric-detail">{metric.detail}</p>
          </article>
        ))}
      </div>
    </section>
  )
}

