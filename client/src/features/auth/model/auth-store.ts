import { createContext } from 'react'
import type { User } from '../../../entities/user/model/types'

type LoginPayload = {
  login: string
  password: string
}

export type AuthContextValue = {
  user: User | null
  isAuthenticated: boolean
  login: (payload: LoginPayload) => boolean
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
