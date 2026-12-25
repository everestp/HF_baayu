const API_BASE_URL = (
  import.meta.env.VITE_PUBLIC_API_URL ||
  'https://baayu-server-working.onrender.com/api/v1'
).replace(/\/+$/, '')

async function postAuth(path, payload) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}/auth/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.')
  }

  const result = await response.json().catch(() => null)
  if (!response.ok || result?.success === false) {
    const message = result?.message || result?.error
    throw new Error(message || `Request failed (${response.status})`)
  }

  const data = result?.data ?? result
  if (!data?.token) {
    throw new Error('The server response did not include an authentication token.')
  }

  localStorage.setItem('auth_token', data.token)
  return data
}

export function signUp(payload) {
  return postAuth('signup', payload)
}

export function signIn(payload) {
  return postAuth('login', payload)
}
