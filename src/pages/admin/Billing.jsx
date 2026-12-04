import { useEffect, useMemo, useState } from 'react'
import { getBilling } from '../../api'

const MONTH_ABBREVIATIONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function periodValue(period) {
  const parts = (period || '').trim().split(' ')
  const monthIndex = MONTH_ABBREVIATIONS.indexOf(parts[0].slice(0, 3))
  const year = Number(parts[1])
  if (monthIndex < 0 || !year) return 0
  return year * 12 + monthIndex
}

export default function Billing() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [periodFilter, setPeriodFilter] = useState('all')

  useEffect(() => {
    let active = true
    getBilling()
      .then((data) => {
        if (active) setRows(data)
      })
      .catch((err) => {
        if (active) setError(err.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const periods = useMemo(
    () => [...new Set(rows.map((row) => row.period))].sort(
      (left, right) => periodValue(right) - periodValue(left),
    ),
    [rows],
  )
  const visibleRows = useMemo(() => {
    const query = search.trim().toLowerCase()
    return [...rows]
      .filter((row) => periodFilter === 'all' || row.period === periodFilter)
      .filter((row) => {
        if (!query) return true
        return [row.employee, row.project, row.period]
          .some((value) => String(value || '').toLowerCase().includes(query))
      })
      .sort((left, right) => {
        const periodDelta = periodValue(right.period) - periodValue(left.period)
        if (periodDelta) return periodDelta
        const employeeDelta = String(left.employee || '').localeCompare(String(right.employee || ''))
        if (employeeDelta) return employeeDelta
        return String(left.project || '').localeCompare(String(right.project || ''))
      })
  }, [rows, search, periodFilter])

  const summary = useMemo(() => ({
    totalUnits: rows.reduce((total, row) => total + Number(row.units || 0), 0),
    contributors: new Set(rows.map((row) => row.employee)).size,
    projects: new Set(rows.map((row) => row.project)).size,
    periods: new Set(rows.map((row) => row.period)).size,
  }), [rows])

  return (
    <div className="page billing-page">
      <div className="page-heading">
        <div>
          <h1>Billing</h1>
          <p>Review work units logged by clients and administrators across your projects.</p>
        </div>
      </div>

      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} aria-label="Dismiss error">×</button>
        </div>
      )}

      <div className="billing-metrics">
        <article className="billing-metric billing-metric--units">
          <span>Total work units</span>
          <strong>{loading ? '—' : summary.totalUnits.toLocaleString()}</strong>
          <small>Across all billing entries</small>
        </article>
        <article className="billing-metric billing-metric--people">
          <span>Contributors</span>
          <strong>{loading ? '—' : summary.contributors}</strong>
          <small>People with logged work</small>
        </article>
        <article className="billing-metric billing-metric--projects">
          <span>Projects</span>
          <strong>{loading ? '—' : summary.projects}</strong>
          <small>With billing activity</small>
        </article>
        <article className="billing-metric billing-metric--periods">
          <span>Billing periods</span>
          <strong>{loading ? '—' : summary.periods}</strong>
          <small>Months represented</small>
        </article>
      </div>

      <section className="panel billing-ledger-panel">
        <div className="panel-heading billing-ledger-heading">
          <div>
            <h2>Billing activity</h2>
            <span className="panel-hint">
              {loading ? 'Loading entries…' : `${visibleRows.length} of ${rows.length} entries`}
            </span>
          </div>
        </div>

        <div className="billing-controls">
          <label className="billing-search">
            <span>Search billing</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Find a person or project"
            />
          </label>
          <label className="billing-period-filter">
            <span>Billing period</span>
            <select
              value={periodFilter}
              onChange={(event) => setPeriodFilter(event.target.value)}
              disabled={loading || periods.length === 0}
            >
              <option value="all">All periods</option>
              {periods.map((period) => (
                <option key={period} value={period}>{period}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="billing-ledger-scroll">
          <table className="legacy-table billing-ledger">
            <thead>
              <tr>
                <th scope="col">Team member</th>
                <th scope="col">Project</th>
                <th scope="col">Billing period</th>
                <th scope="col" className="billing-units-column">Units</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td className="billing-empty" colSpan={4}>Loading billing activity…</td>
                </tr>
              ) : visibleRows.length === 0 ? (
                <tr>
                  <td className="billing-empty" colSpan={4}>
                    {rows.length === 0
                      ? 'No billing entries have been recorded yet.'
                      : 'No entries match your search and period filters.'}
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <strong className="billing-member-name">{row.employee || '—'}</strong>
                    </td>
                    <td>{row.project || '—'}</td>
                    <td><span className="billing-period-badge">{row.period || '—'}</span></td>
                    <td className="billing-units-cell">
                      <strong>{Number(row.units || 0).toLocaleString()}</strong>
                      <span>units</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
