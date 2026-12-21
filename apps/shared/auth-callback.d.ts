export const DEFAULT_ALLOWED_REDIRECTS: readonly string[]

export interface AuthCallbackParsedSession {
  ok: true
  mode: 'session'
  type: string
  target: string
  session: {
    accessToken: string
    refreshToken: string
    expiresAt: number
    tokenType: string
  }
}

export interface AuthCallbackParsedTokenHash {
  ok: true
  mode: 'token_hash'
  type: string
  tokenHash: string
  target: string
}

export interface AuthCallbackParsedPkce {
  ok: true
  mode: 'pkce_code'
  code: string
  type: string
  target: string
}

export interface AuthCallbackError {
  ok: false
  kind: 'rejected' | 'expired_link' | 'error' | 'empty'
  code: string
  message: string
}

export type AuthCallbackParseResult =
  | AuthCallbackParsedSession
  | AuthCallbackParsedTokenHash
  | AuthCallbackParsedPkce
  | AuthCallbackError

export function isAllowedRedirectUrl(
  rawUrl: string,
  allowlist?: readonly string[],
): boolean

export function sanitizeRedirectTo(
  rawUrl: string,
  allowlist?: readonly string[],
): string

export function parseAuthCallback(
  rawUrl: string,
  options?: {
    allowlist?: readonly string[]
    validateTarget?: boolean
  },
): AuthCallbackParseResult
