import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Pagination } from '../../../shared/ui/pagination'
import type { ManagedDevice } from '../model/devices'
import { DeviceStatusBadge } from './device-status-badge'

const columns = [
  ['station', 'Подстанция'], ['device', 'Устройство'], ['ipAddress', 'IP-адрес'],
  ['port', 'Порт'], ['protocol', 'Протокол'], ['availability', 'Статус доступности'],
  ['lastActivity', 'Последняя активность'],
] as const
type Column = typeof columns[number][0]
function value(device: ManagedDevice, key: Column) {
  if (key === 'station') return device.physicalAddress
  if (key === 'device') return device.substationName.replace(/^ТП\s*№\s*\d+\s*[·:—-]\s*/i, '')
  if (key === 'availability') return device.availability === 'online' ? 'Онлайн' : 'Офлайн'
  return device[key]
}
function sortValue(device: ManagedDevice, key: Column) {
  const text = value(device, key)
  if (key === 'lastActivity') {
    const match = text.match(/^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2})/)
    if (match) return `${match[3]}${match[2]}${match[1]}${match[4]}${match[5]}`
  }
  return text
}
export function DevicesTable({ devices }: { devices: ManagedDevice[] }) {
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState<{ key: Column; asc: boolean }>({ key: 'station', asc: true })
  const rows = useMemo(() => [...devices].sort((a, b) => sortValue(a, sort.key).localeCompare(sortValue(b, sort.key), 'ru', { numeric: true }) * (sort.asc ? 1 : -1)), [devices, sort])
  const pageSize = 10
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const currentPage = Math.min(page, pages)
  return (
    <div>
      <div className="w-full overflow-x-auto rounded-[10px] border border-[#e5e7eb] bg-white">
        <table className="devices-management-table">
          <colgroup>{columns.map(([key]) => <col key={key} className={`devices-col-${key}`} />)}</colgroup>
          <thead><tr>{columns.map(([key, label]) => (
            <th key={key} aria-sort={sort.key === key ? sort.asc ? 'ascending' : 'descending' : 'none'}>
              <div className="devices-management-table__heading"><span>{label}</span>
              <button aria-label={`Сортировать: ${label}`} type="button" onClick={() => {
                setSort({ key, asc: sort.key === key ? !sort.asc : true })
                setPage(1)
              }}>
                {sort.key === key ? sort.asc ? <ArrowUp size={16} aria-hidden="true" /> : <ArrowDown size={16} aria-hidden="true" /> : <ArrowUpDown size={16} aria-hidden="true" />}
              </button></div>
            </th>
          ))}</tr></thead>
          <tbody>{rows.slice((currentPage - 1) * pageSize, currentPage * pageSize).map((device) => <tr key={device.id}>{columns.map(([key]) => (
            <td key={key}>{key === 'availability' ? <DeviceStatusBadge availability={device.availability} /> : value(device, key)}</td>
          ))}</tr>)}</tbody>
        </table>
        {!rows.length ? <p className="p-4 text-sm text-gray-500">Устройства не найдены</p> : null}
      </div>
      <Pagination ariaLabel="Страницы списка устройств" currentPage={currentPage} onPageChange={setPage} pages={pages} totalCount={rows.length} />
    </div>
  )
}
