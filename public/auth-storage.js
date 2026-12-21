// Platform-separated session persistence adapters. Never mix session state into snapshot caches.

export const SESSION_STORAGE_KEY = 'afgx.auth.session.v1'

function isValidStoredSession(value) {
  return Boolean(
    value &&
      typeof value === 'object' &&
      typeof value.accessToken === 'string' &&
      value.accessToken.length > 0 &&
      typeof value.refreshToken === 'string' &&
      value.refreshToken.length > 0 &&
      Number.isFinite(value.expiresAt) &&
      value.user &&
      typeof value.user === 'object' &&
      typeof value.user.id === 'string' &&
      value.user.id.length > 0,
  )
}

function serializeSession(session) {
  return JSON.stringify({
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    expiresAt: session.expiresAt,
    tokenType: session.tokenType || 'bearer',
    user: {
      id: session.user.id,
      email: session.user.email || '',
      emailConfirmedAt: session.user.emailConfirmedAt || null,
      role: session.user.role === 'core_operator' ? 'core_operator' : 'member',
      displayName: session.user.displayName || '',
    },
  })
}

function deserializeSession(raw) {
  if (!raw || typeof raw !== 'string') return null
  try {
    const parsed = JSON.parse(raw)
    return isValidStoredSession(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function createMemoryStorage() {
  let stored = null
  return {
    async load() {
      return deserializeSession(stored)
    },
    async save(session) {
      if (!isValidStoredSession(session)) throw Error('Invalid session payload')
      stored = serializeSession(session)
    },
    async clear() {
      stored = null
    },
  }
}

export function createWebStorage(
  storage = typeof globalThis !== 'undefined' ? globalThis.localStorage : null,
  key = SESSION_STORAGE_KEY,
) {
  const memoryFallback = createMemoryStorage()
  return {
    async load() {
      if (!storage || typeof storage.getItem !== 'function') {
        return memoryFallback.load()
      }
      try {
        const raw = storage.getItem(key)
        const session = deserializeSession(raw)
        if (raw && !session && typeof storage.removeItem === 'function') {
          storage.removeItem(key)
        }
        return session
      } catch {
        return memoryFallback.load()
      }
    },
    async save(session) {
      if (!isValidStoredSession(session)) throw Error('Invalid session payload')
      if (!storage || typeof storage.setItem !== 'function') {
        return memoryFallback.save(session)
      }
      try {
        storage.setItem(key, serializeSession(session))
      } catch {
        await memoryFallback.save(session)
      }
    },
    async clear() {
      await memoryFallback.clear()
      if (!storage || typeof storage.removeItem !== 'function') return
      try {
        storage.removeItem(key)
      } catch {
        // Ignore storage errors during logout cleanup.
      }
    },
  }
}

export function createSecureStoreAdapter(
  secureStore,
  key = SESSION_STORAGE_KEY,
) {
  if (
    !secureStore ||
    typeof secureStore.getItemAsync !== 'function' ||
    typeof secureStore.setItemAsync !== 'function' ||
    typeof secureStore.deleteItemAsync !== 'function'
  ) {
    throw TypeError('SecureStore adapter requires getItemAsync, setItemAsync, and deleteItemAsync')
  }
  return {
    async load() {
      const raw = await secureStore.getItemAsync(key)
      const session = deserializeSession(raw)
      if (raw && !session) {
        await secureStore.deleteItemAsync(key)
      }
      return session
    },
    async save(session) {
      if (!isValidStoredSession(session)) throw Error('Invalid session payload')
      await secureStore.setItemAsync(key, serializeSession(session))
    },
    async clear() {
      await secureStore.deleteItemAsync(key)
    },
  }
}
