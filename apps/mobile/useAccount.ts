import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState, Linking } from 'react-native'
import type { AuthResult } from '../shared/auth-client.js'
import type { StoredSession } from '../shared/auth-storage.js'
import { auth, recoveryAuth } from './auth'
import { confirmUrl, inspectLink, recoveryUrl } from './auth-links'

export type Form = 'login' | 'signup' | 'confirm' | 'forgot' | 'reset'
type Notice = { text: string; error: boolean }
type Action = 'submit' | 'resend' | 'logout' | 'restore'

export function useAccount(
  openAccount: () => void,
  openArea: () => void,
  clearPrivate: () => void,
) {
  const [form, setForm] = useState<Form>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [session, setSession] = useState<StoredSession | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busy, setBusy] = useState(true)
  const [ready, setReady] = useState(false)
  const [links, setLinks] = useState<string[]>([])
  const lastLink = useRef<string | null>(null)
  const running = useRef(false)

  const go = useCallback((next: Form, keepEmail = true) => {
    setForm(next)
    setPassword('')
    setOtp('')
    if (!keepEmail) setEmail('')
    setNotice(null)
  }, [])

  const run = useCallback(async (operation: () => Promise<void>) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    try {
      await operation()
    } catch {
      setNotice({ text: 'ทำรายการบัญชีไม่สำเร็จ กรุณาลองใหม่', error: true })
    } finally {
      running.current = false
      setBusy(false)
    }
  }, [])

  const restore = useCallback(async () => {
    if (!auth.isConfigured()) return
    const reset = await recoveryAuth.restoreSession()
    if (reset.session) {
      setSession(null)
      setForm('reset')
      openAccount()
      return
    }
    if (reset.code === 'SESSION_EXPIRED') {
      go('login', false)
      openAccount()
      setNotice({ text: reset.message, error: true })
      return
    }
    const result = await auth.restoreSession()
    if (!result.ok) {
      setSession(null)
      clearPrivate()
      setNotice({ text: result.message, error: true })
      return
    }
    setSession(result.session ?? null)
  }, [clearPrivate, go, openAccount])

  useEffect(() => {
    const subscription = Linking.addEventListener('url', ({ url }) => {
      setLinks((pending) => [...pending, url])
    })
    void run(async () => {
      try {
        const initialUrl = await Linking.getInitialURL()
        if (initialUrl?.startsWith('airify-generationx:')) {
          setLinks((pending) => [initialUrl, ...pending])
        }
        await restore()
      } finally {
        setReady(true)
      }
    })
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void run(restore)
    })
    return () => {
      subscription.remove()
      appState.remove()
    }
  }, [restore, run])

  const expiresAt = session?.expiresAt
  useEffect(() => {
    if (!expiresAt) return
    const timer = setTimeout(
      () => {
        if (AppState.currentState === 'active') void run(restore)
      },
      Math.max(1000, expiresAt - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [expiresAt, restore, run])

  useEffect(() => {
    const url = links[0]
    if (!ready || busy || !url) return
    setLinks((pending) => pending.slice(1))
    if (lastLink.current === url) return
    openAccount()
    void run(async () => {
      const link = inspectLink(url)
      if (!link.ok) {
        setNotice({ text: link.message, error: true })
        return
      }
      const result = await (link.recovery ? recoveryAuth : auth).handleCallback(
        url,
      )
      if (!result.ok || !result.session) {
        setNotice({ text: result.message, error: true })
        return
      }
      lastLink.current = url
      clearPrivate()
      setEmail('')
      setPassword('')
      setOtp('')
      if (link.recovery) {
        setSession(null)
        setForm('reset')
        await auth.signOut()
      } else {
        await recoveryAuth.signOut()
        setForm('login')
        setSession(result.session)
        openArea()
      }
      setNotice({ text: result.message, error: false })
    })
  }, [busy, clearPrivate, links, openAccount, openArea, ready, run])

  function act(action: Action) {
    void run(async () => {
      if (action === 'restore') {
        setNotice(null)
        await restore()
        return
      }
      let result: AuthResult
      if (action === 'logout') {
        if (form === 'reset') await recoveryAuth.signOut()
        result = await auth.signOut()
        setSession(null)
        lastLink.current = null
        clearPrivate()
        go('login', false)
        openArea()
      } else if (action === 'resend') {
        result = await auth.resendConfirmation({
          email,
          redirectTo: confirmUrl,
        })
      } else if (form === 'signup') {
        result = await auth.signUp({ email, password, redirectTo: confirmUrl })
        if (result.ok && result.needsEmailConfirmation) go('confirm')
      } else if (form === 'confirm') {
        result = await auth.verifyEmail({ email, token: otp, type: 'signup' })
      } else if (form === 'forgot') {
        result = await auth.requestPasswordReset({
          email,
          redirectTo: recoveryUrl,
        })
        if (result.ok) go('login', false)
      } else if (form === 'reset') {
        result = await recoveryAuth.updatePassword({ newPassword: password })
        if (result.ok) {
          await recoveryAuth.signOut()
          clearPrivate()
          go('login', false)
        }
      } else {
        result = await auth.signIn({ email, password })
        if (result.code === 'EMAIL_NOT_CONFIRMED') go('confirm')
      }

      if (result.ok && result.session && form !== 'reset') {
        if (session?.user.id !== result.session.user.id) clearPrivate()
        setSession(result.session)
        go('login', false)
        openArea()
      }
      setNotice({ text: result.message, error: !result.ok })
    })
  }

  return {
    form,
    email,
    password,
    otp,
    session,
    notice,
    busy,
    go,
    act,
    setEmail,
    setPassword,
    setOtp,
  }
}
