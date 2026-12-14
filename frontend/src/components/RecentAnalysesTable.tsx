import type { DemoAnalysisRecord } from '../types/analysis'

interface RecentAnalysesTableProps {
  records: DemoAnalysisRecord[]
  caption: string
  onInspectSample?: (record: DemoAnalysisRecord) => void
  selectedRecordId?: string | null
}

export function RecentAnalysesTable({
  records,
  caption,
  onInspectSample,
  selectedRecordId,
}: RecentAnalysesTableProps) {
  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby="recent-analyses-caption"
      className="table-wrapper"
    >
      <table className="data-table">
        <caption id="recent-analyses-caption" className="sr-only">
          {caption}
        </caption>
        <thead>
          <tr>
            <th>Region / Scene</th>
            <th>Dates</th>
            <th>Size</th>
            <th>Sample Change</th>
            <th>Dataset</th>
            {onInspectSample ? <th>Preview</th> : null}
          </tr>
        </thead>
        <tbody>
          {records.map((record) => {
            const isSelected = selectedRecordId === record.id
            return (
              <tr key={record.id}>
                <th>
                  {record.region}
                  <span className="cell-sub">{record.sensor}</span>
                </th>
                <td data-label="Dates" className="cell-mono">
                  {record.beforeDate} → {record.afterDate}
                </td>
                <td data-label="Size" className="cell-mono">
                  {record.dimensions}
                </td>
                <td data-label="Sample Change" className="cell-mono">
                  {record.changedAreaPct.toFixed(1)}%
                </td>
                <td data-label="Dataset">
                  <span className="badge badge-demo">{record.status}</span>
                </td>
                {onInspectSample ? (
                  <td data-label="Preview">
                    <button
                      type="button"
                      className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => onInspectSample(record)}
                    >
                      {isSelected ? 'Viewing' : 'Inspect Sample'}
                    </button>
                  </td>
                ) : null}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

