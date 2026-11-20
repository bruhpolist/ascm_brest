import { FloatingMenu } from '../../../../../../shared/ui/floating-menu'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import { CalendarDays, ChevronDown, Clock3 } from 'lucide-react'
import { DatePickerCalendar } from '../../../../../../shared/ui/date-picker-calendar'
import { Modal } from '../../../../../../shared/ui/modal'
import { SearchableSelect } from '../../../../../../shared/ui/searchable-select'
import {
  repairEquipmentOptions,
  repairSubstationOptions,
  repairTypeOptions,
  type RepairPriority,
  type RepairTask,
} from '../../model/statistics-data'

type RepairFormModalProps = {
  isOpen: boolean
  onClose: () => void
  onSubmit: (repair: RepairTask) => Promise<void>
  prefill?: Partial<RepairTask> | null
  repair?: RepairTask | null
}

const priorities: RepairPriority[] = ['Критический', 'Высокий', 'Средний', 'Низкий']

const emptyRepair: RepairTask = {
  date: '',
  duration: '4 часа',
  equipment: '',
  id: '',
  impact: '',
  priority: 'Средний',
  reason: '',
  repairType: '',
  status: 'planned',
  substation: '',
  time: '',
  commentsCount: 0,
  executorName: null,
}

function getInitialForm(repair?: RepairTask | null, prefill?: Partial<RepairTask> | null) {
  if (repair) {
    return repair
  }

  return {
    ...emptyRepair,
    id: `repair-${Date.now()}`,
    ...prefill,
  }
}

function parseDateValue(value: string) {
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(value)

  if (!match) {
    return null
  }

  return new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]))
}

function isToday(value: string) {
  const date = parseDateValue(value)
  const now = new Date()

  return Boolean(
    date &&
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate(),
  )
}

function formatHour(hour: number) {
  return `${String(hour).padStart(2, '0')}:00`
}

function getMinimumStartHour(date: string) {
  if (!date || isToday(date)) {
    const now = new Date()
    return Math.min(24, now.getMinutes() === 0 ? now.getHours() + 1 : now.getHours() + 2)
  }

  return 0
}

function getStartOptions(date: string) {
  const minHour = getMinimumStartHour(date)
  return Array.from({ length: Math.max(0, 24 - minHour) }, (_, index) => formatHour(index + minHour))
}

function getEndOptions(startTime: string) {
  const startHour = Number(startTime.split(':')[0])

  if (Number.isNaN(startHour)) {
    return []
  }

  return Array.from({ length: Math.max(0, 24 - startHour) }, (_, index) => formatHour(startHour + index + 1))
}

