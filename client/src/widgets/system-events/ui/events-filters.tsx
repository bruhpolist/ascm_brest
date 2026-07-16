import { figmaAssets } from '../../../shared/config/figma-assets'

type EventsFiltersProps = {
  query: string
  type: string
  setQuery: (value: string) => void
  setType: (value: string) => void
}

const compactFields = [
  { label: 'Период', value: 'За сегодня' },
  { label: 'Устройство', value: 'Все устройства' },
  { label: 'Пользователь', value: 'Все пользователи' },
] as const

export function EventsFilters({
  query,
  type,
  setQuery,
  setType,
}: EventsFiltersProps) {
  return (
    <section className="events-filters">
      <div className="events-filters__title">Фильтры и поиск</div>

      <div className="events-filters__grid">
        <label className="events-filters__field">
          <span>{compactFields[0].label}</span>
          <button className="events-filters__button" type="button">
            <span>{compactFields[0].value}</span>
            <img alt="" src={figmaAssets.filters.chevron} />
          </button>
        </label>

        <label className="events-filters__field">
          <span>Тип событий</span>
          <select
            className="events-filters__select"
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            <option value="Все">Все</option>
            <option value="Авария">Авария</option>
            <option value="Связь">Связь</option>
            <option value="Аутентификация">Аутентификация</option>
          </select>
        </label>

        {compactFields.slice(1).map((field) => (
          <label className="events-filters__field" key={field.label}>
            <span>{field.label}</span>
            <button className="events-filters__button" type="button">
              <span>{field.value}</span>
              <img alt="" src={figmaAssets.filters.chevron} />
            </button>
          </label>
        ))}
      </div>

      <label className="events-filters__search">
        <span>Поиск по тексту события</span>
        <div className="events-filters__search-input">
          <img alt="" src={figmaAssets.filters.search} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Введите текст для поиска..."
          />
        </div>
      </label>
    </section>
  )
}
