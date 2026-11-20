import { useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, Bus, ChevronLeft, ChevronRight, Download, ParkingCircle, RefreshCw, Route, Search, SlidersHorizontal, Zap } from 'lucide-react'
import { CustomSelect } from '../../../../../../shared/ui/custom-select'
import { transportPageSize, transportRoutes, transportVehicles, type TransportVehicle } from '../../model/transport-data'

const format = new Intl.NumberFormat('ru-RU')
type Filters = { garage: string; driver: string; status: string; route: string; station: string; from: string; to: string }
const emptyFilters: Filters = { garage: '', driver: '', status: 'all', route: 'all', station: 'all', from: '', to: '' }

export function TransportTab() {
  const [vehicles, setVehicles] = useState(transportVehicles)
  const [filters, setFilters] = useState(emptyFilters)
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState<{ field: 'garage' | 'route' | 'energy'; direction: number }>({ field: 'garage', direction: 0 })
  const [updatedAt, setUpdatedAt] = useState('')
  const change = (field: keyof Filters, value: string) => { setFilters(current => ({ ...current, [field]: value })); setPage(1) }
  const filtered = vehicles.filter(vehicle => vehicle.garage.includes(filters.garage.trim())
    && vehicle.driver.toLocaleLowerCase('ru').includes(filters.driver.trim().toLocaleLowerCase('ru'))
    && (filters.status === 'all' || vehicle.status === filters.status)
    && (filters.route === 'all' || vehicle.route === Number(filters.route))
    && (filters.station === 'all' || vehicle.station === Number(filters.station))
    && (!filters.from || vehicle.departure >= filters.from)
    && (!filters.to || vehicle.departure <= filters.to))
    .sort((a, b) => (Number(a[sort.field] ?? -1) - Number(b[sort.field] ?? -1)) * sort.direction)
  const pageCount = Math.max(1, Math.ceil(filtered.length / transportPageSize))
  const currentPage = Math.min(page, pageCount)
  const rows = filtered.slice((currentPage - 1) * transportPageSize, currentPage * transportPageSize)
  const online = vehicles.filter(vehicle => vehicle.status === 'line').length
  const energy = vehicles.reduce((sum, vehicle) => sum + (vehicle.energy ?? 0), 0)
  const hasFilters = Object.keys(emptyFilters).some(key => filters[key as keyof Filters] !== emptyFilters[key as keyof Filters])
  function exportData() {
    const csv = [['Гаражный номер', 'Маршрут', 'Водитель', 'Статус', 'Подстанция', 'Выход на линию', 'Возврат', 'Расход энергии, кВт·ч'], ...filtered.map(v => [v.garage, v.route, v.driver, v.status === 'line' ? 'На линии' : 'В парке', `ТП №${v.station}`, v.departure, v.arrival, v.energy ?? ''])]
      .map(row => row.map(cell => `"${String(cell).replaceAll('"', '""')}"`).join(';')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'Подвижный_состав.csv'; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  function sortBy(field: typeof sort.field) { setSort(current => ({ field, direction: current.field === field && current.direction === 1 ? -1 : 1 })); setPage(1) }
  return <section className="transport-tab" aria-labelledby="transport-title">
    <header className="transport-header"><div><h1 id="transport-title">Подвижный состав</h1><p>Управление подвижным составом <span className="transport-demo">Моковые данные</span></p></div><div className="transport-header__actions"><button className="statistics-button statistics-button--secondary" type="button" onClick={() => { setVehicles(transportVehicles.map(vehicle => ({ ...vehicle }))); setUpdatedAt(new Date().toLocaleTimeString('ru-RU', { timeZone: 'Europe/Minsk', hour: '2-digit', minute: '2-digit', second: '2-digit' })) }}><RefreshCw size={16} aria-hidden="true" />Обновить данные</button><button className="statistics-button statistics-button--secondary" type="button" onClick={exportData}><Download size={16} aria-hidden="true" />Экспорт CSV</button></div></header>
    <div className="transport-summary" aria-label="Сводка по всему парку">{[
      { label: 'Всего ТС', value: format.format(vehicles.length), icon: Bus },
      { label: 'На линии', value: format.format(online), icon: Route },
      { label: 'В парке', value: format.format(vehicles.length - online), icon: ParkingCircle },
      { label: 'Расход энергии', value: `${format.format(energy)} кВт·ч`, icon: Zap },
    ].map(({ label, value, icon: Icon }) => <div key={label}><span>{label}</span><strong>{value}</strong><Icon aria-hidden="true" size={22} strokeWidth={1.7} /></div>)}</div>
    <section className="transport-filters" aria-label="Фильтры подвижного состава"><div className="transport-filters__head"><h2><SlidersHorizontal size={16} aria-hidden="true" />Фильтры</h2>{hasFilters ? <button type="button" onClick={() => { setFilters(emptyFilters); setPage(1) }}>Сбросить</button> : null}</div>
      <div className="transport-filters__grid">
        <label>Гаражный номер<div className="transport-search"><Search size={16} aria-hidden="true" /><input value={filters.garage} onChange={e => change('garage', e.target.value)} placeholder="Например, 123" /></div></label>
        <label>Водитель<div className="transport-search"><Search size={16} aria-hidden="true" /><input value={filters.driver} onChange={e => change('driver', e.target.value)} placeholder="Фамилия или инициалы" /></div></label>
        <CustomSelect label="Статус" value={filters.status} onChange={value => change('status', value)} options={[{ value: 'all', label: 'Все статусы' }, { value: 'line', label: 'На линии' }, { value: 'park', label: 'В парке' }]} />
        <CustomSelect label="Маршрут" value={filters.route} onChange={value => change('route', value)} options={[{ value: 'all', label: 'Все маршруты' }, ...transportRoutes.map(route => ({ value: String(route), label: `№ ${route}` }))]} />
        <CustomSelect label="Подстанция" value={filters.station} onChange={value => change('station', value)} options={[{ value: 'all', label: 'Все подстанции' }, ...Array.from({ length: 8 }, (_, i) => ({ value: String(i + 1), label: `ТП №${i + 1}` }))]} />
        <label>Выход на линию с<input type="time" value={filters.from} onChange={e => change('from', e.target.value)} /></label>
        <label>Выход на линию до<input type="time" value={filters.to} onChange={e => change('to', e.target.value)} /></label>
      </div>
      {filters.from && filters.to && filters.from > filters.to ? <p role="alert" className="transport-time-error">Начало периода должно быть раньше окончания.</p> : null}
    </section>
    <div className="transport-table-heading"><h2>Транспортные средства <span>({filtered.length ? (currentPage - 1) * transportPageSize + 1 : 0}–{Math.min(currentPage * transportPageSize, filtered.length)} из {filtered.length})</span></h2><span role="status">{updatedAt ? `Обновлено в ${updatedAt} · Минск` : 'Демонстрационный парк'}</span></div>
    <p className="transport-table-hint">Все столбцы доступны при прокрутке таблицы по горизонтали →</p>
    <div className="transport-table-scroll" role="region" aria-label="Таблица транспортных средств, прокрутка по горизонтали" tabIndex={0}><table className="transport-table"><thead><tr><SortHeading sort={sort} onSort={sortBy} field="garage">Гаражный номер</SortHeading><SortHeading sort={sort} onSort={sortBy} field="route">Маршрут</SortHeading><th scope="col">Водитель</th><th scope="col">Статус</th><th scope="col">Подстанция</th><th scope="col">Выход на линию</th><th scope="col">Возврат</th><SortHeading sort={sort} onSort={sortBy} field="energy">Расход энергии</SortHeading></tr></thead><tbody>{rows.map((vehicle: TransportVehicle) => <tr key={vehicle.garage}><td><span className="transport-garage"><Bus size={16} aria-hidden="true" />{vehicle.garage}</span></td><td>№ {vehicle.route}</td><td>{vehicle.driver}</td><td><span className={`transport-status transport-status--${vehicle.status}`}><i aria-hidden="true" />{vehicle.status === 'line' ? 'На линии' : 'В парке'}</span></td><td>ТП №{vehicle.station}</td><td>{vehicle.departure}</td><td>{vehicle.arrival}</td><td className="transport-energy">{vehicle.energy === null ? '—' : `${format.format(vehicle.energy)} кВт·ч`}</td></tr>)}</tbody></table>{!rows.length ? <div className="transport-empty"><Search size={24} aria-hidden="true" /><strong>Транспортные средства не найдены</strong><p>Измените фильтры или сбросьте их, чтобы увидеть весь парк.</p><button type="button" onClick={() => { setFilters(emptyFilters); setPage(1) }}>Сбросить фильтры</button></div> : null}</div>
    <nav className="transport-pagination" aria-label="Страницы транспортных средств"><button aria-label="Предыдущая страница" type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={16} /></button>{Array.from({ length: pageCount }, (_, i) => <button key={i} aria-current={currentPage === i + 1 ? 'page' : undefined} aria-label={`Страница ${i + 1}`} type="button" onClick={() => setPage(i + 1)}>{i + 1}</button>)}<button aria-label="Следующая страница" type="button" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}><ChevronRight size={16} /></button></nav>
  </section>
}

function SortHeading({ field, children, sort, onSort }: {
  field: 'garage' | 'route' | 'energy'
  children: string
  sort: { field: 'garage' | 'route' | 'energy'; direction: number }
  onSort: (field: 'garage' | 'route' | 'energy') => void
}) {
  const Icon = sort.field === field && sort.direction ? sort.direction === 1 ? ArrowUp : ArrowDown : ArrowUpDown
  return <th scope="col" aria-sort={sort.field === field && sort.direction ? sort.direction === 1 ? 'ascending' : 'descending' : 'none'}><button type="button" onClick={() => onSort(field)}>{children}<Icon size={14} aria-hidden="true" /></button></th>
}
