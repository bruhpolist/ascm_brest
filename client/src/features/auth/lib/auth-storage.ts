import type { User } from '../../../entities/user/model/types'

const STORAGE_KEY = 'ascm.auth.user'

export function getStoredUser(): User | null {
  const rawUser = localStorage.getItem(STORAGE_KEY)

  if (!rawUser) {
    return null
  }

  try {
    return JSON.parse(rawUser) as User
  } catch {
    localStorage.removeItem(STORAGE_KEY)
    return null
  }
}

export function storeUser(user: User) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
}

export function clearStoredUser() {
  localStorage.removeItem(STORAGE_KEY)
}
