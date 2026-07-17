export type ActiveSession = {
  id: string
  user: string
  ip: string
  startedAt: string
  client: string
}

export type ApiActiveSession = {
  id: string
  user: string
  ip: string
  createdAt: string
  client: string
}

export function mapActiveSession(session: ApiActiveSession): ActiveSession {
  return {
    id: session.id,
    user: session.user,
    ip: session.ip,
    startedAt: `с ${new Intl.DateTimeFormat('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(session.createdAt))}`,
    client: session.client,
  }
}
