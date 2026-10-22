import { useRealtimeStatus } from '../../../shared/api/use-realtime-status'
import { Wifi, WifiOff } from 'lucide-react'
import type { MqttStatus } from '../api/mqtt'
import { displayReceivedTime } from '../model/message-view'

export function MqttConnectionStatus({ status, error, updatedAt }: { status?: MqttStatus; error: string | null; updatedAt: string | null }) {
  const realtimeStatus = useRealtimeStatus()
  const connected = status?.connected && status.subscribed
  return <>
    <div className="mqtt-connection" role="status">
      <span className={`mqtt-status ${connected && !error ? 'mqtt-status--online' : ''}`}>
        {connected && !error ? <Wifi size={17} aria-hidden="true" /> : <WifiOff size={17} aria-hidden="true" />}
        {error ? 'Данные API недоступны' : !status ? 'Загрузка…' : !status.enabled ? 'Сбор данных отключён' : connected ? 'Брокер подключён' : status.connected ? 'Ожидаем подписку' : 'Нет соединения с брокером'}
      </span>
      <span>Фильтр: <code>lora</code></span><span>{realtimeStatus === 'connected' ? 'Обновления в реальном времени' : realtimeStatus === 'connecting' ? 'Подключаем обновления…' : 'Обновления прерваны — восстанавливаем связь'}</span>
      <span>Проверено: {displayReceivedTime(updatedAt)}</span>
    </div>
    {(error || status?.lastError) && <div className="mqtt-alert" role="alert">{error ?? status?.lastError}{error && status ? ' Показаны ранее загруженные данные.' : ''}</div>}
  </>
}
