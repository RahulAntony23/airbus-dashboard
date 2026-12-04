import { useMemo, useState } from 'react'

const TASK_PROGRESS_ITEMS = [
  { id: 'todo', label: 'To Do', tone: 'todo' },
  { id: 'in_progress', label: 'In Progress', tone: 'progress' },
  { id: 'pending_delivery', label: 'Pending Delivery', tone: 'pending' },
]

const STATUS_LABELS = {
  todo: 'To Do',
  in_progress: 'In Progress',
  pending_delivery: 'Pending Delivery',
  completed: 'Completed',
}

const TASK_STATUS_ORDER = ['todo', 'in_progress', 'pending_delivery']

function blockerText(value) {
  if (!value) return ''
  const text = String(value).trim()
  return text.toLowerCase() === 'none' ? '' : text
}

function StatusBadge({ value }) {
  const status = STATUS_LABELS[value] ? value : 'todo'
  return (
    <span className={`table-status-badge table-status-badge--${status}`}>
      {STATUS_LABELS[value] || value || '—'}
    </span>
  )
}

function ProgressCell({ value }) {
  const progress = Number(value) || 0
  return (
    <div className="grid-progress table-progress">
      <div className="grid-progress-track">
        <div className="grid-progress-fill" style={{ width: `${progress}%` }} />
      </div>
      <span>{progress}%</span>
    </div>
  )
}

function StatBoxes({ tasks }) {
  const totalPending = tasks.filter((task) => task.status !== 'completed').length
  const inProgress = tasks.filter((task) => task.status === 'in_progress').length
  const pendingDelivery = tasks.filter((task) => task.status === 'pending_delivery').length

  return (
    <div className="kpi-grid kpi-grid--three">
      <div className="kpi-box">
        <span>Total Pending Tasks</span>
        <strong>{totalPending}</strong>
        <small>Not completed yet</small>
      </div>
      <div className="kpi-box kpi-box--orange">
        <span>In Progress</span>
        <strong>{inProgress}</strong>
        <small>Currently being worked on</small>
      </div>
      <div className="kpi-box kpi-box--purple">
        <span>Pending Delivery</span>
        <strong>{pendingDelivery}</strong>
        <small>Ready for handoff</small>
      </div>
    </div>
  )
}

