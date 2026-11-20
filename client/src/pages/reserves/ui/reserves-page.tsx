import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../../features/auth/model/use-auth'
import { apiFetch } from '../../../shared/api/http'
import { PageContainer } from '../../../shared/ui/page-container'

type ReserveCategory = {
  description: string
  id: string
  label: string
  tables: string[]
}

type ReservePreset = {
  categoryIds: string[]
  description: string
  id: string
  label: string
}

type ReserveManifestItem = {
  categoryId?: string
  categoryLabel?: string
  name: string
  rows: number
}

type ReserveInfo = {
  categoryIds?: string[]
  categoryLabels?: string[]
  createdAt: string | null
  createdAtLabel: string
  directory?: string
  fileName: string
  manifest: ReserveManifestItem[]
  presetId?: string | null
  relativePath?: string
  sizeBytes: number
}

type ReservesStatus = {
  categories: ReserveCategory[]
  latest: ReserveInfo | null
  path: string
  presets: ReservePreset[]
  retention: string
  schedule: string
}

const CONSTRUCTOR_STORAGE_KEY = 'ascm:constructor:scheme:v1'

function getSavedConstructorScheme() {
  const savedScheme = localStorage.getItem(CONSTRUCTOR_STORAGE_KEY)

  if (!savedScheme) {
    return null
  }

  try {
    return JSON.parse(savedScheme) as unknown
  } catch {
    return null
  }
}

function formatBytes(value: number) {
  if (!Number.isFinite(value) || value <= 0) return '0 КБ'
  if (value < 1024 * 1024) return `${Math.ceil(value / 1024)} КБ`
  return `${(value / 1024 / 1024).toFixed(1)} МБ`
}

function getCategoryRows(manifest: ReserveManifestItem[], category: ReserveCategory) {
  return manifest
    .filter((item) => item.categoryId === category.id || category.tables.includes(item.name))
    .reduce((sum, item) => sum + item.rows, 0)
}

