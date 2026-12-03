import { useState } from 'react'

function initials(name) {
  if (!name?.trim()) return '?'
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

function formatDate(value) {
  if (!value) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number)
    return new Date(year, month - 1, day).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    })
  }
  const date = new Date(value.replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function blockerText(value) {
  if (!value) return ''
  const text = String(value).trim()
  return text.toLowerCase() === 'none' ? '' : text
}

function BooleanBadge({ label, value }) {
  const isYes = value === true || value === 1 || value === 'true'
  return (
    <span className={`bool-badge bool-badge--${isYes ? 'yes' : 'no'}`}>
      {label}: {isYes ? 'Yes' : 'No'}
    </span>
  )
}

export default function TaskCard({ task, onEdit, onDragStart, onDragEnd }) {
  const [expanded, setExpanded] = useState(false)
  const statusClass = ['todo', 'in_progress', 'pending_delivery', 'completed'].includes(task.status)
    ? task.status
    : 'todo'
  const blockers = blockerText(task.activeBlockers)

  return (
    <article
      className={`task-card task-card--${statusClass} ${expanded ? 'task-card--expanded' : ''}`}
      draggable
      role="button"
      tabIndex={0}
      aria-label={task.title}
      aria-expanded={expanded}
      onClick={() => setExpanded((current) => !current)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          setExpanded((current) => !current)
        }
      }}
      onDragStart={(event) => {
        event.dataTransfer.setData('text/plain', String(task.id))
        event.dataTransfer.effectAllowed = 'move'
        onDragStart(task.id)
      }}
      onDragEnd={onDragEnd}
    >
      <div className="card-top task-number-badges">
        {task.taskNumber && <span className="number-id-badge">#{task.taskNumber}</span>}
        {task.projectNumber && (
          <span className="number-id-badge">{task.projectNumber}</span>
        )}
        <span className="card-expand-hint" aria-hidden="true">{expanded ? '−' : '+'}</span>
      </div>

      <h3 className="card-title" title={task.title}>{task.title}</h3>

      {task.projectName && (
        <p className="card-project" title={task.projectName}>
          <span aria-hidden="true">◆</span> {task.projectName}
        </p>
      )}

      <div className="card-footer">
        <span className="assignee">
          <span className="avatar">{initials(task.assignee)}</span>
          <span className="assignee-name">{task.assignee || 'Unassigned'}</span>
        </span>
        {(task.startDate || task.endDate) && (
          <span className="card-date">{formatDate(task.endDate || task.startDate)}</span>
        )}
      </div>

      {expanded && (
        <div className="card-expanded-details" onClick={(event) => event.stopPropagation()}>
          {blockers && <p className="card-blockers">⚑ {blockers}</p>}

          <div className="card-detail">
            {(task.startDate || task.endDate) && (
              <span className="card-dates">
                {formatDate(task.startDate) || '—'} → {formatDate(task.endDate) || '—'}
              </span>
            )}
            <span className="card-flags">
              <BooleanBadge label="OTD" value={task.OTD} />
              <BooleanBadge label="OQD" value={task.OQD} />
            </span>
          </div>

          <button
            type="button"
            className="button button--ghost card-edit-button"
            onClick={() => onEdit(task)}
          >
            Edit task
          </button>
        </div>
      )}
    </article>
  )
}
