import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { User } from '../../../entities/user/model/types'
import { apiFetch } from '../../../shared/api/http'
import { AuthContext, type AuthContextValue } from './auth-store'

type AuthResponse = {
  user: User
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isAuthLoading, setAuthLoading] = useState(true)

  useEffect(() => {
    apiFetch<AuthResponse>('/auth/me')
      .then((response) => setUser(response.user))
      .catch(() => setUser(null))
      .finally(() => setAuthLoading(false))
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isAuthLoading,
      login: async (payload) => {
        try {
          const response = await apiFetch<AuthResponse>('/auth/login', {
            method: 'POST',
            json: payload,
          })
          setUser(response.user)
          return true
        } catch {
          return false
        }
      },
      register: async (payload) => {
        try {
          const response = await apiFetch<AuthResponse>('/auth/register', {
            method: 'POST',
            json: payload,
          })
          setUser(response.user)
          return true
        } catch {
          return false
        }
      },
      logout: async () => {
        await apiFetch<void>('/auth/logout', { method: 'POST' }).catch(() => undefined)
        setUser(null)
      },
    }),
    [isAuthLoading, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