export function ReservesPage() {
  const { user } = useAuth()
  const canEdit = user?.position === 'Администратор' || user?.position === 'Инженер'
  const [status, setStatus] = useState<ReservesStatus | null>(null)
  const [selectedPresetId, setSelectedPresetId] = useState('basic')
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([])
  const [isLoading, setLoading] = useState(true)
  const [isCreating, setCreating] = useState(false)
  const [isChecking, setChecking] = useState(false)
  const [isApplying, setApplying] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const selectedCategories = useMemo(() => (
    status?.categories.filter((category) => selectedCategoryIds.includes(category.id)) ?? []
  ), [selectedCategoryIds, status?.categories])

  const selectedTablesCount = useMemo(() => (
    selectedCategories.reduce((sum, category) => sum + category.tables.length, 0)
  ), [selectedCategories])

  const loadStatus = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const nextStatus = await apiFetch<ReservesStatus>('/reserves/latest')
      const basicPreset = nextStatus.presets.find((preset) => preset.id === 'basic') ?? nextStatus.presets[0]
      setStatus(nextStatus)
      setSelectedPresetId((current) => current || basicPreset?.id || 'basic')
      setSelectedCategoryIds((current) => current.length > 0 ? current : basicPreset?.categoryIds ?? [])
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Не удалось загрузить настройки резервирования')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadStatus()
  }, [loadStatus])

  function selectPreset(preset: ReservePreset) {
    setSelectedPresetId(preset.id)
    setSelectedCategoryIds(preset.categoryIds)
    setMessage('')
  }

  function toggleCategory(categoryId: string) {
    setSelectedPresetId('custom')
    setSelectedCategoryIds((current) => (
      current.includes(categoryId)
        ? current.filter((id) => id !== categoryId)
        : [...current, categoryId]
    ))
  }

  async function createReserve() {
    setCreating(true)
    setMessage('')
    setError('')

    try {
      const reserve = await apiFetch<ReserveInfo>('/reserves', {
        method: 'POST',
        json: {
          categoryIds: selectedCategoryIds,
          clientPayload: {
            constructorScheme: selectedCategoryIds.includes('client-state') ? getSavedConstructorScheme() : null,
            savedAt: new Date().toISOString(),
            source: 'reserves-page',
          },
          presetId: selectedPresetId,
        },
      })

      setStatus((current) => current ? { ...current, latest: reserve } : current)
      setMessage(`Резервная копия создана: ${reserve.relativePath ?? reserve.fileName}`)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Не удалось создать резервную копию')
    } finally {
      setCreating(false)
    }
  }

  async function verifyRestore() {
    setChecking(true)
    setMessage('')
    setError('')

    try {
      const result = await apiFetch<{ message: string }>('/reserves/verify-restore', {
        method: 'POST',
      })

      setMessage(result.message)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Не удалось проверить восстановление')
    } finally {
      setChecking(false)
    }
  }

  async function applyLatestReserve() {
    if (!status?.latest) return

    const reserveName = status.latest.relativePath ?? status.latest.fileName
    const shouldApply = window.confirm(`Применить последний резерв "${reserveName}"? Текущие данные выбранных таблиц будут заменены данными из резервной копии.`)

    if (!shouldApply) return

    setApplying(true)
    setMessage('')
    setError('')

    try {
      const result = await apiFetch<{ message: string; clientPayload?: { constructorScheme?: unknown } }>('/reserves/apply-latest', {
        method: 'POST',
      })

      if (result.clientPayload && 'constructorScheme' in result.clientPayload) {
        if (result.clientPayload.constructorScheme === null) localStorage.removeItem(CONSTRUCTOR_STORAGE_KEY)
        else localStorage.setItem(CONSTRUCTOR_STORAGE_KEY, JSON.stringify(result.clientPayload.constructorScheme))
      }
      setMessage(result.message)
      await loadStatus()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Не удалось применить последний резерв')
    } finally {
      setApplying(false)
    }
  }

  return (
    <PageContainer className="reserves-page">
      <header className="reserves-header">
        <div>
          <span>ExtBel IoT Platform</span>
          <h1>Резервирование</h1>
          <p>Отдельная страница для создания резервных копий SCADA, аналитики, справочников, журналов и клиентских схем.</p>
        </div>
        <strong>{status?.latest ? 'Резерв активен' : 'Копий пока нет'}</strong>
      </header>

      {message ? <div className="reserves-alert reserves-alert--success">{message}</div> : null}
      {error ? <div className="reserves-alert reserves-alert--error">{error}</div> : null}
      {isLoading ? <div className="reserves-alert">Загрузка резервирования...</div> : null}

      <section className="reserves-summary" aria-label="Состояние резервирования">
        <article>
          <span>Последняя копия</span>
          <strong>{status?.latest?.createdAtLabel ?? 'Не создана'}</strong>
          <p>{status?.latest?.relativePath ?? status?.latest?.fileName ?? 'Создайте первую копию вручную'}</p>
        </article>
        <article>
          <span>Размер и состав</span>
          <strong>{formatBytes(status?.latest?.sizeBytes ?? 0)}</strong>
          <p>{status?.latest?.manifest.length ?? 0} таблиц в последнем снимке</p>
        </article>
        <article>
          <span>Расписание</span>
          <strong>{status?.schedule ?? 'Ежедневно в 03:00'}</strong>
          <p>Хранение: {status?.retention ?? '14 ежедневных и 4 недельных снимка'}</p>
        </article>
        <article>
          <span>Хранилище</span>
          <strong>{status?.latest?.directory ? `reserves/${status.latest.directory}` : 'Папка reserves'}</strong>
          <p>{status?.path ?? 'Путь будет определен после запроса к серверу'}</p>
        </article>
      </section>

      <section className="reserves-layout">
        <div className="reserves-panel">
          <div className="reserves-panel__head">
            <div>
              <span>Сценарий</span>
              <h2>Что резервируем</h2>
            </div>
            <p>{selectedCategories.length} категорий, {selectedTablesCount} таблиц</p>
          </div>

          <div className="reserves-presets" aria-label="Пресеты резервирования">
            {(status?.presets ?? []).map((preset) => (
              <button
                className={selectedPresetId === preset.id ? 'reserves-preset reserves-preset--active' : 'reserves-preset'}
                key={preset.id}
                onClick={() => selectPreset(preset)}
                type="button"
              >
                <strong>{preset.label}</strong>
                <span>{preset.description}</span>
              </button>
            ))}
          </div>

          <div className="reserves-categories" aria-label="Категории данных">
            {(status?.categories ?? []).map((category) => {
              const isSelected = selectedCategoryIds.includes(category.id)
              const rows = status?.latest ? getCategoryRows(status.latest.manifest, category) : 0

              return (
                <label className={isSelected ? 'reserves-category reserves-category--active' : 'reserves-category'} key={category.id}>
                  <input
                    checked={isSelected}
                    onChange={() => toggleCategory(category.id)}
                    type="checkbox"
                  />
                  <span>
                    <strong>{category.label}</strong>
                    <em>{category.description}</em>
                    <small>{category.tables.length > 0 ? category.tables.join(', ') : 'clientPayload'}</small>
                  </span>
                  <b>{rows}</b>
                </label>
              )
            })}
          </div>
        </div>

        <aside className="reserves-panel reserves-panel--side">
          <div className="reserves-panel__head">
            <div>
              <span>Действия</span>
              <h2>Создание и проверка</h2>
            </div>
          </div>
          <p className="reserves-side-copy">
            Базовый набор подходит для штатной эксплуатации. Полный снимок стоит делать перед обновлениями, миграциями и изменением схемы данных.
          </p>
          <div className="reserves-actions">
            <button disabled={!canEdit || isCreating || selectedCategoryIds.length === 0} onClick={createReserve} type="button">
              {isCreating ? 'Создание...' : 'Создать резервную копию'}
            </button>
            <button disabled={isChecking || !status?.latest} onClick={verifyRestore} type="button">
              {isChecking ? 'Проверка...' : 'Проверить восстановление'}
            </button>
            <button className="reserves-actions__danger" disabled={!canEdit || isApplying || !status?.latest} onClick={applyLatestReserve} type="button">
              {isApplying ? 'Применение...' : 'Применить последний резерв'}
            </button>
          </div>
        </aside>
      </section>

      <section className="reserves-panel" aria-label="Манифест последней копии">
        <div className="reserves-panel__head">
          <div>
            <span>Манифест</span>
            <h2>Последняя резервная копия</h2>
          </div>
          <p>{status?.latest?.categoryLabels?.join(', ') || 'Категории появятся после создания копии'}</p>
        </div>

        <div className="reserves-manifest">
          {(status?.latest?.manifest.length
            ? status.latest.manifest
            : [{ name: 'Ожидается первая резервная копия', rows: 0 }]
          ).map((item) => (
            <article key={`${item.categoryId ?? 'empty'}-${item.name}`}>
              <span>{item.categoryLabel ?? 'Нет данных'}</span>
              <strong>{item.name}</strong>
              <p>{item.rows} строк</p>
            </article>
          ))}
        </div>
      </section>
    </PageContainer>
  )
}
