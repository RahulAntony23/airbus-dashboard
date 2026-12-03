import { useEffect, useMemo, useState } from 'react'
import { createBilling, getBilling, getBillingProjects } from '../../api'

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

function currentMonthValue() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

function formatPeriod(monthValue) {
  const [year, month] = monthValue.split('-')
  const monthName = MONTH_NAMES[Number(month) - 1]
  return monthName && year ? `${monthName} ${year}` : monthValue
}

function periodRank(period) {
  const match = /^([A-Za-z]{3,9})\s+(\d{4})$/.exec((period || '').trim())
  if (!match) return 0
  const month = MONTH_NAMES.findIndex(
    (name) => name.toLowerCase() === match[1].slice(0, 3).toLowerCase(),
  )
  if (month < 0) return 0
  return Number(match[2]) * 12 + month
}

function sortRows(rows) {
  return [...rows].sort((left, right) => {
    const periodDelta = periodRank(right.period) - periodRank(left.period)
    if (periodDelta) return periodDelta
    return right.id - left.id
  })
}

export default function ClientBilling({ user }) {
  const [rows, setRows] = useState([])
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    project: '',
    month: currentMonthValue(),
    units: '',
  })

  useEffect(() => {
    let active = true
    Promise.all([getBilling(), getBillingProjects()])
      .then(([billingRows, projectRows]) => {
        if (!active) return
        setRows(billingRows)
        setProjects(projectRows)
        setForm((current) => ({
          ...current,
          project: current.project || projectRows[0]?.name || '',
        }))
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

  const totalUnits = useMemo(
    () => rows.reduce((sum, row) => sum + Number(row.units || 0), 0),
    [rows],
  )
  const monthCount = useMemo(
    () => new Set(rows.map((row) => row.period)).size,
    [rows],
  )

  function update(field, value) {
    setNotice('')
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!form.project) {
      setError('Select a project.')
      return
    }
    const units = Number(form.units)
    if (!Number.isFinite(units) || units < 0) {
      setError('Enter a valid number of units.')
      return
    }
    if (!form.month) {
      setError('Choose the month you worked in.')
      return
    }

    setSaving(true)
    setError('')
    setNotice('')
    try {
      const created = await createBilling({
        project: form.project,
        units,
        period: formatPeriod(form.month),
      })
      setRows((current) => sortRows([created, ...current]))
      setNotice(`${created.units} units added for ${created.project} · ${created.period}.`)
      setForm((current) => ({ ...current, units: '' }))
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page client-billing">
      <div className="page-heading">
        <div>
          <h1>Billing</h1>
          <p>Log the units you worked on each month. Your entries appear in the admin billing view.</p>
        </div>
      </div>

      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} aria-label="Dismiss error">×</button>
        </div>
      )}

      <div className="kpi-grid kpi-grid--three client-billing-kpis">
        <div className="kpi-box">
          <span>Total units</span>
          <strong>{totalUnits}</strong>
          <small>Across your logged work</small>
        </div>
        <div className="kpi-box kpi-box--orange">
          <span>Entries</span>
          <strong>{rows.length}</strong>
          <small>Work-unit records</small>
        </div>
        <div className="kpi-box kpi-box--purple">
          <span>Months logged</span>
          <strong>{monthCount}</strong>
          <small>Billing periods</small>
        </div>
      </div>

      <div className="client-billing-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Add work units</h2>
              <span className="panel-hint">Add another entry at any time</span>
            </div>
          </div>
          <div className="panel-body">
            <form className="client-billing-form" onSubmit={handleSubmit}>
              <label className="field">
                <span>Project</span>
                <select
                  value={form.project}
                  onChange={(event) => update('project', event.target.value)}
                  disabled={loading || projects.length === 0}
                >
                  {projects.length === 0 && <option value="">No projects available</option>}
                  {projects.map((project) => (
                    <option key={project.id} value={project.name}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="field-row">
                <label className="field">
                  <span>Month</span>
                  <input
                    type="month"
                    value={form.month}
                    onChange={(event) => update('month', event.target.value)}
                  />
                </label>

                <label className="field">
                  <span>Units worked</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.units}
                    onChange={(event) => update('units', event.target.value)}
                    placeholder="e.g. 12"
                  />
                </label>
              </div>

              <button
                type="submit"
                className="button button--primary"
                disabled={saving || loading || projects.length === 0}
              >
                {saving ? 'Adding…' : 'Add units'}
              </button>

              {notice && <p className="success-message">{notice}</p>}
            </form>
          </div>
        </section>

        <section className="panel home-table-panel">
          <div className="panel-heading">
            <div>
              <h2>My billing history</h2>
              <span className="panel-hint">Only your entries are shown here</span>
            </div>
          </div>
          <div className="panel-body">
            <table className="legacy-table compact task-table client-billing-table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Project</th>
                  <th>Units</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td className="empty-table-cell" colSpan={3}>Loading billing…</td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td className="empty-table-cell" colSpan={3}>No work units logged yet.</td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.id}>
                      <td>{row.period}</td>
                      <td><strong>{row.project}</strong></td>
                      <td>{row.units}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <p className="client-billing-note">
        Signed in as <strong>{user?.displayName || user?.username}</strong>. New entries are
        available to the administrator as soon as they are saved.
      </p>
    </div>
  )
}
