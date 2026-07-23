import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { Camera, Check, LockKeyhole, Save, UserRound, X } from 'lucide-react'
import {
  accessModules,
  permissionActions,
  type AccessModule,
  type PermissionAction,
  type RoleName,
} from '../../../entities/role/model/roles'
import { useAuth } from '../../../features/auth/model/use-auth'
import { apiFetch } from '../../../shared/api/http'
import { PageContainer } from '../../../shared/ui/page-container'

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

type CropDragState = {
  pointerId: number
  startX: number
  startY: number
  x: number
  y: number
}

const cropViewportSize = 280

function getInitials(fullName: string) {
  return fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
}

export function ProfilePage() {
  const { user } = useAuth()
  const [profile, setProfile] = useState<ProfileResponse | null>(null)
  const [fullName, setFullName] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [profileMessage, setProfileMessage] = useState<FeedbackMessage | null>(null)
  const [passwordMessage, setPasswordMessage] = useState<FeedbackMessage | null>(null)
  const [currentPassword, setCurrentPassword] = useState('')
  const [cropImageUrl, setCropImageUrl] = useState<string | null>(null)
  const [cropImageSize, setCropImageSize] = useState<{ height: number; width: number } | null>(null)
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 })
  const [cropScale, setCropScale] = useState(1)
  const [newPassword, setNewPassword] = useState('')
  const cropDragRef = useRef<CropDragState | null>(null)
  const cropImageRef = useRef<HTMLImageElement | null>(null)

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
  }, [])

  const permissions = useMemo(() => {
    if (!profile) return {}
    if (profile.permissions.all) {
      return Object.fromEntries(
        accessModules.map((module) => [module, permissionActions.map((action) => action.id)]),
      ) as Partial<Record<AccessModule, PermissionAction[]>>
    }

    return profile.permissions
  }, [profile])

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
                {permissionActions.map((action) => (
                  <div className="text-center" key={action.id}>{action.label}</div>
                ))}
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
          </section>
        </div>
      </div>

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
