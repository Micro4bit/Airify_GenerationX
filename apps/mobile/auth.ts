import * as SecureStore from 'expo-secure-store'
import { createAuthClient } from '../shared/auth-client.js'
import { createSecureStoreAdapter } from '../shared/auth-storage.js'

import { allowedRedirects, confirmUrl } from './auth-links'

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL
const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY
const mode = process.env.EXPO_PUBLIC_AFGX_AUTH_MODE
const options = {
  mode:
    mode === 'demo' || (!mode && !supabaseUrl && !supabaseAnonKey)
      ? ('demo' as const)
      : ('supabase' as const),
  supabaseUrl,
  supabaseAnonKey,
  allowedRedirects,
  defaultRedirectTo: confirmUrl,
}
const secureStore = {
  getItemAsync: SecureStore.getItemAsync,
  setItemAsync: (key: string, value: string) =>
    SecureStore.setItemAsync(key, value, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }),
  deleteItemAsync: SecureStore.deleteItemAsync,
}
export const auth = createAuthClient({
  ...options,
  storage: createSecureStoreAdapter(secureStore),
})
export const recoveryAuth = createAuthClient({
  ...options,
  storage: createSecureStoreAdapter(secureStore, 'afgx.auth.recovery.v1'),
})
