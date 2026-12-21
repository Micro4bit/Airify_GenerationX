import type { SessionStorageAdapter, StoredSession, StoredUser } from './auth-storage'

export type AuthMode = 'demo' | 'supabase'

export interface AuthConfigValidation {
  mode: AuthMode
  configured: boolean
  missing: string[]
}

export interface WebAuthConfigResponse {
  mode: AuthMode | 'trial'
  configured: boolean
  missing: string[]
  supabaseUrl: string | null
  supabaseAnonKey: string | null
  allowedRedirects: string[]
  mailCaptureHint: string | null
}

export interface AuthResult {
  ok: boolean
  mode: AuthMode
  retryAfterMs?: number
  code: string
  message: string
  session?: StoredSession | null
  user?: StoredUser | null
  needsEmailConfirmation?: boolean
  recovery?: boolean
  missing?: string[]
}

export interface AuthClientOptions {
  mode?: AuthMode
  supabaseUrl?: string | null
  supabaseAnonKey?: string | null
  storage?: SessionStorageAdapter
  fetchImpl?: typeof fetch
  allowedRedirects?: readonly string[]
  defaultRedirectTo?: string | null
  now?: () => number
  timeoutMs?: number
}

export interface AuthClient {
  getMode(): AuthMode
  isConfigured(): boolean
  getMissingConfig(): string[]
  onAuthStateChange(
    listener: (state: {
      mode: AuthMode
      session: StoredSession | null
      user: StoredUser | null
    }) => void,
  ): () => void
  signUp(params: {
    email: string
    password: string
    displayName?: string
    redirectTo?: string
  }): Promise<AuthResult>
  resendConfirmation(params: {
    email: string
    redirectTo?: string
  }): Promise<AuthResult>
  verifyEmail(params: {
    tokenHash?: string
    email?: string
    token?: string
    type?: 'signup' | 'recovery' | 'email' | 'magiclink'
  }): Promise<AuthResult>
  signIn(params: { email: string; password: string }): Promise<AuthResult>
  restoreSession(): Promise<AuthResult>
  getSession(): Promise<AuthResult>
  requestPasswordReset(params: {
    email: string
    redirectTo?: string
  }): Promise<AuthResult>
  handleCallback(rawUrl: string): Promise<AuthResult>
  updatePassword(params: { newPassword: string }): Promise<AuthResult>
  getProfile(): Promise<AuthResult>
  updateProfile(params: { displayName: string }): Promise<AuthResult>
  signOut(): Promise<AuthResult>
}

export function isPublicClientKey(key: string): boolean
export function validateClientAuthConfig(
  config?: Pick<AuthClientOptions, 'mode' | 'supabaseUrl' | 'supabaseAnonKey'>,
): AuthConfigValidation
export function loadWebAuthConfig(
  fetchImpl?: typeof fetch,
): Promise<WebAuthConfigResponse>
export function createAuthClient(options?: AuthClientOptions): AuthClient
