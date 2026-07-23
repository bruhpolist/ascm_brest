import { createContext } from 'react'
import type { User } from '../../../entities/user/model/types'

type LoginPayload = {
  login: string
  password: string
}

type RegisterPayload = {
  fullName: string
  email: string
  password: string
}

export type AuthContextValue = {
  user: User | null
  isAuthenticated: boolean
  isAuthLoading: boolean
  sessionNotice: string
  clearSessionNotice: () => void
  login: (payload: LoginPayload) => Promise<
    | { success: true }
    | { success: false; blockedUntil?: string; message: string; reason?: string }
  >
  register: (payload: RegisterPayload) => Promise<{ success: true } | { success: false; message: string }>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
