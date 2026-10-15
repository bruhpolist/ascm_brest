import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { Bell, BriefcaseBusiness, CalendarDays, Camera, Check, ChevronDown, Clock3, Download, FolderHeart, LockKeyhole, Plus, Save, ShieldCheck, Siren, Star, UserRound, Wrench, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import {
  accessModules,
  permissionActions,
  type AccessModule,
  type PermissionAction,
  type RoleName,
} from '../../../entities/role/model/roles'
import { useAuth } from '../../../features/auth/model/use-auth'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
import { defaultWorkspaceSettings, getWorkspaceSettings, type WorkspaceSettings } from '../../../shared/api/profile-settings'
import { exportRowsToCsv, exportRowsToExcel, type ExportRow } from '../../../shared/lib/export-table'
import { appRoutes } from '../../../shared/config/routes'
import { ExportFormatModal, type ExportFormat } from '../../../shared/ui/export-format-modal'
import { PageContainer } from '../../../shared/ui/page-container'
import { ProfileSmartFeed } from '../../../widgets/profile-personalization/ui/profile-smart-feed'
import { ProfileWorkCalendar } from '../../../widgets/profile-personalization/ui/profile-work-calendar'
import { ProfileWorkdesk } from '../../../widgets/profile-personalization/ui/profile-workdesk'

type ProfileResponse = {
  avatarUrl: string | null
  email: string
  fullName: string
  permissions: Partial<Record<AccessModule, PermissionAction[]>> & { all?: boolean }
  roleDescription: string
  roleName: RoleName
}

type ProfileUpdateResponse = {
  user: {
    avatarUrl?: string | null
    email: string
    firstName: string
    id: string
    lastName: string
    position: string
  }
}

type FeedbackMessage = {
  text: string
  tone: 'error' | 'success'
}

type NotificationSettings = {
  alarmPriorities: string[]
  channelInApp: boolean
  enabled: boolean
  notifyAlarmUpdates: boolean
  notifyAssignedRepairs: boolean
  notifyAuditDeviceActions: boolean
  notifyNewAlarms: boolean
  notifyRepairComments: boolean
  notifyRepairStatusChanges: boolean
  quietHoursEnabled: boolean
  quietHoursEnd: string
  quietHoursStart: string
  subscribedAlarmIds: string[]
  subscribedDeviceIds: string[]
}

type RepairTask = {
  commentsCount?: number
  date: string
  duration: string
  equipment: string
  executorName?: string | null
  id: string
  impact: string
  priority: string
  reason: string
  repairType: string
  status: 'planned' | 'in-progress' | 'completed'
  substation: string
  time: string
}

type ProfileTab = 'repairs' | 'settings' | 'favorites' | 'role'
type ProfileMainTab = 'profile-settings' | 'workdesk' | 'smart-feed' | 'work-calendar'
type SettingsTab = 'notifications' | 'shift' | 'repairs' | 'alarms'
type PersonalRepairsTab = 'active' | 'completed'

type CropDragState = {
  pointerId: number
  startX: number
  startY: number
  x: number
  y: number
}

const cropViewportSize = 280
const alarmPriorityOptions = ['Критичная', 'Высокая', 'Средняя', 'Низкая']
const alarmNotificationToggles: Array<[keyof NotificationSettings, string]> = [
  ['notifyNewAlarms', 'Новые аварии'],
  ['notifyAlarmUpdates', 'Изменения истории аварий'],
]
const repairNotificationToggles: Array<[keyof NotificationSettings, string]> = [
  ['notifyAssignedRepairs', 'Ремонты, где я исполнитель'],
  ['notifyRepairComments', 'Комментарии к ремонтам'],
  ['notifyRepairStatusChanges', 'Изменение статуса ремонта'],
]
const deviceNotificationToggles: Array<[keyof NotificationSettings, string]> = [
  ['notifyAuditDeviceActions', 'Аудит переключений устройств'],
]
const settingsTabs: Array<{ icon: typeof Bell; id: SettingsTab; label: string }> = [
  { icon: Bell, id: 'notifications', label: 'Уведомления' },
  { icon: BriefcaseBusiness, id: 'shift', label: 'Рабочая смена' },
  { icon: Wrench, id: 'repairs', label: 'Ремонты' },
  { icon: Siren, id: 'alarms', label: 'Аварии' },
]
const profileTabs: Array<{ icon: typeof Wrench; id: ProfileTab; label: string }> = [
  { icon: Wrench, id: 'repairs', label: 'Мои ремонты' },
  { icon: Bell, id: 'settings', label: 'Настройки' },
  { icon: FolderHeart, id: 'favorites', label: 'Избранное' },
  { icon: ShieldCheck, id: 'role', label: 'Роль' },
]
const profileMainTabs: Array<{ id: ProfileMainTab; label: string }> = [
  { id: 'profile-settings', label: 'Профиль и настройки' },
  { id: 'workdesk', label: 'Рабочий пульт' },
  { id: 'smart-feed', label: 'Умная лента' },
  { id: 'work-calendar', label: 'Мини-календарь' },
]
const personalRepairsTabs: Array<{ id: PersonalRepairsTab; label: string }> = [
  { id: 'active', label: 'В работе' },
  { id: 'completed', label: 'Завершенные' },
]
const repairNotifyBeforeOptions = [
  { label: '10 минут', value: '10' },
  { label: '20 минут', value: '20' },
  { label: '30 минут', value: '30' },
]
const repairNotificationScopeOptions = [
  { label: 'Все ремонты', value: 'all' },
  { label: 'Мои ремонты', value: 'mine' },
]
const weekDays = [
  { id: 1, label: 'Пн' },
  { id: 2, label: 'Вт' },
  { id: 3, label: 'Ср' },
  { id: 4, label: 'Чт' },
  { id: 5, label: 'Пт' },
  { id: 6, label: 'Сб' },
  { id: 7, label: 'Вс' },
]

const defaultNotificationSettings: NotificationSettings = {
  alarmPriorities: ['Критичная', 'Высокая'],
  channelInApp: true,
  enabled: true,
  notifyAlarmUpdates: true,
  notifyAssignedRepairs: true,
  notifyAuditDeviceActions: false,
  notifyNewAlarms: true,
  notifyRepairComments: true,
  notifyRepairStatusChanges: true,
  quietHoursEnabled: false,
  quietHoursEnd: '07:00',
  quietHoursStart: '22:00',
  subscribedAlarmIds: [],
  subscribedDeviceIds: [],
}

const notificationRolePresets: Record<RoleName, { description: string; settings: NotificationSettings }> = {
  Администратор: {
    description: 'Все критичные события, аудит устройств и изменения ремонтов.',
    settings: {
      ...defaultNotificationSettings,
      alarmPriorities: ['Критичная', 'Высокая', 'Средняя', 'Низкая'],
      notifyAuditDeviceActions: true,
    },
  },
  Диспетчер: {
    description: 'Аварии всех рабочих приоритетов и оперативные статусы ремонтов.',
    settings: {
      ...defaultNotificationSettings,
      alarmPriorities: ['Критичная', 'Высокая', 'Средняя'],
      notifyAuditDeviceActions: true,
      notifyRepairComments: false,
    },
  },
  Инженер: {
    description: 'Назначенные ремонты, комментарии и критичные аварии.',
    settings: {
      ...defaultNotificationSettings,
      alarmPriorities: ['Критичная', 'Высокая'],
      notifyAlarmUpdates: false,
      notifyAuditDeviceActions: true,
      notifyNewAlarms: true,
    },
  },
  Наблюдатель: {
    description: 'Только аварии высокого уровня без ремонтных и audit-событий.',
    settings: {
      ...defaultNotificationSettings,
      alarmPriorities: ['Критичная', 'Высокая'],
      notifyAlarmUpdates: true,
      notifyAssignedRepairs: false,
      notifyAuditDeviceActions: false,
      notifyRepairComments: false,
      notifyRepairStatusChanges: false,
    },
  },
  'Не определено': {
    description: 'Минимальный набор до назначения роли.',
    settings: {
      ...defaultNotificationSettings,
      alarmPriorities: ['Критичная'],
      notifyAlarmUpdates: false,
      notifyAssignedRepairs: false,
      notifyAuditDeviceActions: false,
      notifyRepairComments: false,
      notifyRepairStatusChanges: false,
    },
  },
}

const favoriteSectionPaths = ['/', '/alarms', '/statistics', '/devices', '/logging']
const favoriteDevices = [
  { name: 'ЛВ 4', meta: 'ТП №2 • предупреждение' },
  { name: 'А 1', meta: 'ТП №1 • онлайн' },
  { name: 'ЛВ 8', meta: 'ТП №5 • оффлайн' },
]
const favoriteSubstations = [
  { name: 'ТП №2', meta: 'Высокая нагрузка' },
  { name: 'ТП №1', meta: 'Норма' },
  { name: 'ТП №5', meta: 'Требует внимания' },
]

function ProfileSelect<Value extends string>({
  label,
  onChange,
  options,
  value,
}: {
  label: string
  onChange: (value: Value) => void
  options: Array<{ label: string; value: Value }>
  value: Value
}) {
  const [isOpen, setOpen] = useState(false)
  const rootRef = useRef<HTMLLabelElement | null>(null)
  const selectedOption = options.find((option) => option.value === value)

  useEffect(() => {
    if (!isOpen) return undefined

    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    window.addEventListener('pointerdown', handlePointerDown)
    return () => window.removeEventListener('pointerdown', handlePointerDown)
  }, [isOpen])

  return (
    <label className="relative grid gap-1.5 text-[13px] font-medium text-[#374151]" ref={rootRef}>
      {label}
      <button
        aria-expanded={isOpen}
        className="flex h-10 items-center justify-between gap-3 rounded-md border border-[#e5e7eb] bg-white px-3 text-left text-[14px] text-[#111827]"
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <span>{selectedOption?.label ?? value}</span>
        <ChevronDown size={16} className="text-[#6b7280]" />
      </button>
      {isOpen ? (
        <div className="absolute left-0 right-0 top-[64px] z-20 overflow-hidden rounded-md border border-[#e5e7eb] bg-white shadow-lg">
          {options.map((option) => (
            <button
              className={`block w-full px-3 py-2 text-left text-[14px] ${option.value === value ? 'bg-[#f3f4f6] text-[#111827]' : 'text-[#374151]'}`}
              key={option.value}
              onClick={() => {
                onChange(option.value)
                setOpen(false)
              }}
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
    </label>
  )
}

function getInitials(fullName: string) {
  return fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
}

const logExportDateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  month: '2-digit',
  second: '2-digit',
  year: 'numeric',
})

export function ProfilePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [profile, setProfile] = useState<ProfileResponse | null>(null)
  const [fullName, setFullName] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [profileMessage, setProfileMessage] = useState<FeedbackMessage | null>(null)
  const [passwordMessage, setPasswordMessage] = useState<FeedbackMessage | null>(null)
  const [notificationMessage, setNotificationMessage] = useState<FeedbackMessage | null>(null)
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(defaultNotificationSettings)
  const [mainTab, setMainTab] = useState<ProfileMainTab>('profile-settings')
  const [profileTab, setProfileTab] = useState<ProfileTab>('repairs')
  const [isExportModalOpen, setExportModalOpen] = useState(false)
  const [personalRepairsTab, setPersonalRepairsTab] = useState<PersonalRepairsTab>('active')
  const [profileRepairs, setProfileRepairs] = useState<RepairTask[]>([])
  const [profileRepairsError, setProfileRepairsError] = useState('')
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('notifications')
  const [workspaceMessage, setWorkspaceMessage] = useState<FeedbackMessage | null>(null)
  const [workspaceSettings, setWorkspaceSettings] = useState<WorkspaceSettings>(defaultWorkspaceSettings)
  const [currentPassword, setCurrentPassword] = useState('')
  const [cropImageUrl, setCropImageUrl] = useState<string | null>(null)
  const [cropImageSize, setCropImageSize] = useState<{ height: number; width: number } | null>(null)
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 })
  const [cropScale, setCropScale] = useState(1)
  const [newPassword, setNewPassword] = useState('')
  const cropDragRef = useRef<CropDragState | null>(null)
  const cropImageRef = useRef<HTMLImageElement | null>(null)

  const loadProfileRepairs = useCallback(() => {
    return apiFetch<RepairTask[]>('/profile/repairs')
      .then((items) => {
        setProfileRepairs(items)
        setProfileRepairsError('')
      })
      .catch((error) => {
        setProfileRepairsError(error instanceof Error ? error.message : 'Не удалось загрузить ремонты')
      })
  }, [])

  useEffect(() => () => {
    if (cropImageUrl) {
      URL.revokeObjectURL(cropImageUrl)
    }
  }, [cropImageUrl])

  useEffect(() => {
    apiFetch<ProfileResponse>('/profile')
      .then((data) => {
        setProfile(data)
        setFullName(data.fullName)
        setAvatarUrl(data.avatarUrl)
      })
      .catch(() => undefined)

    apiFetch<NotificationSettings>('/profile/notification-settings')
      .then(setNotificationSettings)
      .catch(() => undefined)

    getWorkspaceSettings()
      .then(setWorkspaceSettings)
      .catch(() => undefined)

    void loadProfileRepairs()
  }, [loadProfileRepairs])

  useEffect(() => connectRealtime((event) => {
    if (event.type === 'repairs:changed') {
      void loadProfileRepairs()
    }
  }), [loadProfileRepairs])

  const permissions = useMemo(() => {
    if (!profile) return {}
    if (profile.permissions.all) {
      return Object.fromEntries(
        accessModules.map((module) => [module, permissionActions.map((action) => action.id)]),
      ) as Partial<Record<AccessModule, PermissionAction[]>>
    }

    return profile.permissions
  }, [profile])

  const filteredProfileRepairs = useMemo(
    () => profileRepairs.filter((repair) => (
      personalRepairsTab === 'completed' ? repair.status === 'completed' : repair.status !== 'completed'
    )),
    [personalRepairsTab, profileRepairs],
  )

  function handleCreateRepairQuickAction() {
    navigate('/statistics?tab=repairs&action=create-repair')
  }

  function handleOpenAlarmsQuickAction() {
    navigate('/alarms')
  }

  function handleExportLogsQuickAction(format: ExportFormat) {
    type LogsResponse = {
      items: Array<{
        auditId?: number
        createdAt?: string
        event?: string
        ipAddress?: string
        object?: string
        status?: string
        user?: string
      }>
    }

    apiFetch<LogsResponse>('/logs?scope=auth&limit=100&page=1')
      .then((response) => {
        const rows: ExportRow[] = response.items.map((log) => ({
          ID: log.auditId ?? '',
          Время: log.createdAt ? logExportDateFormatter.format(new Date(log.createdAt)) : '',
          Пользователь: log.user ?? '',
          Событие: log.event ?? '',
          Объект: log.object ?? '',
          'IP-адрес': log.ipAddress ?? '',
          Статус: log.status ?? '',
        }))
        if (format === 'excel') {
          exportRowsToExcel('auth-logs.xls', rows)
          return
        }

        exportRowsToCsv('auth-logs.csv', rows)
      })
      .catch(() => undefined)
  }

  function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    if (file.size > 2 * 1024 * 1024) {
      setProfileMessage({ text: 'Размер аватара не должен превышать 2 МБ', tone: 'error' })
      event.target.value = ''
      return
    }

    if (cropImageUrl) {
      URL.revokeObjectURL(cropImageUrl)
    }

    setCropOffset({ x: 0, y: 0 })
    setCropImageSize(null)
    setCropScale(1)
    setCropImageUrl(URL.createObjectURL(file))
    setProfileMessage(null)
    event.target.value = ''
  }

  function handleCropPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId)
    cropDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: cropOffset.x,
      y: cropOffset.y,
    }
  }

  function handleCropPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const dragState = cropDragRef.current
    if (!dragState || dragState.pointerId !== event.pointerId) return

    setCropOffset({
      x: dragState.x + event.clientX - dragState.startX,
      y: dragState.y + event.clientY - dragState.startY,
    })
  }

  function handleCropPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (cropDragRef.current?.pointerId === event.pointerId) {
      cropDragRef.current = null
    }
  }

  function closeCropEditor() {
    if (cropImageUrl) {
      URL.revokeObjectURL(cropImageUrl)
    }

    setCropImageUrl(null)
  }

  function applyAvatarCrop() {
    const image = cropImageRef.current
    if (!image || !cropImageSize) return

    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 512

    const context = canvas.getContext('2d')
    if (!context) return

    const baseScale = Math.max(
      cropViewportSize / cropImageSize.width,
      cropViewportSize / cropImageSize.height,
    )
    const renderedWidth = cropImageSize.width * baseScale * cropScale
    const renderedHeight = cropImageSize.height * baseScale * cropScale
    const renderedX = (cropViewportSize - renderedWidth) / 2 + cropOffset.x
    const renderedY = (cropViewportSize - renderedHeight) / 2 + cropOffset.y
    const sourceX = Math.max(0, -renderedX / (baseScale * cropScale))
    const sourceY = Math.max(0, -renderedY / (baseScale * cropScale))
    const sourceSize = cropViewportSize / (baseScale * cropScale)

    context.drawImage(
      image,
      sourceX,
      sourceY,
      Math.min(sourceSize, cropImageSize.width - sourceX),
      Math.min(sourceSize, cropImageSize.height - sourceY),
      0,
      0,
      512,
      512,
    )

    setAvatarUrl(canvas.toDataURL('image/jpeg', 0.86))
    setProfileMessage(null)
    closeCropEditor()
  }

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setProfileMessage(null)

    try {
      const response = await apiFetch<ProfileUpdateResponse>('/profile', {
        method: 'PATCH',
        json: { avatarUrl, fullName },
      })
      setProfile((current) => current ? { ...current, avatarUrl: response.user.avatarUrl ?? null, fullName } : current)
      setProfileMessage({ text: 'Профиль обновлен', tone: 'success' })
    } catch (error) {
      setProfileMessage({
        text: error instanceof Error ? error.message : 'Не удалось обновить профиль',
        tone: 'error',
      })
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPasswordMessage(null)

    try {
      await apiFetch('/profile/password', {
        method: 'PATCH',
        json: { currentPassword, newPassword },
      })
      setCurrentPassword('')
      setNewPassword('')
      setPasswordMessage({ text: 'Пароль изменен', tone: 'success' })
    } catch (error) {
      setPasswordMessage({
        text: error instanceof Error ? error.message : 'Не удалось изменить пароль',
        tone: 'error',
      })
    }
  }

  function updateNotificationSetting<Key extends keyof NotificationSettings>(
    key: Key,
    value: NotificationSettings[Key],
  ) {
    setNotificationSettings((current) => ({ ...current, [key]: value }))
    setNotificationMessage(null)
  }

  function toggleAlarmPriority(priority: string) {
    setNotificationSettings((current) => {
      const hasPriority = current.alarmPriorities.includes(priority)
      const alarmPriorities = hasPriority
        ? current.alarmPriorities.filter((item) => item !== priority)
        : [...current.alarmPriorities, priority]

      return {
        ...current,
        alarmPriorities: alarmPriorities.length > 0 ? alarmPriorities : current.alarmPriorities,
      }
    })
    setNotificationMessage(null)
  }

  function updateWorkspaceSetting<Key extends keyof WorkspaceSettings>(
    key: Key,
    value: WorkspaceSettings[Key],
  ) {
    setWorkspaceSettings((current) => ({ ...current, [key]: value }))
    setWorkspaceMessage(null)
  }

  function toggleShiftPriority(priority: string) {
    setWorkspaceSettings((current) => {
      const hasPriority = current.shiftEventPriorities.includes(priority)
      const shiftEventPriorities = hasPriority
        ? current.shiftEventPriorities.filter((item) => item !== priority)
        : [...current.shiftEventPriorities, priority]

      return {
        ...current,
        shiftEventPriorities: shiftEventPriorities.length > 0 ? shiftEventPriorities : current.shiftEventPriorities,
      }
    })
    setWorkspaceMessage(null)
  }

  function toggleWorkDay(day: number) {
    setWorkspaceSettings((current) => {
      const hasDay = current.workDays.includes(day)
      const workDays = hasDay
        ? current.workDays.filter((item) => item !== day)
        : [...current.workDays, day].sort((left, right) => left - right)

      return { ...current, workDays: workDays.length > 0 ? workDays : current.workDays }
    })
    setWorkspaceMessage(null)
  }

  function applyNotificationRolePreset(roleName: RoleName) {
    setNotificationSettings(notificationRolePresets[roleName].settings)
    setNotificationMessage({ text: `Применен пресет роли: ${roleName}`, tone: 'success' })
  }

  async function handleNotificationSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotificationMessage(null)

    try {
      const response = await apiFetch<NotificationSettings>('/profile/notification-settings', {
        method: 'PUT',
        json: notificationSettings,
      })
      setNotificationSettings(response)
      setNotificationMessage({ text: 'Настройки уведомлений сохранены', tone: 'success' })
    } catch (error) {
      setNotificationMessage({
        text: error instanceof Error ? error.message : 'Не удалось сохранить настройки уведомлений',
        tone: 'error',
      })
    }
  }

  async function handleWorkspaceSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setWorkspaceMessage(null)

    try {
      const response = await apiFetch<WorkspaceSettings>('/profile/workspace-settings', {
        method: 'PUT',
        json: workspaceSettings,
      })
      setWorkspaceSettings(response)
      setWorkspaceMessage({ text: 'Настройки сохранены', tone: 'success' })
    } catch (error) {
      setWorkspaceMessage({
        text: error instanceof Error ? error.message : 'Не удалось сохранить настройки',
        tone: 'error',
      })
    }
  }

  const displayedFullName = fullName || [user?.firstName, user?.lastName].filter(Boolean).join(' ')
  const initials = getInitials(displayedFullName)
  const cropBaseScale = cropImageSize
    ? Math.max(cropViewportSize / cropImageSize.width, cropViewportSize / cropImageSize.height)
    : 1
  const cropPreviewSize = cropImageSize
    ? {
        height: cropImageSize.height * cropBaseScale,
        width: cropImageSize.width * cropBaseScale,
      }
    : null

  return (
    <PageContainer>
      <div className="grid gap-6">
        <header>
          <h1 className="m-0 text-[30px] font-semibold leading-9 text-[#111827]">Личный кабинет</h1>
          <p className="m-0 pt-1 text-[14px] leading-5 text-[#6b7280]">
            Профиль пользователя, пароль и возможности текущей роли
          </p>
        </header>

        <div className="flex flex-wrap gap-2 border-b border-[#e5e7eb] pb-3">
          {profileMainTabs.map((tab) => (
            <button
              className={`inline-flex h-10 items-center rounded-md border px-4 text-[14px] font-medium ${
                mainTab === tab.id ? 'border-[#111827] bg-[#111827] text-white' : 'border-[#d1d5db] bg-white text-[#374151]'
              }`}
              key={tab.id}
              onClick={() => setMainTab(tab.id)}
              type="button"
            >
              {tab.label}
            </button>
          ))}
        </div>

        {mainTab === 'profile-settings' ? (
        <div className="grid grid-cols-[minmax(0,420px)_minmax(0,1fr)] gap-6 max-[1080px]:grid-cols-1">
          <section className="rounded-lg border border-[#e5e7eb] bg-white p-6">
            <form className="grid gap-5" onSubmit={handleProfileSubmit}>
              <div className="flex items-center gap-4">
                <div className="grid h-20 w-20 place-items-center overflow-hidden rounded-full bg-[#111827] text-[24px] font-semibold text-white">
                  {avatarUrl ? <img alt="" className="h-full w-full object-cover" src={avatarUrl} /> : initials}
                </div>
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border border-[#d1d5db] bg-white px-3 text-[14px] font-medium text-[#374151]">
                  <Camera size={16} />
                  Сменить аватар
                  <input accept="image/*" className="sr-only" onChange={handleAvatarChange} type="file" />
                </label>
              </div>

              <label className="grid gap-1.5 text-[14px] font-medium text-[#111827]">
                <span>Имя</span>
                <div className="flex h-10 items-center gap-2 rounded-md border border-[#e5e7eb] px-3">
                  <UserRound size={16} className="text-[#6b7280]" />
                  <input
                    className="min-w-0 flex-1 border-0 bg-transparent outline-none"
                    onChange={(event) => setFullName(event.target.value)}
                    value={fullName}
                  />
                </div>
              </label>

              <label className="grid gap-1.5 text-[14px] font-medium text-[#111827]">
                <span>Email</span>
                <input
                  className="h-10 rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 text-[#6b7280] outline-none"
                  readOnly
                  value={profile?.email ?? user?.email ?? ''}
                />
              </label>

              <button className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-[#1f1f1f] bg-[#1f1f1f] px-4 text-[14px] font-medium text-white" type="submit">
                <Save size={16} />
                Сохранить профиль
              </button>
              {profileMessage ? (
                <p className={`m-0 text-[13px] ${profileMessage.tone === 'error' ? 'text-[#ff5c58]' : 'text-[#2563eb]'}`}>
                  {profileMessage.text}
                </p>
              ) : null}
            </form>

            <form className="mt-8 grid gap-4 border-t border-[#e5e7eb] pt-6" onSubmit={handlePasswordSubmit}>
              <h2 className="m-0 text-[18px] font-semibold text-[#111827]">Смена пароля</h2>
              <label className="grid gap-1.5 text-[14px] font-medium text-[#111827]">
                <span>Текущий пароль</span>
                <div className="flex h-10 items-center gap-2 rounded-md border border-[#e5e7eb] px-3">
                  <LockKeyhole size={16} className="text-[#6b7280]" />
                  <input
                    className="min-w-0 flex-1 border-0 bg-transparent outline-none"
                    onChange={(event) => setCurrentPassword(event.target.value)}
                    type="password"
                    value={currentPassword}
                  />
                </div>
              </label>
              <label className="grid gap-1.5 text-[14px] font-medium text-[#111827]">
                <span>Новый пароль</span>
                <input
                  className="h-10 rounded-md border border-[#e5e7eb] px-3 outline-none"
                  onChange={(event) => setNewPassword(event.target.value)}
                  type="password"
                  value={newPassword}
                />
              </label>
              <button className="inline-flex h-10 items-center justify-center rounded-md border border-[#d1d5db] bg-white px-4 text-[14px] font-medium text-[#111827]" type="submit">
                Изменить пароль
              </button>
              {passwordMessage ? (
                <p className={`m-0 text-[13px] ${passwordMessage.tone === 'error' ? 'text-[#ff5c58]' : 'text-[#2563eb]'}`}>
                  {passwordMessage.text}
                </p>
              ) : null}
            </form>
          </section>

          <section className="rounded-lg border border-[#e5e7eb] bg-white p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="m-0 text-[20px] font-semibold text-[#111827]">Рабочее пространство</h2>
                <p className="m-0 pt-1 text-[14px] leading-5 text-[#6b7280]">Назначенные ремонты, настройки и права текущей роли</p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2 border-b border-[#e5e7eb] pb-3">
              {profileTabs.map((tab) => {
                const Icon = tab.icon
                const isActive = profileTab === tab.id

                return (
                  <button
                    className={`inline-flex h-9 items-center gap-2 rounded-md border px-3 text-[13px] font-medium ${
                      isActive ? 'border-[#111827] bg-[#111827] text-white' : 'border-[#d1d5db] bg-white text-[#374151]'
                    }`}
                    key={tab.id}
                    onClick={() => setProfileTab(tab.id)}
                    type="button"
                  >
                    <Icon size={15} />
                    {tab.label}
                  </button>
                )
              })}
            </div>

            {profileTab === 'repairs' ? (
              <div className="mt-5 grid gap-3">
                <div className="flex flex-wrap gap-2">
                  {personalRepairsTabs.map((tab) => {
                    const isActive = personalRepairsTab === tab.id

                    return (
                      <button
                        className={`inline-flex h-8 items-center rounded-md border px-3 text-[13px] font-medium ${
                          isActive ? 'border-[#2563eb] bg-[#eff6ff] text-[#1d4ed8]' : 'border-[#d1d5db] bg-white text-[#374151]'
                        }`}
                        key={tab.id}
                        onClick={() => setPersonalRepairsTab(tab.id)}
                        type="button"
                      >
                        {tab.label}
                      </button>
                    )
                  })}
                </div>
                {profileRepairsError ? <p className="m-0 text-[13px] text-[#ff5c58]">{profileRepairsError}</p> : null}
                {filteredProfileRepairs.map((repair) => (
                  <article className="rounded-md border border-[#e5e7eb] p-4" key={repair.id}>
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <strong className="block text-[15px] text-[#111827]">{repair.equipment} • {repair.repairType}</strong>
                        <p className="m-0 pt-1 text-[13px] text-[#6b7280]">{repair.substation} • {repair.date} • {repair.time}</p>
                      </div>
                      <span className="rounded-md bg-[#f3f4f6] px-2 py-1 text-[12px] font-medium text-[#374151]">
                        {repair.status === 'in-progress' ? 'В работе' : repair.status === 'completed' ? 'Завершен' : 'Запланирован'}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-3 text-[13px] max-[720px]:grid-cols-1">
                      <div><span className="text-[#6b7280]">Приоритет</span><p className="m-0 pt-1 font-medium text-[#111827]">{repair.priority}</p></div>
                      <div><span className="text-[#6b7280]">Длительность</span><p className="m-0 pt-1 font-medium text-[#111827]">{repair.duration}</p></div>
                      <div><span className="text-[#6b7280]">Комментарии</span><p className="m-0 pt-1 font-medium text-[#111827]">{repair.commentsCount ?? 0}</p></div>
                    </div>
                    <p className="m-0 pt-3 text-[13px] leading-5 text-[#374151]">{repair.reason}</p>
                  </article>
                ))}
                {!profileRepairsError && filteredProfileRepairs.length === 0 ? (
                  <p className="m-0 rounded-md border border-dashed border-[#d1d5db] px-4 py-6 text-center text-[14px] text-[#6b7280]">
                    {personalRepairsTab === 'completed' ? 'Завершенных ремонтов пока нет' : 'Активных ремонтов пока нет'}
                  </p>
                ) : null}
              </div>
            ) : null}

            {profileTab === 'settings' ? (
              <>
                <div className="mt-5 flex flex-wrap gap-2 border-b border-[#e5e7eb] pb-3">
                  {settingsTabs.map((tab) => {
                    const Icon = tab.icon
                    const isActive = settingsTab === tab.id

                    return (
                      <button
                        className={`inline-flex h-9 items-center gap-2 rounded-md border px-3 text-[13px] font-medium ${
                          isActive ? 'border-[#111827] bg-[#111827] text-white' : 'border-[#d1d5db] bg-white text-[#374151]'
                        }`}
                        key={tab.id}
                        onClick={() => setSettingsTab(tab.id)}
                        type="button"
                      >
                        <Icon size={15} />
                        {tab.label}
                      </button>
                    )
                  })}
                </div>

            {settingsTab === 'notifications' ? (
              <form className="mt-5 grid gap-5" onSubmit={handleNotificationSubmit}>
                <label className="flex items-center justify-between gap-4 text-[14px] font-medium text-[#111827]">
                  <span className="inline-flex items-center gap-2"><Bell size={16} className="text-[#6b7280]" /> Уведомления включены</span>
                  <input checked={notificationSettings.enabled} onChange={(event) => updateNotificationSetting('enabled', event.target.checked)} type="checkbox" />
                </label>

                <section className="grid gap-4 rounded-md border border-[#e5e7eb] p-4">
                  <div>
                    <h3 className="m-0 text-[15px] font-semibold text-[#111827]">Настройки по ролям</h3>
                    <p className="m-0 pt-1 text-[13px] leading-5 text-[#6b7280]">Быстрые пресеты уведомлений для разных рабочих сценариев. Текущая роль: {profile?.roleName ?? user?.position ?? 'Не определено'}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 max-[760px]:grid-cols-1">
                    {(Object.entries(notificationRolePresets) as Array<[RoleName, typeof notificationRolePresets[RoleName]]>).map(([roleName, preset]) => {
                      const isCurrentRole = roleName === (profile?.roleName ?? 'Не определено')

                      return (
                        <button
                          className={`rounded-md border p-3 text-left transition ${isCurrentRole ? 'border-[#111827] bg-[#f9fafb]' : 'border-[#e5e7eb] bg-white hover:border-[#cbd5e1]'}`}
                          key={roleName}
                          onClick={() => applyNotificationRolePreset(roleName)}
                          type="button"
                        >
                          <span className="flex items-center justify-between gap-2">
                            <strong className="text-[14px] text-[#111827]">{roleName}</strong>
                            {isCurrentRole ? <em className="not-italic rounded-md bg-[#111827] px-2 py-0.5 text-[11px] font-semibold text-white">Текущая</em> : null}
                          </span>
                          <span className="mt-1 block text-[12px] leading-5 text-[#6b7280]">{preset.description}</span>
                        </button>
                      )
                    })}
                  </div>
                </section>

                <section className="grid gap-4 rounded-md border border-[#e5e7eb] p-4">
                  <div>
                    <h3 className="m-0 text-[15px] font-semibold text-[#111827]">Аварии</h3>
                    <p className="m-0 pt-1 text-[13px] leading-5 text-[#6b7280]">Уведомления о новых авариях и изменениях их истории</p>
                  </div>

                  <fieldset className="grid gap-3 border-0 p-0">
                    <legend className="text-[14px] font-semibold text-[#111827]">Приоритеты аварий</legend>
                    <div className="flex flex-wrap gap-2">
                      {alarmPriorityOptions.map((priority) => (
                        <button
                          className={`h-9 rounded-md border px-3 text-[13px] font-medium ${notificationSettings.alarmPriorities.includes(priority) ? 'border-[#111827] bg-[#111827] text-white' : 'border-[#d1d5db] bg-white text-[#374151]'}`}
                          key={priority}
                          onClick={() => toggleAlarmPriority(priority)}
                          type="button"
                        >
                          {priority}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <div className="grid gap-3">
                    {alarmNotificationToggles.map(([key, label]) => (
                      <label className="flex items-center justify-between gap-4 rounded-md border border-[#e5e7eb] px-3 py-2 text-[14px] text-[#111827]" key={key}>
                        <span>{label}</span>
                        <input checked={Boolean(notificationSettings[key])} onChange={(event) => updateNotificationSetting(key, event.target.checked as NotificationSettings[typeof key])} type="checkbox" />
                      </label>
                    ))}
                  </div>
                </section>

                <section className="grid gap-4 rounded-md border border-[#e5e7eb] p-4">
                  <div>
                    <h3 className="m-0 text-[15px] font-semibold text-[#111827]">Ремонты</h3>
                    <p className="m-0 pt-1 text-[13px] leading-5 text-[#6b7280]">События по ремонтам, где пользователь участвует или назначен исполнителем</p>
                  </div>

                  <div className="grid gap-3">
                    {repairNotificationToggles.map(([key, label]) => (
                      <label className="flex items-center justify-between gap-4 rounded-md border border-[#e5e7eb] px-3 py-2 text-[14px] text-[#111827]" key={key}>
                        <span>{label}</span>
                        <input checked={Boolean(notificationSettings[key])} onChange={(event) => updateNotificationSetting(key, event.target.checked as NotificationSettings[typeof key])} type="checkbox" />
                      </label>
                    ))}
                  </div>
                </section>

                <section className="grid gap-4 rounded-md border border-[#e5e7eb] p-4">
                  <div>
                    <h3 className="m-0 text-[15px] font-semibold text-[#111827]">Устройства</h3>
                    <p className="m-0 pt-1 text-[13px] leading-5 text-[#6b7280]">Аудит действий по переключениям и будущие события оборудования</p>
                  </div>

                  <div className="grid gap-3">
                    {deviceNotificationToggles.map(([key, label]) => (
                      <label className="flex items-center justify-between gap-4 rounded-md border border-[#e5e7eb] px-3 py-2 text-[14px] text-[#111827]" key={key}>
                        <span>{label}</span>
                        <input checked={Boolean(notificationSettings[key])} onChange={(event) => updateNotificationSetting(key, event.target.checked as NotificationSettings[typeof key])} type="checkbox" />
                      </label>
                    ))}
                  </div>
                </section>

                <div className="grid gap-3 rounded-md border border-[#e5e7eb] p-4">
                  <label className="flex items-center justify-between gap-4 text-[14px] font-medium text-[#111827]">
                    <span className="inline-flex items-center gap-2"><Clock3 size={16} className="text-[#6b7280]" /> Тихий период</span>
                    <input checked={notificationSettings.quietHoursEnabled} onChange={(event) => updateNotificationSetting('quietHoursEnabled', event.target.checked)} type="checkbox" />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="grid gap-1.5 text-[13px] font-medium text-[#374151]">Начало<input className="h-10 rounded-md border border-[#e5e7eb] px-3 text-[#111827]" onChange={(event) => updateNotificationSetting('quietHoursStart', event.target.value)} type="time" value={notificationSettings.quietHoursStart} /></label>
                    <label className="grid gap-1.5 text-[13px] font-medium text-[#374151]">Конец<input className="h-10 rounded-md border border-[#e5e7eb] px-3 text-[#111827]" onChange={(event) => updateNotificationSetting('quietHoursEnd', event.target.value)} type="time" value={notificationSettings.quietHoursEnd} /></label>
                  </div>
                </div>

                <button className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-[#1f1f1f] bg-[#1f1f1f] px-4 text-[14px] font-medium text-white" type="submit"><Save size={16} />Сохранить уведомления</button>
                {notificationMessage ? <p className={`m-0 text-[13px] ${notificationMessage.tone === 'error' ? 'text-[#ff5c58]' : 'text-[#2563eb]'}`}>{notificationMessage.text}</p> : null}
              </form>
            ) : (
              <form className="mt-5 grid gap-5" onSubmit={handleWorkspaceSubmit}>
                {settingsTab === 'shift' ? (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="grid gap-1.5 text-[13px] font-medium text-[#374151]">Начало смены<input className="h-10 rounded-md border border-[#e5e7eb] px-3 text-[#111827]" onChange={(event) => updateWorkspaceSetting('shiftStart', event.target.value)} type="time" value={workspaceSettings.shiftStart} /></label>
                      <label className="grid gap-1.5 text-[13px] font-medium text-[#374151]">Конец смены<input className="h-10 rounded-md border border-[#e5e7eb] px-3 text-[#111827]" onChange={(event) => updateWorkspaceSetting('shiftEnd', event.target.value)} type="time" value={workspaceSettings.shiftEnd} /></label>
                    </div>
                    <fieldset className="grid gap-3 border-0 p-0">
                      <legend className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#111827]"><CalendarDays size={16} />Рабочие дни</legend>
                      <div className="flex flex-wrap gap-2">
                        {weekDays.map((day) => (
                          <button className={`h-9 w-11 rounded-md border text-[13px] font-medium ${workspaceSettings.workDays.includes(day.id) ? 'border-[#111827] bg-[#111827] text-white' : 'border-[#d1d5db] bg-white text-[#374151]'}`} key={day.id} onClick={() => toggleWorkDay(day.id)} type="button">{day.label}</button>
                        ))}
                      </div>
                    </fieldset>
                    <fieldset className="grid gap-3 border-0 p-0">
                      <legend className="text-[14px] font-semibold text-[#111827]">Приоритет событий моей смены</legend>
                      <div className="flex flex-wrap gap-2">
                        {alarmPriorityOptions.map((priority) => (
                          <button className={`h-9 rounded-md border px-3 text-[13px] font-medium ${workspaceSettings.shiftEventPriorities.includes(priority) ? 'border-[#111827] bg-[#111827] text-white' : 'border-[#d1d5db] bg-white text-[#374151]'}`} key={priority} onClick={() => toggleShiftPriority(priority)} type="button">{priority}</button>
                        ))}
                      </div>
                    </fieldset>
                    <label className="flex items-center justify-between gap-4 rounded-md border border-[#e5e7eb] px-3 py-2 text-[14px] text-[#111827]"><span>Только мои ремонты</span><input checked={workspaceSettings.shiftOnlyMyRepairs} onChange={(event) => updateWorkspaceSetting('shiftOnlyMyRepairs', event.target.checked)} type="checkbox" /></label>
                    <label className="flex items-center justify-between gap-4 rounded-md border border-[#e5e7eb] px-3 py-2 text-[14px] text-[#111827]"><span>Только мои аварии / принятые мной</span><input checked={workspaceSettings.shiftOnlyMyAlarms} onChange={(event) => updateWorkspaceSetting('shiftOnlyMyAlarms', event.target.checked)} type="checkbox" /></label>
                  </>
                ) : null}

                {settingsTab === 'repairs' ? (
                  <>
                    <label className="flex items-center justify-between gap-4 rounded-md border border-[#e5e7eb] px-3 py-2 text-[14px] text-[#111827]"><span>Показывать мои ремонты первыми</span><input checked={workspaceSettings.repairsShowMineFirst} onChange={(event) => updateWorkspaceSetting('repairsShowMineFirst', event.target.checked)} type="checkbox" /></label>
                    <label className="flex items-center justify-between gap-4 rounded-md border border-[#e5e7eb] px-3 py-2 text-[14px] text-[#111827]"><span>Автофильтр "В работе"</span><input checked={workspaceSettings.repairsAutoFilterInProgress} onChange={(event) => updateWorkspaceSetting('repairsAutoFilterInProgress', event.target.checked)} type="checkbox" /></label>
                    <div className="grid gap-3 rounded-md border border-[#e5e7eb] p-4">
                      <div>
                        <h3 className="m-0 text-[15px] font-semibold text-[#111827]">Шаблон комментария к ремонту</h3>
                        <p className="m-0 pt-1 text-[13px] leading-5 text-[#6b7280]">Этот текст можно будет вставить в комментарии ремонта и отредактировать перед отправкой</p>
                      </div>
                      <label className="grid gap-1.5 text-[13px] font-medium text-[#374151]">
                        Текст шаблона
                        <textarea
                          className="min-h-24 rounded-md border border-[#e5e7eb] px-3 py-2 text-[14px] text-[#111827]"
                          onChange={(event) => updateWorkspaceSetting('repairsCommentTemplate', event.target.value)}
                          value={workspaceSettings.repairsCommentTemplate}
                        />
                      </label>
                    </div>
                    <div className="grid grid-cols-1 gap-3">
                      <label className="grid gap-1.5 text-[13px] font-medium text-[#374151]">Скрывать завершенные старше, дней<input className="h-10 rounded-md border border-[#e5e7eb] px-3 text-[#111827]" min={0} max={365} onChange={(event) => updateWorkspaceSetting('repairsHideCompletedOlderThanDays', Number(event.target.value))} type="number" value={workspaceSettings.repairsHideCompletedOlderThanDays} /></label>
                    </div>
                    <div className="grid gap-4 rounded-md border border-[#e5e7eb] p-4">
                      <label className="flex items-center justify-between gap-4 text-[14px] font-medium text-[#111827]">
                        <span>Уведомлять о скором начале ремонта</span>
                        <input
                          checked={workspaceSettings.repairsStartNotificationsEnabled}
                          onChange={(event) => {
                            updateWorkspaceSetting('repairsStartNotificationsEnabled', event.target.checked)
                            if (event.target.checked && ![10, 20, 30].includes(workspaceSettings.repairsNotifyBeforeMinutes)) {
                              updateWorkspaceSetting('repairsNotifyBeforeMinutes', 10)
                            }
                          }}
                          type="checkbox"
                        />
                      </label>

                      {workspaceSettings.repairsStartNotificationsEnabled ? (
                        <div className="grid grid-cols-2 gap-3 max-[720px]:grid-cols-1">
                          <ProfileSelect
                            label="За сколько уведомлять"
                            onChange={(value) => updateWorkspaceSetting('repairsNotifyBeforeMinutes', Number(value))}
                            options={repairNotifyBeforeOptions}
                            value={String(workspaceSettings.repairsNotifyBeforeMinutes)}
                          />
                          <ProfileSelect
                            label="О каких ремонтах"
                            onChange={(value) => updateWorkspaceSetting('repairsNotificationScope', value as WorkspaceSettings['repairsNotificationScope'])}
                            options={repairNotificationScopeOptions}
                            value={workspaceSettings.repairsNotificationScope}
                          />
                        </div>
                      ) : null}
                    </div>
                  </>
                ) : null}

                {settingsTab === 'alarms' ? (
                  <>
                    <ProfileSelect
                      label="Сортировка по умолчанию"
                      onChange={(value) => updateWorkspaceSetting('alarmsDefaultSort', value)}
                      options={[
                        { label: 'Критичность', value: 'criticality' },
                        { label: 'Время', value: 'time' },
                        { label: 'Статус', value: 'status' },
                      ]}
                      value={workspaceSettings.alarmsDefaultSort}
                    />
                    <label className="flex items-center justify-between gap-4 rounded-md border border-[#e5e7eb] px-3 py-2 text-[14px] text-[#111827]"><span>Автообновление списка аварий</span><input checked={workspaceSettings.alarmsAutoRefresh} onChange={(event) => updateWorkspaceSetting('alarmsAutoRefresh', event.target.checked)} type="checkbox" /></label>
                    <label className="flex items-center justify-between gap-4 rounded-md border border-[#e5e7eb] px-3 py-2 text-[14px] text-[#111827]"><span>Звук для критичных аварий</span><input checked={workspaceSettings.alarmsCriticalSound} onChange={(event) => updateWorkspaceSetting('alarmsCriticalSound', event.target.checked)} type="checkbox" /></label>
                    <ProfileSelect
                      label="Подтверждение закрытия аварии"
                      onChange={(value) => updateWorkspaceSetting('alarmsCloseConfirmation', value)}
                      options={[
                        { label: 'Всегда', value: 'always' },
                        { label: 'Только для критичных', value: 'critical' },
                      ]}
                      value={workspaceSettings.alarmsCloseConfirmation}
                    />
                    <label className="flex items-center justify-between gap-4 rounded-md border border-[#e5e7eb] px-3 py-2 text-[14px] text-[#111827]"><span>Показывать timeline сразу раскрытым</span><input checked={workspaceSettings.alarmsExpandTimeline} onChange={(event) => updateWorkspaceSetting('alarmsExpandTimeline', event.target.checked)} type="checkbox" /></label>
                  </>
                ) : null}

                <button className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-[#1f1f1f] bg-[#1f1f1f] px-4 text-[14px] font-medium text-white" type="submit"><Save size={16} />Сохранить настройки</button>
                {workspaceMessage ? <p className={`m-0 text-[13px] ${workspaceMessage.tone === 'error' ? 'text-[#ff5c58]' : 'text-[#2563eb]'}`}>{workspaceMessage.text}</p> : null}
              </form>
            )}
              </>
            ) : null}

            {profileTab === 'favorites' ? (
              <div className="mt-5 grid gap-5">
                <section className="grid gap-3">
                  <div>
                    <h3 className="m-0 text-[16px] font-semibold text-[#111827]">Быстрые действия</h3>
                    <p className="m-0 pt-1 text-[13px] leading-5 text-[#6b7280]">Команды для частых рабочих сценариев</p>
                  </div>
                  <div className="grid grid-cols-3 gap-3 max-[860px]:grid-cols-1">
                    <button className="grid gap-2 rounded-md border border-[#e5e7eb] bg-white p-4 text-left transition hover:border-[#111827]" onClick={handleCreateRepairQuickAction} type="button">
                      <span className="grid h-9 w-9 place-items-center rounded-md bg-[#111827] text-white"><Plus size={16} /></span>
                      <strong className="text-[14px] text-[#111827]">Создать ремонт</strong>
                      <span className="text-[13px] leading-5 text-[#6b7280]">Открыть планирование ремонтов и создать новую задачу</span>
                    </button>
                    <button className="grid gap-2 rounded-md border border-[#e5e7eb] bg-white p-4 text-left transition hover:border-[#111827]" onClick={handleOpenAlarmsQuickAction} type="button">
                      <span className="grid h-9 w-9 place-items-center rounded-md bg-[#fee2e2] text-[#dc2626]"><Siren size={16} /></span>
                      <strong className="text-[14px] text-[#111827]">Открыть аварии</strong>
                      <span className="text-[13px] leading-5 text-[#6b7280]">Перейти к мониторингу активных аварий</span>
                    </button>
                    <button className="grid gap-2 rounded-md border border-[#e5e7eb] bg-white p-4 text-left transition hover:border-[#111827]" onClick={() => setExportModalOpen(true)} type="button">
                      <span className="grid h-9 w-9 place-items-center rounded-md bg-[#eff6ff] text-[#2563eb]"><Download size={16} /></span>
                      <strong className="text-[14px] text-[#111827]">Экспорт логов</strong>
                      <span className="text-[13px] leading-5 text-[#6b7280]">Скачать последние события аккаунта</span>
                    </button>
                  </div>
                </section>

                <section className="grid gap-3 rounded-md border border-[#e5e7eb] p-4">
                  <div>
                    <h3 className="m-0 text-[16px] font-semibold text-[#111827]">Избранные разделы в сайдбаре</h3>
                    <p className="m-0 pt-1 text-[13px] leading-5 text-[#6b7280]">Будущая настройка закрепленных пунктов навигации</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {favoriteSectionPaths.map((path) => {
                      const route = appRoutes.find((item) => item.path === path)
                      return route ? (
                        <button className="inline-flex h-9 items-center gap-2 rounded-md border border-[#d1d5db] bg-white px-3 text-[13px] font-medium text-[#374151]" key={route.path} type="button">
                          <Star size={14} className="text-[#f59e0b]" />
                          {route.label}
                        </button>
                      ) : null
                    })}
                  </div>
                </section>

                <div className="grid grid-cols-2 gap-4 max-[860px]:grid-cols-1">
                  <section className="grid gap-3 rounded-md border border-[#e5e7eb] p-4">
                    <div>
                      <h3 className="m-0 text-[16px] font-semibold text-[#111827]">Избранные устройства</h3>
                      <p className="m-0 pt-1 text-[13px] leading-5 text-[#6b7280]">Закрепленные устройства для быстрого доступа</p>
                    </div>
                    {favoriteDevices.map((device) => (
                      <div className="flex items-center justify-between gap-3 rounded-md bg-[#f9fafb] px-3 py-2" key={device.name}>
                        <div>
                          <strong className="block text-[14px] text-[#111827]">{device.name}</strong>
                          <span className="text-[12px] text-[#6b7280]">{device.meta}</span>
                        </div>
                        <Star size={15} className="text-[#f59e0b]" />
                      </div>
                    ))}
                  </section>

                  <section className="grid gap-3 rounded-md border border-[#e5e7eb] p-4">
                    <div>
                      <h3 className="m-0 text-[16px] font-semibold text-[#111827]">Избранные подстанции</h3>
                      <p className="m-0 pt-1 text-[13px] leading-5 text-[#6b7280]">Подстанции, которые пользователь отслеживает чаще всего</p>
                    </div>
                    {favoriteSubstations.map((substation) => (
                      <div className="flex items-center justify-between gap-3 rounded-md bg-[#f9fafb] px-3 py-2" key={substation.name}>
                        <div>
                          <strong className="block text-[14px] text-[#111827]">{substation.name}</strong>
                          <span className="text-[12px] text-[#6b7280]">{substation.meta}</span>
                        </div>
                        <Star size={15} className="text-[#f59e0b]" />
                      </div>
                    ))}
                  </section>
                </div>
              </div>
            ) : null}

            {profileTab === 'role' ? (
              <div className="mt-5">
                <div>
                  <span className="text-[13px] leading-5 text-[#6b7280]">Текущая роль</span>
                  <h2 className="m-0 pt-1 text-[24px] font-semibold leading-8 text-[#111827]">
                    {profile?.roleName ?? user?.position}
                  </h2>
                  <p className="m-0 pt-2 text-[14px] leading-5 text-[#6b7280]">
                    {profile?.roleDescription ?? 'Описание роли загружается'}
                  </p>
                </div>

                <div className="mt-6 overflow-x-auto">
                  <div className="grid min-w-[1060px] grid-cols-[144px_repeat(10,88px)] items-center text-[12px] text-[#6b7280]">
                    <div className="font-semibold uppercase tracking-[0.04em]">Модуль</div>
                    {permissionActions.map((action) => {
                      return <div className="text-center" key={action.id}>{action.label}</div>
                    })}
                  </div>
                  <div className="mt-3 min-w-[1060px] border-t border-[#e5e7eb]">
                    {accessModules.map((module) => (
                      <div className="grid grid-cols-[144px_repeat(10,88px)] items-center border-b border-[#e5e7eb] py-2 text-[14px]" key={module}>
                        <div className="text-[#111827]">{module}</div>
                        {permissionActions.map((action) => {
                          const isAllowed = permissions[module]?.includes(action.id)
                          return (
                            <div className="grid h-6 place-items-center" key={action.id}>
                              {isAllowed ? <Check size={14} className="text-[#34d399]" /> : <span className="h-1 w-1 rounded-full bg-[#d1d5db]" />}
                            </div>
                          )
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </section>
        </div>
        ) : null}

        {mainTab === 'workdesk' ? <ProfileWorkdesk /> : null}

        {mainTab === 'smart-feed' ? <ProfileSmartFeed /> : null}

        {mainTab === 'work-calendar' ? <ProfileWorkCalendar /> : null}
      </div>

      <ExportFormatModal
        description="Скачать последние события аккаунта."
        isOpen={isExportModalOpen}
        onClose={() => setExportModalOpen(false)}
        onSelect={(format) => {
          setExportModalOpen(false)
          handleExportLogsQuickAction(format)
        }}
      />

      {cropImageUrl ? (
        <div className="modal-overlay" onMouseDown={closeCropEditor}>
          <section
            className="modal-panel w-full max-w-[420px]"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e5e7eb] px-5 py-4">
              <div>
                <h2 className="m-0 text-[18px] font-semibold text-[#111827]">Настроить аватар</h2>
                <p className="m-0 pt-1 text-[13px] text-[#6b7280]">Перетащите изображение и выберите масштаб</p>
              </div>
              <button
                aria-label="Закрыть"
                className="grid h-8 w-8 place-items-center rounded-md border-0 bg-transparent text-[#6b7280]"
                onClick={closeCropEditor}
                type="button"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid gap-5 px-5 py-5">
              <div
                className="relative mx-auto h-[280px] w-[280px] touch-none overflow-hidden rounded-full bg-[#eef0f3]"
                onPointerDown={handleCropPointerDown}
                onPointerMove={handleCropPointerMove}
                onPointerUp={handleCropPointerUp}
              >
                <img
                  alt=""
                  className="absolute left-1/2 top-1/2 max-w-none select-none"
                  draggable={false}
                  ref={cropImageRef}
                  src={cropImageUrl}
                  onLoad={(event) => {
                    setCropImageSize({
                      height: event.currentTarget.naturalHeight,
                      width: event.currentTarget.naturalWidth,
                    })
                  }}
                  style={{
                    transform: `translate(calc(-50% + ${cropOffset.x}px), calc(-50% + ${cropOffset.y}px)) scale(${cropScale})`,
                    height: cropPreviewSize?.height,
                    width: cropPreviewSize?.width,
                  }}
                />
                <div className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-white ring-offset-2 ring-offset-transparent" />
              </div>

              <label className="grid gap-2 text-[13px] font-medium text-[#374151]">
                Масштаб
                <input
                  max="2.4"
                  min="1"
                  onChange={(event) => setCropScale(Number(event.target.value))}
                  step="0.05"
                  type="range"
                  value={cropScale}
                />
              </label>

              <div className="flex justify-end gap-3">
                <button
                  className="h-10 rounded-md border border-[#d1d5db] bg-white px-4 text-[14px] font-medium text-[#111827]"
                  onClick={closeCropEditor}
                  type="button"
                >
                  Отмена
                </button>
                <button
                  className="h-10 rounded-md border border-[#1f1f1f] bg-[#1f1f1f] px-4 text-[14px] font-medium text-white"
                  onClick={applyAvatarCrop}
                  type="button"
                >
                  Применить
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </PageContainer>
  )
}
