import type { ActiveSession } from '../model/active-sessions'

type ActiveSessionRowProps = {
  onTerminate?: () => void
  session: ActiveSession
}

export function ActiveSessionRow({ onTerminate, session }: ActiveSessionRowProps) {
  return (
    <div className="active-session-row">
      <div className="active-session-row__meta">
        <strong>{session.user}</strong>
        <div>
          <code>{session.ip}</code>
          <span>{session.startedAt}</span>
          <span>{session.client}</span>
        </div>
      </div>

      <button className="active-session-row__button" onClick={onTerminate} type="button">
        Завершить
      </button>
    </div>
  )
}
