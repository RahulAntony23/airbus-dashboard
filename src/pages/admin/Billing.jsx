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

function buildEmployeeGroups(rows) {
  const groups = []
  const groupIndex = new Map()

  for (const row of rows) {
    let group = groupIndex.get(row.employee)
    if (!group) {
      group = { employee: row.employee, entries: [], latestPeriod: row.period }
      groupIndex.set(group.employee, group)
      groups.push(group)
    }
    group.entries.push(row)
    if (periodValue(row.period) > periodValue(group.latestPeriod)) {
      group.latestPeriod = row.period
    }
  }

  const employeeGroups = groups.map((group) => {
    const projectMap = new Map()
    let employeeTotal = 0

    for (const entry of group.entries) {
      employeeTotal += Number(entry.units || 0)
      const project =
        projectMap.get(entry.project) || { name: entry.project, entries: [], total: 0 }
      project.entries.push(entry)
      project.total += Number(entry.units || 0)
      projectMap.set(entry.project, project)
    }

    return {
      ...group,
      employeeTotal,
      projects: [...projectMap.values()].sort(
        (left, right) => periodValue(right.entries[0]?.period || '') - periodValue(left.entries[0]?.period || ''),
      ),
    }
  })

  return employeeGroups.sort(
    (left, right) => periodValue(right.latestPeriod) - periodValue(left.latestPeriod),
  )
}

export default function Billing() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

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

  const groups = useMemo(() => buildEmployeeGroups(rows), [rows])

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <h1>Billing</h1>
          <p>Work units logged by clients and administrators across all projects.</p>
        </div>
      </div>

      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} aria-label="Dismiss error">×</button>
        </div>
      )}

      {loading ? (
        <div className="loading-state">Loading billing…</div>
      ) : (
        <div className="billing-summary">
          {groups.map((group) => (
            <section className="panel billing-employee-card" key={group.employee}>
              <div className="panel-heading">
                <div>
                  <h2>{group.employee}</h2>
                  <span className="panel-hint">Total logged units</span>
                </div>
                <span className="client-task-total">{group.employeeTotal}</span>
              </div>
              <div className="panel-body billing-employee-body">
                {group.projects.map((project) => {
                  const projectEntries = [...project.entries].sort(
                    (left, right) => periodValue(right.period) - periodValue(left.period),
                  )
                  return (
                    <div className="billing-project-block" key={project.name}>
                      <div className="billing-project-head">
                        <strong>{project.name}</strong>
                        <span>{project.total} units</span>
                      </div>
                      <ul className="billing-month-list">
                        {projectEntries.map((entry) => (
                          <li key={entry.id}>
                            <span>{entry.period}</span>
                            <strong>{entry.units} units</strong>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {!loading && groups.length === 0 && (
        <div className="loading-state">No billing rows yet.</div>
      )}
    </div>
  )
}
