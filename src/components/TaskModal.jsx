import { useEffect, useState } from 'react'

const EMPTY_TASK = {
  title: '',
  status: 'todo',
  assignee: '',
  activeBlockers: '',
  startDate: '',
  endDate: '',
  OTD: false,
  OQD: false,
  projectId: '',
  taskNumber: '',
}

const FLAG_STATUSES = new Set(['pending_delivery', 'completed'])

export default function TaskModal({ task, projects, onClose, onSave, onDelete, saving }) {
  const isEditing = Boolean(task?.id)
  const [form, setForm] = useState(EMPTY_TASK)
  const [localError, setLocalError] = useState('')

  useEffect(() => {
    if (task) {
      const nextTask = { ...EMPTY_TASK, ...task }
      if (nextTask.status === 'done') nextTask.status = 'completed'
      if (!FLAG_STATUSES.has(nextTask.status)) {
        nextTask.OTD = false
        nextTask.OQD = false
      }
      setForm(nextTask)
    } else {
      setForm({
        ...EMPTY_TASK,
        projectId: projects[0]?.id ?? '',
      })
    }
    setLocalError('')
  }, [task, projects])

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !saving) onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, saving])

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function updateStatus(status) {
    setForm((current) => ({
      ...current,
      status,
      ...(FLAG_STATUSES.has(status) ? {} : { OTD: false, OQD: false }),
    }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (!form.title.trim()) {
      setLocalError('Please enter a title.')
      return
    }
    if (!form.projectId) {
      setLocalError('Please select a project.')
      return
    }
    if (!isEditing && !form.taskNumber.trim()) {
      setLocalError('Please enter a Task Number.')
      return
    }

    const selectedProject = projects.find((project) => project.id === Number(form.projectId))
    const canSetFlags = FLAG_STATUSES.has(form.status)
    const payload = {
      title: form.title.trim(),
      status: form.status,
      assignee: form.assignee.trim(),
      activeBlockers: form.activeBlockers.trim(),
      startDate: form.startDate,
      endDate: form.endDate,
      OTD: canSetFlags && Boolean(form.OTD),
      OQD: canSetFlags && Boolean(form.OQD),
      projectId: Number(form.projectId),
    }

    if (isEditing) {
      payload.id = task.id
    } else {
      payload.projectNumber = selectedProject?.projectNumber ?? ''
      payload.taskNumber = form.taskNumber.trim()
    }

    setLocalError('')
    onSave(payload)
  }

  const canSetFlags = FLAG_STATUSES.has(form.status)

  return (
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose()
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
        <div className="modal-header">
          <div>
            <p className="modal-eyebrow">{isEditing ? 'Edit task' : 'New task'}</p>
            <h2 id="task-modal-title">{isEditing ? 'Edit task' : 'Create a task'}</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close dialog"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <label className="field">
              <span>Project</span>
              <select
                value={form.projectId}
                onChange={(event) => update('projectId', event.target.value)}
                disabled={isEditing}
              >
                <option value="">Select a project</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Title</span>
              <input
                autoFocus
                value={form.title}
                onChange={(event) => update('title', event.target.value)}
                maxLength={160}
                placeholder="What needs to be done?"
              />
            </label>

            <div className="field-row">
              <label className="field">
                <span>Task Number</span>
                <input
                  value={form.taskNumber}
                  onChange={(event) => update('taskNumber', event.target.value)}
                  maxLength={40}
                  disabled={isEditing}
                  placeholder="e.g. 12"
                />
              </label>

              <label className="field">
                <span>Status</span>
                <select value={form.status} onChange={(event) => updateStatus(event.target.value)}>
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="pending_delivery">Pending Delivery</option>
                  <option value="completed">Completed</option>
                </select>
              </label>
            </div>

            {isEditing && (
              <p className="field-hint">Task Number cannot be changed after creation.</p>
            )}

            <label className="field">
              <span>Assignee</span>
              <input
                value={form.assignee}
                onChange={(event) => update('assignee', event.target.value)}
                maxLength={80}
                placeholder="e.g. Alex"
              />
            </label>

            <label className="field">
              <span>Active Blockers</span>
              <input
                value={form.activeBlockers}
                onChange={(event) => update('activeBlockers', event.target.value)}
                maxLength={500}
                placeholder="Describe any active blockers, or leave blank"
              />
            </label>

            <div className="field-row">
              <label className="field">
                <span>Start Date</span>
                <input
                  type="date"
                  value={form.startDate}
                  onChange={(event) => update('startDate', event.target.value)}
                />
              </label>

              <label className="field">
                <span>End Date</span>
                <input
                  type="date"
                  value={form.endDate}
                  onChange={(event) => update('endDate', event.target.value)}
                />
              </label>
            </div>

            <div className="field-row">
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

            <p className="field-hint">
              OTD and OQD can be assigned when the task status is Pending Delivery or Completed.
            </p>

            {localError && <p className="field-error">{localError}</p>}
          </div>

          <div className="modal-footer">
            {isEditing && (
              <button
                type="button"
                className="button button--danger"
                onClick={() => onDelete(task.id)}
                disabled={saving}
              >
                Delete
              </button>
            )}
            <div className="modal-footer-spacer" />
            <button type="button" className="button button--ghost" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="button button--primary" disabled={saving}>
              {saving ? 'Saving…' : isEditing ? 'Save changes' : 'Create task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
