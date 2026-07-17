import { getReadableDenialReason, statusLabels, type AuditLog, type AuditStatus } from '../model/logs'

type LogsTableProps = {
  logs: AuditLog[]
}

const statusClass: Record<AuditStatus, string> = {
  success: 'logs-status__badge--success',
  warning: 'logs-status__badge--warning',
  error: 'logs-status__badge--error',
}

const formatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

function LogStatus({ log }: { log: AuditLog }) {
  const denialReason = getReadableDenialReason(log)

  return (
    <div className="logs-status">
      <span className={`logs-status__badge ${statusClass[log.status]}`}>
        {statusLabels[log.status]}
      </span>
      {denialReason ? <span className="logs-status__reason">{denialReason}</span> : null}
    </div>
  )
}

export function LogsTable({ logs }: LogsTableProps) {
  return (
    <section className="overflow-x-auto rounded-lg border border-[#dfe5ee] bg-white">
      <div className="logs-table__header grid min-w-[1180px] grid-cols-[76px_210px_210px_220px_minmax(300px,1fr)_190px_150px] items-center bg-[#f1f4f8] px-[18px] py-[13px] text-[12px] font-medium leading-[17px] text-[#52627a]">
        <div>ID</div>
        <div>Время</div>
        <div>Пользователь</div>
        <div>Событие</div>
        <div>Объект</div>
        <div>IP-адрес</div>
        <div>Статус</div>
      </div>

      {logs.map((log) => (
        <div
          className="grid min-w-[1180px] grid-cols-[76px_210px_210px_220px_minmax(300px,1fr)_190px_150px] items-center border-t border-[#dfe5ee] px-[18px] py-[13px] text-[14px] leading-[18px] text-[#26364d]"
          key={log.id}
        >
          <div>{log.auditId}</div>
          <div className="logs-table__mono">{formatter.format(new Date(log.createdAt))}</div>
          <div>{log.user}</div>
          <div>{log.event}</div>
          <div className="pr-4">{log.object}</div>
          <div className="logs-table__mono">{log.ipAddress}</div>
          <LogStatus log={log} />
        </div>
      ))}

      {logs.length === 0 ? (
        <div className="flex min-h-[180px] items-center justify-center border-t border-[#dfe5ee] px-6 text-[14px] text-[#6f7b8f]">
          По выбранным фильтрам записей нет
        </div>
      ) : null}
    </section>
  )
}
