import { useMemo, useState } from 'react'
import TaskCard from '../../components/TaskCard'

const COLUMNS = [
  { id: 'todo', title: 'To Do', hint: 'Backlog and ready to start' },
  { id: 'in_progress', title: 'In Progress', hint: 'Currently being worked on' },
  { id: 'pending_delivery', title: 'Pending Delivery', hint: 'Ready for handoff' },
]

export default function TaskBoard({ tasks, error, onDismissError, onEditTask, onStatusChange }) {
  const [draggedId, setDraggedId] = useState(null)
  const [dragOverColumn, setDragOverColumn] = useState(null)
  const [collapsedColumns, setCollapsedColumns] = useState(() => new Set())

  const groupedTasks = useMemo(
    () =>
      Object.fromEntries(
        COLUMNS.map((column) => [column.id, tasks.filter((task) => task.status === column.id)]),
      ),
    [tasks],
  )

  function toggleColumn(id) {
    setCollapsedColumns((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function handleDrop(status, event) {
    event.preventDefault()
    setDragOverColumn(null)
    const id = Number(event.dataTransfer.getData('text/plain') || draggedId)
    setDraggedId(null)
    if (!id) return
    const task = tasks.find((item) => item.id === id)
    if (!task || task.status === status) return
    await onStatusChange(id, status)
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <h1>Task Board</h1>
          <p>Click a card to expand it. Drag cards between columns to change status.</p>
        </div>
      </div>

      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" onClick={onDismissError} aria-label="Dismiss error">×</button>
        </div>
      )}

      <section className="panel board-panel">
        <div className="panel-heading">
          <h2>Task Board</h2>
          <span className="panel-hint">Click a column header to collapse it</span>
        </div>
        <div className="board">
          {COLUMNS.map((column) => {
            const isCollapsed = collapsedColumns.has(column.id)
            return (
              <section
                key={column.id}
                className={`column column--${column.id} ${isCollapsed ? 'column--collapsed' : ''} ${dragOverColumn === column.id ? 'column--drag-over' : ''}`}
                onDragOver={(event) => {
                  event.preventDefault()
                  event.dataTransfer.dropEffect = 'move'
                  setDragOverColumn(column.id)
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) setDragOverColumn(null)
                }}
                onDrop={(event) => handleDrop(column.id, event)}
              >
                <div className="column-header">
                  <button
                    type="button"
                    className="column-toggle"
                    aria-expanded={!isCollapsed}
                    aria-label={isCollapsed ? `Expand ${column.title}` : `Collapse ${column.title}`}
                    onClick={() => toggleColumn(column.id)}
                  >
                    <span className="column-toggle-icon" aria-hidden="true">
                      {isCollapsed ? '▸' : '▾'}
                    </span>
                    <span className="column-title">
                      <span className={`status-dot status-dot--${column.id}`} aria-hidden="true" />
                      <h2>{column.title}</h2>
                      <span className="column-count">{groupedTasks[column.id].length}</span>
                    </span>
                  </button>
                  {!isCollapsed && <p>{column.hint}</p>}
                </div>
                {!isCollapsed && (
                  <div className="column-body">
                    {groupedTasks[column.id].map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        onEdit={onEditTask}
                        onDragStart={setDraggedId}
                        onDragEnd={() => {
                          setDraggedId(null)
                          setDragOverColumn(null)
                        }}
                      />
                    ))}
                    {groupedTasks[column.id].length === 0 && (
                      <div className="empty-column">Drop a task here</div>
                    )}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      </section>
    </div>
  )
}
