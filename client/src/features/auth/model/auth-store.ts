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
  login: (payload: LoginPayload) => Promise<boolean>
  register: (payload: RegisterPayload) => Promise<boolean>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
