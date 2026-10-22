import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { User } from '../../../entities/user/model/types'
import { ApiError, apiFetch, connectRealtime, restartRealtime } from '../../../shared/api/http'
import { AuthContext, type AuthContextValue } from './auth-store'

type AuthResponse = {
  user: User
}

type SessionPolicy = {
  isIdleTimeoutEnabled: boolean
  timeoutMinutes: number
}

type LoginErrorBody = {
  blockedUntil?: string
  reason?: string
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isAuthLoading, setAuthLoading] = useState(true)
  const [sessionNotice, setSessionNotice] = useState('')

  const refreshAuth = useCallback(() => {
    return apiFetch<AuthResponse>('/auth/me')
      .then((response) => {
        setUser(response.user)
        return true
      })
      .catch(() => {
        setUser(null)
        return false
      })
  }, [])

  useEffect(() => {
    refreshAuth()
      .finally(() => setAuthLoading(false))
  }, [refreshAuth])

  const userId = user?.id
  useEffect(() => { restartRealtime() }, [userId])

  useEffect(() => connectRealtime((event) => {
    if (event.type === 'auth:changed') {
      const hadUser = Boolean(userId)
      refreshAuth().then((isStillAuthenticated) => {
        if (isStillAuthenticated) restartRealtime()
        if (hadUser && !isStillAuthenticated && event.reason === 'session_terminated_by_admin') {
          setSessionNotice('Вашу сессию завершил администратор')
        }
        if (hadUser && !isStillAuthenticated && event.reason === 'idle_timeout') {
          setSessionNotice('Сессия завершена из-за неактивности')
        }
        if (hadUser && !isStillAuthenticated && event.reason === 'account_blocked') {
          setSessionNotice('Ваш аккаунт заблокирован администратором')
        }
      })
    }
  }), [refreshAuth, userId])

  useEffect(() => {
    if (!user) {
      return undefined
    }

    let timeoutId: number | undefined
    let isDisposed = false
    let handleActivity: EventListener | null = null
    let lastHeartbeatAt = 0
    const activityEvents = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const

    function clearIdleTimer() {
      window.clearTimeout(timeoutId)
    }

    function armIdleTimer(timeoutMinutes: number) {
      clearIdleTimer()
      timeoutId = window.setTimeout(() => {
        apiFetch<void>('/auth/idle-timeout', { method: 'POST' }).catch(() => undefined)
        setUser(null)
        setSessionNotice('Сессия завершена из-за неактивности')
      }, timeoutMinutes * 60 * 1000)
    }

    apiFetch<SessionPolicy>('/auth/session-policy')
      .then((policy) => {
        if (isDisposed || !policy.isIdleTimeoutEnabled) {
          return
        }

        armIdleTimer(policy.timeoutMinutes)

        const heartbeatDelay = Math.min(60_000, Math.max(10_000, policy.timeoutMinutes * 30_000))
        const activityHandler: EventListener = () => {
          armIdleTimer(policy.timeoutMinutes)

          if (Date.now() - lastHeartbeatAt > heartbeatDelay) {
            lastHeartbeatAt = Date.now()
            refreshAuth()
          }
        }
        handleActivity = activityHandler
        activityEvents.forEach((eventName) => window.addEventListener(eventName, activityHandler, { passive: true }))
      })
      .catch(() => undefined)

    return () => {
      isDisposed = true
      clearIdleTimer()
      if (handleActivity) {
        const activityHandler = handleActivity
        activityEvents.forEach((eventName) => window.removeEventListener(eventName, activityHandler))
      }
    }
  }, [refreshAuth, user])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isAuthLoading,
      sessionNotice,
      clearSessionNotice: () => setSessionNotice(''),
      login: async (payload) => {
        try {
          const response = await apiFetch<AuthResponse>('/auth/login', {
            method: 'POST',
            json: payload,
          })
          setUser(response.user)
          setSessionNotice('')
          return { success: true }
        } catch (error) {
          const data = error instanceof ApiError ? error.data as LoginErrorBody | null : null

          return {
            blockedUntil: data?.blockedUntil,
            success: false,
            message: error instanceof Error ? error.message : 'Не удалось войти',
            reason: data?.reason,
          }
        }
      },
      register: async (payload) => {
        try {
          const response = await apiFetch<AuthResponse>('/auth/register', {
            method: 'POST',
            json: payload,
          })
          setUser(response.user)
          setSessionNotice('')
          return { success: true }
        } catch (error) {
          return {
            success: false,
            message: error instanceof Error ? error.message : 'Не удалось зарегистрировать пользователя',
          }
        }
      },
      logout: async () => {
        await apiFetch<void>('/auth/logout', { method: 'POST' }).catch(() => undefined)
        setUser(null)
        setSessionNotice('')
      },
    }),
    [isAuthLoading, sessionNotice, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
