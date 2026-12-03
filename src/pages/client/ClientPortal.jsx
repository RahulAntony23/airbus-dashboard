import { useCallback, useEffect, useState } from 'react'
import { getTasks, updateTask } from '../../api'
import ClientNavBar from '../../components/ClientNavBar'
import ClientBilling from './ClientBilling'
import ClientHome from './ClientHome'

function clientPageFromHash() {
  const id = window.location.hash.replace(/^#\/?/, '')
  return id === 'billing' ? 'billing' : 'home'
}

export default function ClientPortal({ user, onLogout }) {
  const [activePage, setActivePage] = useState(clientPageFromHash)
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadTasks = useCallback(async () => {
    setLoading(true)
    try {
      setTasks(await getTasks())
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadTasks()
  }, [loadTasks])

  useEffect(() => {
    const syncPage = () => setActivePage(clientPageFromHash())
    window.addEventListener('hashchange', syncPage)
    return () => window.removeEventListener('hashchange', syncPage)
  }, [])

  function goToPage(id) {
    setActivePage(id)
    window.location.hash = `#/${id}`
  }

  async function handleUpdateTask(id, patch) {
    try {
      const updated = await updateTask(id, patch)
      setTasks((current) => current.map((task) => (task.id === id ? updated : task)))
      setError('')
      return updated
    } catch (err) {
      setError(err.message)
      throw err
    }
  }

  return (
    <div className="app-shell client-shell">
      <ClientNavBar
        activePage={activePage}
        user={user}
        onChange={goToPage}
        onLogout={onLogout}
      />

      <main className="app-main">
        {activePage === 'home' && (
          <ClientHome
            tasks={tasks}
            loading={loading}
            error={error}
            onDismissError={() => setError('')}
            onUpdateTask={handleUpdateTask}
          />
        )}
        {activePage === 'billing' && <ClientBilling user={user} />}
      </main>
    </div>
  )
}
