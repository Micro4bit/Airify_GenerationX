// Only the pilot origin accepts these cookie-backed trial accounts.
async function request(action, fields) {
  try {
    const response = await fetch('/api/trial/' + action, {
      method: fields ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(9000),
      body: fields ? JSON.stringify(fields) : undefined,
    })
    const result = await response.json()
    return { ...result, status: response.status }
  } catch {
    return {
      ok: false,
      code: 'NETWORK_OFFLINE',
      message: 'เชื่อมต่อระบบบัญชีไม่ได้ ลองใหม่เมื่อออนไลน์',
    }
  }
}
export function createTrialClient() {
  return {
    isConfigured: () => true,
    restoreSession: () => request('session'),
    signUp: ({ name, password }) => request('signup', { name, password }),
    signIn: ({ name, password }) => request('login', { name, password }),
    favorite: (owner, source, id) => request('favorite', { owner, source, id }),
    signOut: () => request('logout', {}),
  }
}