export function RepairFormModal({ isOpen, onClose, onSubmit, prefill, repair }: RepairFormModalProps) {
  const [form, setForm] = useState<RepairTask>(() => getInitialForm(repair, prefill))
  const [isCalendarOpen, setCalendarOpen] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setSubmitting] = useState(false)
  const isEditMode = Boolean(repair)
  const startTime = form.time.split('-')[0] ?? ''
  const endTime = form.time.split('-')[1] ?? ''
  const startOptions = useMemo(() => getStartOptions(form.date), [form.date])
  const endOptions = useMemo(() => getEndOptions(startTime), [startTime])

  function updateForm(field: keyof RepairTask, value: string) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!form.substation || !form.equipment || !form.repairType || !form.date || !startTime || !endTime || !form.reason || !form.impact) {
      setError('Заполните все обязательные поля ремонта')
      return
    }

    if (Number(endTime.split(':')[0]) - Number(startTime.split(':')[0]) < 1) {
      setError('Минимальная длительность ремонта - 1 час')
      return
    }

    setError('')
    setSubmitting(true)

    try {
      await onSubmit(form)
      onClose()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Не удалось сохранить ремонт')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal className="repair-form-modal" isOpen={isOpen} onClose={onClose} title={isEditMode ? 'Редактирование ремонта' : 'Создание ремонта'}>
      <form className="repair-form" onSubmit={handleSubmit}>
        <div className="repair-form__main">
          <SearchableSelect
            label="Выбор ТП"
            onChange={(value) => updateForm('substation', value)}
            options={repairSubstationOptions}
            placeholder="Выбрать ТП"
            value={form.substation}
          />

          <SearchableSelect
            label="Оборудование для ремонта"
            onChange={(value) => updateForm('equipment', value)}
            options={repairEquipmentOptions}
            placeholder="Выбрать оборудование"
            value={form.equipment}
          />

          <SearchableSelect
            label="Тип ремонта"
            onChange={(value) => updateForm('repairType', value)}
            options={repairTypeOptions}
            placeholder="Выбрать тип"
            value={form.repairType}
          />

          <label className="repair-form__field repair-form__field--relative">
            <span>Дата начала</span>
            <button
              className={form.date ? 'repair-form__input repair-form__input--filled' : 'repair-form__input'}
              onClick={() => setCalendarOpen((current) => !current)}
              type="button"
            >
              <em>{form.date || 'Выбрать дату'}</em>
              <CalendarDays aria-hidden="true" size={18} strokeWidth={2} />
            </button>
            {isCalendarOpen ? (
              <DatePickerCalendar
                onChange={(value) => {
                  updateForm('date', value)
                  updateForm('time', '')
                  setCalendarOpen(false)
                }}
                value={form.date}
              />
            ) : null}
          </label>

          <label className="repair-form__field">
            <span>Время на ремонт</span>
            <div className="repair-form__time-row">
              <RepairTimeSelect
                onChange={(value) => {
                  updateForm('time', `${value}-`)
                }}
                options={startOptions}
                placeholder="--:--"
                value={startTime}
              />
              <RepairTimeSelect
                isDisabled={!startTime}
                onChange={(value) => {
                  updateForm('time', `${startTime}-${value}`)
                }}
                options={endOptions}
                placeholder="--:--"
                value={endTime}
              />
            </div>
          </label>

          <fieldset className="repair-form__priority">
            <legend>Приоритет</legend>
            {priorities.map((priority) => (
              <label key={priority}>
                <input
                  checked={form.priority === priority}
                  name="priority"
                  onChange={() => updateForm('priority', priority)}
                  type="radio"
                />
                <span>{priority}</span>
              </label>
            ))}
          </fieldset>

          <RepairTextarea
            label="Причина / Описание"
            onChange={(value) => updateForm('reason', value)}
            placeholder="Опишите причину и детали ремонта..."
            value={form.reason}
          />

          <RepairTextarea
            label="Влияние на систему"
            onChange={(value) => updateForm('impact', value)}
            placeholder="Опишите влияние проблемы на систему"
            value={form.impact}
          />
        </div>

        {error ? <p className="repair-form__error">{error}</p> : null}

        <div className="repair-form__actions">
          <button className="repair-form__button repair-form__button--secondary" onClick={onClose} type="button">
            Отмена
          </button>
          <button className="repair-form__button repair-form__button--primary" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Сохраняем...' : isEditMode ? 'Сохранить' : 'Запланировать'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

type RepairTimeSelectProps = {
  isDisabled?: boolean
  onChange: (value: string) => void
  options: string[]
  placeholder: string
  value: string
}

function RepairTimeSelect({ isDisabled = false, onChange, options, placeholder, value }: RepairTimeSelectProps) {
  const anchorRef = useRef<HTMLDivElement>(null)
  const [isOpen, setOpen] = useState(false)

  return (
    <div className="repair-time-select" ref={anchorRef}>
      <button
        className={value ? 'repair-form__input repair-form__input--filled' : 'repair-form__input'}
        disabled={isDisabled}
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <em>{value || placeholder}</em>
        <Clock3 aria-hidden="true" size={16} strokeWidth={2} />
        <ChevronDown aria-hidden="true" size={14} strokeWidth={2} />
      </button>

      {isOpen ? (
        <FloatingMenu open={isOpen} anchorRef={anchorRef} onClose={() => setOpen(false)} className="repair-time-select__menu" role="listbox" label={placeholder}>
          {options.map((option) => (
            <button
              className={option === value ? 'repair-time-select__option repair-time-select__option--active' : 'repair-time-select__option'}
              key={option}
              onPointerDown={(event) => {
                event.preventDefault()
                onChange(option)
                setOpen(false)
              }}
              type="button"
            >
              {option}
            </button>
          ))}
          {options.length === 0 ? <p>Нет доступного времени</p> : null}
        </FloatingMenu>
      ) : null}
    </div>
  )
}

type RepairTextareaProps = {
  label: string
  onChange: (value: string) => void
  placeholder: string
  value: string
}

function RepairTextarea({ label, onChange, placeholder, value }: RepairTextareaProps) {
  return (
    <label className="repair-form__field">
      <span>{label}</span>
      <textarea onChange={(event) => onChange(event.target.value)} placeholder={placeholder} value={value} />
    </label>
  )
}
