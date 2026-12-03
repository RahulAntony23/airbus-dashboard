import { useEffect, useRef, useState } from 'react'

export const PAGES = [
  { id: 'home', label: 'Home', hash: '#/home' },
  { id: 'projects', label: 'Overview', hash: '#/projects', parent: 'projects' },
  { id: 'board', label: 'Task Board', hash: '#/board', parent: 'projects' },
  { id: 'billing', label: 'Billing', hash: '#/billing' },
  { id: 'training', label: 'Training', hash: '#/training' },
]

const PROJECT_ITEMS = PAGES.filter((page) => page.parent === 'projects')

export default function NavBar({ activePage, onChange, user, onLogout }) {
  const [openMenu, setOpenMenu] = useState('')
  const menuRef = useRef(null)
  const displayName = user?.displayName || user?.username || 'Administrator'
  const initial = displayName.slice(0, 1).toUpperCase()

  useEffect(() => {
    function handlePointerDown(event) {
      if (!menuRef.current?.contains(event.target)) setOpenMenu('')
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') setOpenMenu('')
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const projectsActive = PROJECT_ITEMS.some((page) => page.id === activePage)

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <div className="app-brand">
          <span className="app-brand-logo" aria-hidden="true">
            D
          </span>
          <span className="app-brand-text">
            <strong>Dashboard</strong>
            <small>Team Workspace</small>
          </span>
        </div>

        <nav className="app-nav" aria-label="Main navigation" ref={menuRef}>
          <ul>
            <li className={activePage === 'home' ? 'is-active' : ''}>
              <a
                href="#/home"
                aria-current={activePage === 'home' ? 'page' : undefined}
                onClick={(event) => {
                  event.preventDefault()
                  setOpenMenu('')
                  onChange('home')
                }}
              >
                Home
              </a>
            </li>

            <li className={`nav-dropdown ${projectsActive ? 'is-active' : ''} ${openMenu === 'projects' ? 'is-open' : ''}`}>
              <button
                type="button"
                className="nav-dropdown-toggle"
                aria-haspopup="menu"
                aria-expanded={openMenu === 'projects'}
                onClick={() => setOpenMenu((current) => (current === 'projects' ? '' : 'projects'))}
              >
                Projects <span className="nav-caret" aria-hidden="true">▾</span>
              </button>
              <ul className="nav-dropdown-menu" role="menu">
                {PROJECT_ITEMS.map((page) => (
                  <li key={page.id} role="none">
                    <a
                      role="menuitem"
                      href={page.hash}
                      aria-current={activePage === page.id ? 'page' : undefined}
                      onClick={(event) => {
                        event.preventDefault()
                        setOpenMenu('')
                        onChange(page.id)
                      }}
                    >
                      {page.label}
                    </a>
                  </li>
                ))}
              </ul>
            </li>

            <li className={activePage === 'billing' ? 'is-active' : ''}>
              <a
                href="#/billing"
                aria-current={activePage === 'billing' ? 'page' : undefined}
                onClick={(event) => {
                  event.preventDefault()
                  setOpenMenu('')
                  onChange('billing')
                }}
              >
                Billing
              </a>
            </li>

            <li className={activePage === 'training' ? 'is-active' : ''}>
              <a
                href="#/training"
                aria-current={activePage === 'training' ? 'page' : undefined}
                onClick={(event) => {
                  event.preventDefault()
                  setOpenMenu('')
                  onChange('training')
                }}
              >
                Training
              </a>
            </li>
          </ul>
        </nav>

        <div className="app-user">
          <span className="app-user-avatar" aria-hidden="true">
            {initial}
          </span>
          <span className="app-user-copy">
            <small>Signed in as</small>
            <strong>{displayName}</strong>
          </span>
          <button type="button" className="app-logout" onClick={onLogout}>
            Sign out
          </button>
        </div>
      </div>
    </header>
  )
}
