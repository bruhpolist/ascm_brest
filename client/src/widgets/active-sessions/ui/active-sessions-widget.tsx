import type { ActiveSession } from '../model/active-sessions'
import { ActiveSessionRow } from './active-session-row'

type ActiveSessionsWidgetProps = {
  onTerminateAll: () => void
  onTerminateSession: (id: string) => void
  sessions: ActiveSession[]
}

export function ActiveSessionsWidget({
  onTerminateAll,
  onTerminateSession,
  sessions,
}: ActiveSessionsWidgetProps) {
  return (
    <section className="active-sessions">
      <header className="active-sessions__header">
        <h2>Активные сессии</h2>
        <button className="active-sessions__end-all" onClick={onTerminateAll} type="button">
          Завершить все
        </button>
      </header>

      <div className="active-sessions__list">
        {sessions.map((session) => (
          <ActiveSessionRow
            key={session.id}
            onTerminate={() => onTerminateSession(session.id)}
            session={session}
          />
        ))}
      </div>
    </section>
  )
}
