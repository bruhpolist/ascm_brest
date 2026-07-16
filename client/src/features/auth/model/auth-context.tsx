import { useMemo, useState, type ReactNode } from 'react'
import type { User } from '../../../entities/user/model/types'
import { clearStoredUser, getStoredUser, storeUser } from '../lib/auth-storage'
import { AuthContext, type AuthContextValue } from './auth-store'

const dispatcherUser: User = {
  id: 'dispatcher-demo',
  firstName: 'Алексей',
  lastName: 'Иванов',
  position: 'Диспетчер',
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getStoredUser())

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      login: ({ login, password }) => {
        if (!login.trim() || !password.trim()) {
          return false
        }

        storeUser(dispatcherUser)
        setUser(dispatcherUser)
        return true
      },
      logout: () => {
        clearStoredUser()
        setUser(null)
      },
    }),
    [user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
