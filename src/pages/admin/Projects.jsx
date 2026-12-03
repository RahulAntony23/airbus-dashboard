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

function ProjectOverviewTable({ projects, onEditProject, onDeleteProject }) {
  return (
    <section className="panel home-table-panel">
      <div className="panel-heading">
        <h2>Project Overview</h2>
        <span className="panel-hint">{projects.length} projects</span>
      </div>
      <div className="panel-body">
        <table className="legacy-table compact task-table project-table">
          <thead>
            <tr>
              <th>Project Number</th>
              <th>Project</th>
              <th>Tasks</th>
              <th>Pending</th>
              <th>Completed</th>
              <th>Progress</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {projects.length === 0 ? (
              <tr>
                <td className="empty-table-cell" colSpan={7}>No projects yet.</td>
              </tr>
            ) : (
              projects.map((project) => (
                <tr key={project.id}>
                  <td className="number-cell">{project.projectNumber || '—'}</td>
                  <td><strong>{project.name}</strong></td>
                  <td>{project.taskCount}</td>
                  <td>{project.taskCount - project.doneCount}</td>
                  <td>{project.doneCount}</td>
                  <td><ProgressCell value={project.progress} /></td>
                  <td>
                    <div className="project-actions">
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => onEditProject(project)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="button button--danger button--small"
                        onClick={() => onDeleteProject(project)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default function Projects({
  projects,
  onNewProject,
  onNewTask,
  onEditProject,
  onDeleteProject,
}) {
  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <h1>Projects</h1>
          <p>Project totals and completion progress.</p>
        </div>
        <div className="heading-actions">
          <button type="button" className="button button--ghost" onClick={onNewProject}>
            <span aria-hidden="true">＋</span> Add new project
          </button>
          <button type="button" className="button button--primary" onClick={onNewTask}>
            <span aria-hidden="true">＋</span> Add New Tasks
          </button>
        </div>
      </div>

      <ProjectOverviewTable
        projects={projects}
        onEditProject={onEditProject}
        onDeleteProject={onDeleteProject}
      />
    </div>
  )
}