function TaskProgressPanel({ tasks }) {
  const total = tasks.length || 1

  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>Task Progress</h2>
        <span className="panel-hint">{tasks.length} total tasks</span>
      </div>
      <div className="panel-body">
        <div className="stacked-bars">
          {TASK_PROGRESS_ITEMS.map((item) => {
            const count = tasks.filter((task) => task.status === item.id).length
            const percentage = Math.round((count / total) * 100)
            return (
              <div key={item.id}>
                <div className="stacked-bar-label">
                  <span>{item.label}</span>
                  <span>{count} tasks</span>
                </div>
                <div className="meter">
                  <div
                    className={`meter-fill meter-fill--${item.tone}`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function ProjectSnapshotPanel({ projects }) {
  const totalTasks = projects.reduce((sum, project) => sum + project.taskCount, 0)

  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>Project Snapshot</h2>
        <span className="panel-hint">{projects.length} projects · {totalTasks} tasks</span>
      </div>
      <div className="panel-body">
        {projects.length === 0 ? (
          <p className="empty-snapshot">No projects yet.</p>
        ) : (
          <div className="snapshot-list">
            {projects.map((project) => (
              <div className="snapshot-item" key={project.id}>
                <div className="snapshot-item-label">
                  <strong>{project.name}</strong>
                  <span>{project.doneCount}/{project.taskCount} completed</span>
                </div>
                <ProgressCell value={project.progress} />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

function TaskTable({
  title,
  hint,
  tasks,
  emptyMessage,
  expandedIds,
  onToggle,
  statusSortDirection,
  onSortStatus,
}) {
  return (
    <section className="panel home-table-panel">
      <div className="panel-heading">
        <h2>{title}</h2>
        <span className="panel-hint">{hint}</span>
      </div>
      <div className="panel-body">
        <table className="legacy-table compact task-table">
          <thead>
            <tr>
              <th className="toggle-column" aria-label="Expand" />
              <th className="task-number-column">Task Number</th>
              <th>Task</th>
              <th>Project</th>
              <th aria-sort={statusSortDirection || 'none'}>
                <button
                  type="button"
                  className="table-sort-button"
                  aria-label={`Sort by status ${statusSortDirection === 'ascending' ? 'descending' : 'ascending'}`}
                  onClick={onSortStatus}
                >
                  Status
                  <span aria-hidden="true">
                    {statusSortDirection === 'ascending'
                      ? '▲'
                      : statusSortDirection === 'descending'
                        ? '▼'
                        : '↕'}
                  </span>
                </button>
              </th>
              <th>Assignee</th>
              <th>Active Blockers</th>
              <th>End Date</th>
            </tr>
          </thead>
          <tbody>
            {tasks.length === 0 ? (
              <tr>
                <td className="empty-table-cell" colSpan={8}>{emptyMessage}</td>
              </tr>
            ) : (
              tasks.map((task) => {
                const isExpanded = expandedIds.has(task.id)
                const blockers = blockerText(task.activeBlockers)
                return (
                  <tr
                    key={task.id}
                    className={`task-summary-row ${isExpanded ? 'is-expanded' : ''}`}
                    onClick={() => onToggle(task.id)}
                  >
                    <td>
                      <button
                        type="button"
                        className="row-toggle"
                        aria-label={isExpanded ? `Collapse ${task.title}` : `Expand ${task.title}`}
                        aria-expanded={isExpanded}
                        onClick={(event) => {
                          event.stopPropagation()
                          onToggle(task.id)
                        }}
                      >
                        {isExpanded ? '▾' : '▸'}
                      </button>
                    </td>
                    <td className="number-cell task-number-cell">{task.taskNumber || '—'}</td>
                    <td>
                      <strong className="truncate-cell task-title-cell" title={task.title}>
                        {task.title}
                      </strong>
                    </td>
                    <td>
                      <span className="truncate-cell" title={task.projectName || ''}>
                        {task.projectName || '—'}
                      </span>
                    </td>
                    <td><StatusBadge value={task.status} /></td>
                    <td>{task.assignee || '—'}</td>
                    <td>
                      <span className="truncate-cell blocker-cell" title={blockers}>
                        {blockers || '—'}
                      </span>
                    </td>
                    <td>{task.endDate || '—'}</td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default function Dashboard({ tasks, projects, error, onDismissError }) {
  const [expandedIds, setExpandedIds] = useState(() => new Set())
  const [statusSortDirection, setStatusSortDirection] = useState(null)

  const pendingTasks = useMemo(
    () => {
      const visibleTasks = tasks.filter((task) => task.status !== 'completed')
      if (!statusSortDirection) return visibleTasks

      return [...visibleTasks].sort((left, right) => {
        const leftIndex = TASK_STATUS_ORDER.indexOf(left.status)
        const rightIndex = TASK_STATUS_ORDER.indexOf(right.status)
        const leftOrder = leftIndex === -1 ? TASK_STATUS_ORDER.length : leftIndex
        const rightOrder = rightIndex === -1 ? TASK_STATUS_ORDER.length : rightIndex
        const difference = leftOrder - rightOrder
        return statusSortDirection === 'ascending' ? difference : -difference
      })
    },
    [tasks, statusSortDirection],
  )

  function toggleTask(id) {
    setExpandedIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <h1>Home</h1>
          <p>Review task progress and project delivery at a glance.</p>
        </div>
      </div>

      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" onClick={onDismissError} aria-label="Dismiss error">×</button>
        </div>
      )}

      <StatBoxes tasks={tasks} />

      <div className="home-overview-grid">
        <TaskProgressPanel tasks={tasks} />
        <ProjectSnapshotPanel projects={projects} />
      </div>

      <TaskTable
        title="Pending Tasks"
        hint={`${pendingTasks.length} not completed · click a row to expand the full task`}
        tasks={pendingTasks}
        emptyMessage="No pending tasks."
        expandedIds={expandedIds}
        onToggle={toggleTask}
        statusSortDirection={statusSortDirection}
        onSortStatus={() =>
          setStatusSortDirection((current) =>
            current === 'ascending' ? 'descending' : 'ascending',
          )
        }
      />
    </div>
  )
}
