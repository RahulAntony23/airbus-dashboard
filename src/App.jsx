import { useCallback, useEffect, useState } from 'react'
import {
  createProject,
  createTask,
  deleteProject,
  deleteTask,
  getMe,
  getProjects,
  getStoredToken,
  getTasks,
  login,
  logout,
  setStoredToken,
  updateProject,
  updateTask,
} from './api'
import NavBar, { PAGES } from './components/NavBar'
import ProjectModal from './components/ProjectModal'
import TaskModal from './components/TaskModal'
import Billing from './pages/admin/Billing'
import Dashboard from './pages/admin/Dashboard'
import LoginPage from './pages/admin/LoginPage'
import Projects from './pages/admin/Projects'
import TaskBoard from './pages/admin/TaskBoard'
import Training from './pages/admin/Training'
import ClientPortal from './pages/client/ClientPortal'

function pageFromHash() {
  const id = window.location.hash.replace(/^#\/?/, '')
  return PAGES.some((page) => page.id === id) ? id : 'home'
}

function AdminWorkspace({ user, onLogout }) {
  const [activePage, setActivePage] = useState(pageFromHash)
  const [tasks, setTasks] = useState([])
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editingTask, setEditingTask] = useState(null)
  const [editingProject, setEditingProject] = useState(null)
  const [saving, setSaving] = useState(false)

  const loadAll = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true)
    try {
      const [nextTasks, nextProjects] = await Promise.all([getTasks(), getProjects()])
      setTasks(nextTasks)
      setProjects(nextProjects)
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAll()
    if (!window.location.hash) window.location.hash = '#/home'
  }, [loadAll])

  useEffect(() => {
    const syncPage = () => setActivePage(pageFromHash())
    window.addEventListener('hashchange', syncPage)
    return () => window.removeEventListener('hashchange', syncPage)
  }, [])

  function goToPage(id) {
    setActivePage(id)
    window.location.hash = `#/${id}`
  }

  async function handleSaveTask(values) {
    setSaving(true)
    try {
      if (values.id) {
        await updateTask(values.id, values)
      } else {
        await createTask(values)
      }
      await loadAll({ silent: true })
      setEditingTask(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleSaveProject(values) {
    setSaving(true)
    try {
      if (values.id) {
        await updateProject(values.id, values)
      } else {
        await createProject(values)
      }
      await loadAll({ silent: true })
      setEditingProject(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteProject(project) {
    if (!window.confirm(`Delete "${project.name}" and all of its tasks?`)) return
    setSaving(true)
    try {
      await deleteProject(project.id)
      await loadAll({ silent: true })
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteTask(id) {
    if (!window.confirm('Delete this task? This cannot be undone.')) return
    setSaving(true)
    try {
      await deleteTask(id)
      await loadAll({ silent: true })
      setEditingTask(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleStatusChange(id, status) {
    try {
      await updateTask(id, { status })
      await loadAll({ silent: true })
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="app-shell">
      <NavBar
        activePage={activePage}
        onChange={goToPage}
        user={user}
        onLogout={onLogout}
      />

      <main className="app-main">
        {loading ? (
          <div className="loading-state">Loading workspace…</div>
        ) : (
          <>
            {activePage === 'home' && (
              <Dashboard
                tasks={tasks}
                projects={projects}
                error={error}
                onDismissError={() => setError('')}
              />
            )}
            {activePage === 'projects' && (
              <Projects
                projects={projects}
                onNewProject={() => setEditingProject({})}
                onNewTask={() => setEditingTask({})}
                onEditProject={setEditingProject}
                onDeleteProject={handleDeleteProject}
              />
            )}
            {activePage === 'board' && (
              <TaskBoard
                tasks={tasks}
                error={error}
                onDismissError={() => setError('')}
                onEditTask={setEditingTask}
                onStatusChange={handleStatusChange}
              />
            )}
            {activePage === 'billing' && <Billing />}
            {activePage === 'training' && <Training />}
          </>
        )}
      </main>

      {editingTask !== null && (
        <TaskModal
          task={editingTask.id ? editingTask : null}
          projects={projects}
          onClose={() => setEditingTask(null)}
          onSave={handleSaveTask}
          onDelete={handleDeleteTask}
          saving={saving}
        />
      )}

      {editingProject !== null && (
        <ProjectModal
          project={editingProject.id ? editingProject : null}
          onClose={() => setEditingProject(null)}
          onSave={handleSaveProject}
          saving={saving}
        />
      )}
    </div>
  )
}

export default function App() {
  const [user, setUser] = useState(null)
  const [checkingAuth, setCheckingAuth] = useState(() => Boolean(getStoredToken()))

  useEffect(() => {
    if (!getStoredToken()) {
      setCheckingAuth(false)
      return
    }
    getMe()
      .then(setUser)
      .catch(() => {
        setStoredToken('')
        setUser(null)
      })
      .finally(() => setCheckingAuth(false))
  }, [])

  useEffect(() => {
    function handleExpired() {
      setUser(null)
    }
    window.addEventListener('dashboard:auth-expired', handleExpired)
    return () => window.removeEventListener('dashboard:auth-expired', handleExpired)
  }, [])

  async function handleLogin(username, password) {
    const result = await login(username, password)
    setStoredToken(result.token)
    setUser(result.user)
  }

  async function handleLogout() {
    try {
      await logout()
    } catch {
      // Clear the local session even if the server session is already gone.
    } finally {
      setStoredToken('')
      setUser(null)
    }
  }

  if (checkingAuth) {
    return <div className="loading-state app-loading-state">Checking session…</div>
  }

  if (!user) {
    return <LoginPage onLogin={handleLogin} />
  }

  if (user.role === 'client') {
    return <ClientPortal user={user} onLogout={handleLogout} />
  }

  return <AdminWorkspace user={user} onLogout={handleLogout} />
}
