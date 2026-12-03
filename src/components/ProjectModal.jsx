import { useEffect, useState } from 'react'

const EMPTY_PROJECT = {
  name: '',
}

export default function ProjectModal({ project, onClose, onSave, saving }) {
  const isEditing = Boolean(project?.id)
  const [form, setForm] = useState(EMPTY_PROJECT)
  const [localError, setLocalError] = useState('')

  useEffect(() => {
    setForm(project ? { name: project.name || '' } : EMPTY_PROJECT)
    setLocalError('')
  }, [project])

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

  function handleSubmit(event) {
    event.preventDefault()
    if (!form.name.trim()) {
      setLocalError('Please enter a project name.')
      return
    }

    setLocalError('')
    onSave({
      ...(isEditing ? { id: project.id } : {}),
      name: form.name.trim(),
    })
  }

  return (
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose()
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="project-modal-title">
        <div className="modal-header">
          <div>
            <p className="modal-eyebrow">{isEditing ? 'Edit project' : 'New project'}</p>
            <h2 id="project-modal-title">{isEditing ? 'Edit project' : 'Create a project'}</h2>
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
              <span>Project name</span>
              <input
                autoFocus
                value={form.name}
                onChange={(event) => update('name', event.target.value)}
                maxLength={160}
                placeholder="e.g. Website Redesign"
              />
            </label>

            {isEditing && (
              <p className="field-hint">Renaming a project updates it everywhere.</p>
            )}

            {localError && <p className="field-error">{localError}</p>}
          </div>

          <div className="modal-footer">
            <div className="modal-footer-spacer" />
            <button type="button" className="button button--ghost" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="button button--primary" disabled={saving}>
              {saving ? 'Saving…' : isEditing ? 'Save changes' : 'Create project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
