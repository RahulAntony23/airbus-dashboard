import { useState } from 'react'

export default function LoginPage({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (!username.trim() || !password) {
      setError('Enter your username and password.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      await onLogin(username.trim(), password)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-panel" aria-labelledby="login-title">
        <div className="login-brand">
          <span className="app-brand-logo" aria-hidden="true">
            D
          </span>
          <div>
            <strong>Dashboard</strong>
            <small>Team Workspace</small>
          </div>
        </div>

        <div className="login-heading">
          <p className="modal-eyebrow">Secure workspace</p>
          <h1 id="login-title">Sign in</h1>
          <p>Use your administrator or client account to continue.</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          <label className="field">
            <span>Username</span>
            <input
              autoFocus
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              maxLength={80}
              placeholder="Enter your username"
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              maxLength={200}
              placeholder="Enter your password"
            />
          </label>

          {error && (
            <div className="error-banner login-error" role="alert">
              <span>{error}</span>
            </div>
          )}

          <button type="submit" className="button button--primary login-submit" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="login-help">
          Clients sign in with their first name. Contact the administrator if you need help with
          your account.
        </p>
      </section>
    </main>
  )
}
