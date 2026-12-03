import { useEffect, useMemo, useRef, useState } from 'react'

const STATUS_LABELS = {
  todo: 'To Do',
  in_progress: 'In Progress',
  pending_delivery: 'Pending Delivery',
  completed: 'Completed',
}

const STATUS_ORDER = ['todo', 'in_progress', 'pending_delivery', 'completed']
const FLAG_STATUSES = new Set(['pending_delivery', 'completed'])

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'todo', label: 'To Do' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'pending_delivery', label: 'Pending Delivery' },
  { id: 'completed', label: 'Completed' },
]

function taskForm(task) {
  return {
    title: task.title || '',
    status: task.status || 'todo',
    activeBlockers: task.activeBlockers || '',
    startDate: task.startDate || '',
    endDate: task.endDate || '',
    OTD: Boolean(task.OTD),
    OQD: Boolean(task.OQD),
  }
}

function StatusBadge({ value }) {
  const status = STATUS_LABELS[value] ? value : 'todo'
  return (
    <span className={`table-status-badge table-status-badge--${status}`}>
      {STATUS_LABELS[value] || value || '—'}
    </span>
  )
}

export default function ClientHome({
  tasks,
  loading,
  error,
  onDismissError,
  onUpdateTask,
}) {
  const [filter, setFilter] = useState('all')
  const [selectedId, setSelectedId] = useState(null)
  const [form, setForm] = useState(null)
  const [localError, setLocalError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const lastSelectedId = useRef(null)

  const sortedTasks = useMemo(
    () =>
      [...tasks].sort((left, right) => {
        const statusDelta =
          STATUS_ORDER.indexOf(left.status) - STATUS_ORDER.indexOf(right.status)
        if (statusDelta) return statusDelta
        return (left.endDate || '9999-99-99').localeCompare(right.endDate || '9999-99-99')
      }),
    [tasks],
  )

  const visibleTasks = useMemo(
    () =>
      filter === 'all'
        ? sortedTasks
        : sortedTasks.filter((task) => task.status === filter),
    [filter, sortedTasks],
  )

  const selectedTask = sortedTasks.find((task) => task.id === selectedId) || null

  useEffect(() => {
    if (!sortedTasks.length) {
      setSelectedId(null)
      return
    }
    setSelectedId((current) =>
      sortedTasks.some((task) => task.id === current) ? current : sortedTasks[0].id,
    )
  }, [sortedTasks])

  useEffect(() => {
    if (!selectedTask) {
      lastSelectedId.current = null
      setForm(null)
      return
    }
    if (lastSelectedId.current === selectedTask.id) return
    lastSelectedId.current = selectedTask.id
    setForm(taskForm(selectedTask))
    setLocalError('')
    setSaved(false)
  }, [selectedTask])

  function update(field, value) {
    setSaved(false)
    setForm((current) => ({ ...current, [field]: value }))
  }

  function updateStatus(status) {
    setSaved(false)
    setForm((current) => ({
      ...current,
      status,
      ...(FLAG_STATUSES.has(status) ? {} : { OTD: false, OQD: false }),
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!selectedTask || !form) return
    if (!form.title.trim()) {
      setLocalError('Please enter a task title.')
      return
    }

    const canSetFlags = FLAG_STATUSES.has(form.status)
    setSaving(true)
    setLocalError('')
    setSaved(false)
    try {
      await onUpdateTask(selectedTask.id, {
        title: form.title.trim(),
        status: form.status,
        activeBlockers: form.activeBlockers.trim(),
        startDate: form.startDate,
        endDate: form.endDate,
        OTD: canSetFlags && Boolean(form.OTD),
        OQD: canSetFlags && Boolean(form.OQD),
      })
      setSaved(true)
    } catch (err) {
      setLocalError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const counts = useMemo(() => {
    const next = { all: tasks.length }
    for (const status of STATUS_ORDER) {
      next[status] = tasks.filter((task) => task.status === status).length
    }
    return next
  }, [tasks])

  const canSetFlags = form ? FLAG_STATUSES.has(form.status) : false

  return (
    <div className="page client-home">
      <div className="page-heading">
        <div>
          <h1>My Tasks</h1>
          <p>Open a task from the taskboard and update its details when work moves forward.</p>
        </div>
      </div>

      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" onClick={onDismissError} aria-label="Dismiss error">×</button>
        </div>
      )}

      <div className="client-home-grid">
        <aside className="panel client-task-sidebar" aria-label="My taskboard">
          <div className="panel-heading">
            <div>
              <h2>Taskboard</h2>
              <span className="panel-hint">Tasks assigned to you</span>
            </div>
            <span className="client-task-total">{counts.all}</span>
          </div>

          <div className="client-filter-row">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`client-filter ${filter === item.id ? 'is-active' : ''}`}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
                <span>{counts[item.id] ?? 0}</span>
              </button>
            ))}
          </div>

          <div className="client-task-list">
            {loading ? (
              <p className="empty-snapshot">Loading assigned tasks…</p>
            ) : visibleTasks.length === 0 ? (
              <p className="empty-snapshot">No tasks in this view.</p>
            ) : (
              visibleTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  className={`client-task-card ${task.id === selectedId ? 'is-selected' : ''}`}
                  onClick={() => setSelectedId(task.id)}
                >
                  <span className="client-task-card-top">
                    <span className={`status-dot status-dot--${task.status}`} aria-hidden="true" />
                    <strong>{task.title}</strong>
                  </span>
                  <span className="client-task-card-meta">
                    <span>{task.projectName || 'No project'}</span>
                    <StatusBadge value={task.status} />
                  </span>
                  <span className="client-task-card-foot">
                    <span>{task.taskNumber ? `Task ${task.taskNumber}` : 'No task number'}</span>
                    <span>{task.endDate || 'No due date'}</span>
                  </span>
                </button>
              ))
            )}
          </div>
        </aside>

        <section className="panel client-task-detail" aria-live="polite">
          {!selectedTask || !form ? (
            <div className="client-detail-empty">
              <div className="client-detail-empty-icon" aria-hidden="true">✓</div>
              <h2>Select a task</h2>
              <p>Choose a task from the taskboard to open its details.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="client-task-form">
              <div className="client-detail-heading">
                <div>
                  <p className="modal-eyebrow">Task details</p>
                  <h2>{selectedTask.title}</h2>
                  <div className="client-detail-meta">
                    <StatusBadge value={selectedTask.status} />
                    <span>{selectedTask.projectName || 'No project'}</span>
                    <span>{selectedTask.taskNumber ? `Task ${selectedTask.taskNumber}` : 'No task number'}</span>
                  </div>
                </div>
                <span className="client-detail-assignee">
                  Assigned to
                  <strong>{selectedTask.assignee || 'You'}</strong>
                </span>
              </div>

              <label className="field">
                <span>Title</span>
                <input
                  value={form.title}
                  onChange={(event) => update('title', event.target.value)}
                  maxLength={160}
                />
              </label>

              <div className="field-row">
                <label className="field">
                  <span>Status</span>
                  <select value={form.status} onChange={(event) => updateStatus(event.target.value)}>
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="pending_delivery">Pending Delivery</option>
                    <option value="completed">Completed</option>
                  </select>
                </label>

                <label className="field">
                  <span>End date</span>
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={(event) => update('endDate', event.target.value)}
                  />
                </label>
              </div>

              <label className="field">
                <span>Active Blockers</span>
                <textarea
                  rows={3}
                  value={form.activeBlockers}
                  onChange={(event) => update('activeBlockers', event.target.value)}
                  maxLength={500}
                  placeholder="Describe anything blocking this task"
                />
              </label>

              <div className="field-row">
                <label className="field">
                  <span>Start date</span>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(event) => update('startDate', event.target.value)}
                  />
                </label>

                <div className="client-flag-row">
                  <label className={`checkbox-field ${canSetFlags ? '' : 'checkbox-field--disabled'}`}>
                    <input
                      type="checkbox"
                      checked={canSetFlags && Boolean(form.OTD)}
                      disabled={!canSetFlags}
                      onChange={(event) => update('OTD', event.target.checked)}
                    />
                    <span>OTD</span>
                  </label>
                  <label className={`checkbox-field ${canSetFlags ? '' : 'checkbox-field--disabled'}`}>
                    <input
                      type="checkbox"
                      checked={canSetFlags && Boolean(form.OQD)}
                      disabled={!canSetFlags}
                      onChange={(event) => update('OQD', event.target.checked)}
                    />
                    <span>OQD</span>
                  </label>
                </div>
              </div>

              <p className="field-hint">
                OTD and OQD can be assigned when the task is Pending Delivery or Completed.
              </p>

              {localError && <p className="field-error">{localError}</p>}
              {saved && <p className="success-message">Task details saved.</p>}

              <div className="client-form-actions">
                <button type="submit" className="button button--primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  )
}
