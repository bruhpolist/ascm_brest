const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api'

type ApiFetchOptions = RequestInit & {
  json?: unknown
}

export async function apiFetch<T>(path: string, { json, headers, ...options }: ApiFetchOptions = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(json ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: json ? JSON.stringify(json) : options.body,
  })

  if (!response.ok) {
    const errorBody = (await response.json().catch(() => null)) as { message?: string } | null
    throw new Error(errorBody?.message ?? 'Ошибка запроса')
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}
