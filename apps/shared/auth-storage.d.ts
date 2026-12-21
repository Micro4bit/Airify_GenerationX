export const SESSION_STORAGE_KEY: string

export interface StoredUser {
  id: string
  email: string
  emailConfirmedAt: string | null
  role: 'member' | 'core_operator'
  displayName: string
}

export interface StoredSession {
  accessToken: string
  refreshToken: string
  expiresAt: number
  tokenType: string
  user: StoredUser
}

export interface SessionStorageAdapter {
  load(): Promise<StoredSession | null>
  save(session: StoredSession): Promise<void>
  clear(): Promise<void>
}

export interface ExpoSecureStoreLike {
  getItemAsync(key: string): Promise<string | null>
  setItemAsync(key: string, value: string): Promise<void>
  deleteItemAsync(key: string): Promise<void>
}

export function createMemoryStorage(): SessionStorageAdapter
export function createWebStorage(
  storage?: Storage | null,
  key?: string,
): SessionStorageAdapter
export function createSecureStoreAdapter(
  secureStore: ExpoSecureStoreLike,
  key?: string,
): SessionStorageAdapter
