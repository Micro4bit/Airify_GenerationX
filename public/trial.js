// Only the pilot origin accepts these cookie-backed trial accounts.
async function request(action, fields) {
  try {
    const response = await fetch('/api/trial/' + action, {
      method: fields ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      // A cold start or a PHP relay can outlast a direct snapshot request.
      signal: AbortSignal.timeout(fields ? 65000 : 22000),
      body: fields ? JSON.stringify(fields) : undefined,
    })
    const result = await response.json()
    const retry =
      response.status === 429 ||
      response.status === 408 ||
      response.status >= 500
    return {
      ...result,
      status: response.status,
      ...(retry
        ? { ok: false, retryAfterMs: response.status === 429 ? 60000 : 15000 }
        : {}),
    }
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
