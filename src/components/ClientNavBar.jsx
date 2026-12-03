export default function ClientNavBar({ activePage, user, onChange, onLogout }) {
  const initial = (user?.displayName || user?.username || 'C').slice(0, 1).toUpperCase()

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <div className="app-brand">
          <span className="app-brand-logo" aria-hidden="true">
            D
          </span>
          <span className="app-brand-text">
            <strong>Client Workspace</strong>
            
          </span>
        </div>

        <nav className="app-nav" aria-label="Client navigation">
          <ul>
            <li className={activePage === 'home' ? 'is-active' : ''}>
              <a
                href="#/home"
                aria-current={activePage === 'home' ? 'page' : undefined}
                onClick={(event) => {
                  event.preventDefault()
                  onChange('home')
                }}
              >
                Home
              </a>
            </li>
            <li className={activePage === 'billing' ? 'is-active' : ''}>
              <a
                href="#/billing"
                aria-current={activePage === 'billing' ? 'page' : undefined}
                onClick={(event) => {
                  event.preventDefault()
                  onChange('billing')
                }}
              >
                Billing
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
            <strong>{user?.displayName || user?.username}</strong>
          </span>
          <button type="button" className="app-logout" onClick={onLogout}>
            Sign out
          </button>
        </div>
      </div>
    </header>
  )
}
