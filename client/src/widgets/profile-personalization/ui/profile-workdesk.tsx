import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Clock3, Wrench, CircleCheck } from 'lucide-react'
import { RepairDetailsModal, setRepairStatus } from '../../../modules/analytics'
import type { WorkspaceSettings } from '../../../shared/api/profile-settings'
import { useProfileRepairs, repairDateTime } from '../use-profile-repairs'

export function ProfileWorkdesk({
  settings,
}: {
  settings?: WorkspaceSettings
}) {
  const { items, setItems, loading, error, load } = useProfileRepairs()
  const [params, setParams] = useSearchParams()
  const [filter, setFilter] = useState<'active' | 'completed'>('active')
  const [query, setQuery] = useState('')
  const selected =
    items.find((item) => item.id === params.get('repairId')) ?? null
  const filtered = useMemo(
    () =>
      items
        .filter(
          (item) =>
            (filter === 'completed'
              ? item.status === 'completed'
              : item.status !== 'completed') &&
            [item.equipment, item.substation, item.repairType, item.reason]
              .join(' ')
              .toLocaleLowerCase('ru')
              .includes(query.toLocaleLowerCase('ru')),
        )
        .sort(
          (a, b) =>
            Number(b.status === 'in-progress') -
              Number(a.status === 'in-progress') ||
            repairDateTime(a.date, a.time) - repairDateTime(b.date, b.time),
        ),
    [items, filter, query],
  )
  const metrics = [
    {
      label: 'Запланировано',
      value: items.filter((i) => i.status === 'planned').length,
      icon: Clock3,
    },
    {
      label: 'В работе',
      value: items.filter((i) => i.status === 'in-progress').length,
      icon: Wrench,
    },
    {
      label: 'Завершено',
      value: items.filter((i) => i.status === 'completed').length,
      icon: CircleCheck,
    },
  ]
  useEffect(() => {
    if (params.get('repairId'))
      document
        .querySelector('.pc-content-heading')
        ?.scrollIntoView({ block: 'nearest' })
  }, [params])
  return (
    <div className="pc-stack">
      <div className="pc-metrics">
        {metrics.map((m) => (
          <article key={m.label}>
            <m.icon size={18} aria-hidden="true" />
            <span>{m.label}</span>
            <strong>{loading || error ? '—' : m.value}</strong>
          </article>
        ))}
      </div>
      <section className="pc-section">
        <header>
          <h2>Назначенные мне ремонты</h2>
          <p>
            Показаны работы, где вы указаны исполнителем. Откройте карточку для
            подробностей и комментариев.
          </p>
        </header>
        <div className="pc-section-body">
          <div className="pc-list-toolbar">
            <div className="pc-chips">
              {(
                [
                  { id: 'active', label: 'Активные' },
                  { id: 'completed', label: 'Завершённые' },
                ] as const
              ).map((f) => (
                <button
                  type="button"
                  key={f.id}
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <label className="pc-field pc-search">
              <span className="sr-only">Поиск моих ремонтов</span>
              <input
                type="search"
                placeholder="Оборудование или подстанция"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>
          {loading ? (
            <p role="status" className="pc-notice">
              Загружаем назначенные работы…
            </p>
          ) : null}
          {error ? (
            <div role="alert" className="pc-error">
              {error}
              <button
                type="button"
                className="pc-button"
                onClick={() => {
                  void load()
                }}
              >
                Повторить загрузку
              </button>
            </div>
          ) : null}
          {!loading && !error && !filtered.length ? (
            <div className="pc-empty">
              <Wrench size={24} />
              <h3>
                {query
                  ? 'Работы не найдены'
                  : filter === 'active'
                    ? 'Нет активных назначений'
                    : 'Нет завершённых ремонтов'}
              </h3>
              <p>
                {query
                  ? 'Измените запрос или выберите другой фильтр.'
                  : 'Назначенные вам ремонты появятся здесь автоматически.'}
              </p>
            </div>
          ) : null}
          <div className="pc-repair-list">
            {filtered.map((repair) => (
              <button
                type="button"
                key={repair.id}
                className="pc-repair-row"
                onClick={() =>
                  setParams({ section: 'day', repairId: repair.id })
                }
              >
                <div>
                  <strong>{repair.equipment}</strong>
                  <p>
                    {repair.repairType} · {repair.substation}
                  </p>
                  <small>
                    {repair.date} · {repair.time}
                  </small>
                </div>
                <span
                  className={
                    repair.status === 'in-progress'
                      ? 'pc-badge pc-badge-blue'
                      : 'pc-badge'
                  }
                >
                  {repair.status === 'in-progress'
                    ? 'В работе'
                    : repair.status === 'completed'
                      ? 'Завершён'
                      : 'Запланирован'}
                </span>
                <span className="pc-row-open">Подробнее</span>
              </button>
            ))}
          </div>
        </div>
      </section>
      <RepairDetailsModal
        isOpen={Boolean(selected)}
        repair={selected}
        onClose={() => setParams({ section: 'day' })}
        commentTemplate={settings?.repairsCommentTemplate}
        onCommentAdded={(id) =>
          setItems((current) =>
            current.map((i) =>
              i.id === id
                ? { ...i, commentsCount: (i.commentsCount ?? 0) + 1 }
                : i,
            ),
          )
        }
        onCompleteRepair={async (repair) => {
          const result = await setRepairStatus(repair, 'completed')
          setItems((current) =>
            current.map((i) => (i.id === result.id ? result : i)),
          )
        }}
        onTakeToWork={async (repair) => {
          const result = await setRepairStatus(repair, 'in-progress')
          setItems((current) =>
            current.map((item) => (item.id === result.id ? result : item)),
          )
        }}
        showTakeToWork
        allowAssignedStart
        showStatusActions
      />
    </div>
  )
}
