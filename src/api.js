const TOKEN_KEY = 'dashboard.authToken'

export function getStoredToken() {
  return window.localStorage.getItem(TOKEN_KEY) || ''
}

export function setStoredToken(token) {
  if (token) window.localStorage.setItem(TOKEN_KEY, token)
  else window.localStorage.removeItem(TOKEN_KEY)
}

async function request(path, options = {}) {
  const token = getStoredToken()
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  }
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
  })

  if (response.status === 401 && path !== '/auth/login') {
    setStoredToken('')
    window.dispatchEvent(new Event('dashboard:auth-expired'))
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`
    try {
      const data = await response.json()
      if (data?.detail) message = data.detail
      else if (data?.error) message = data.error
    } catch {
      // Keep the generic message when the server did not return JSON.
    }
    throw new Error(message)
  }

  if (response.status === 204) return null
  return response.json()
}

export const login = (username, password) =>
  request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  })
export const getMe = () => request('/auth/me')
export const logout = () => request('/auth/logout', { method: 'POST' })

export const getTasks = () => request('/tasks')
export const getProjects = () => request('/projects')
export const getBilling = () => request('/billing')
export const getBillingProjects = () => request('/billing/projects')
export const createBilling = (entry) =>
  request('/billing', { method: 'POST', body: JSON.stringify(entry) })

export const createTask = (task) => request('/tasks', { method: 'POST', body: JSON.stringify(task) })
export const updateTask = (id, patch) =>
  request(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(patch) })
export const deleteTask = (id) => request(`/tasks/${id}`, { method: 'DELETE' })

export const createProject = (project) =>
  request('/projects', { method: 'POST', body: JSON.stringify(project) })
export const updateProject = (id, patch) =>
  request(`/projects/${id}`, { method: 'PATCH', body: JSON.stringify(patch) })
export const deleteProject = (id) => request(`/projects/${id}`, { method: 'DELETE' })
