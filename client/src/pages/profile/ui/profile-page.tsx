import {
  Bell,
  CalendarDays,
  LayoutDashboard,
  Settings2,
  UserRound,
  SlidersHorizontal,
} from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../../../features/auth/model/use-auth'
import { defaultWorkspaceSettings } from '../../../shared/api/profile-settings'
import { PageContainer } from '../../../shared/ui/page-container'
import { ProfileWorkdesk } from '../../../widgets/profile-personalization/ui/profile-workdesk'
import { ProfileSmartFeed } from '../../../widgets/profile-personalization/ui/profile-smart-feed'
import { ProfileWorkCalendar } from '../../../widgets/profile-personalization/ui/profile-work-calendar'
import { defaultNotificationSettings } from '../model/notification-settings'
import { useProfileForm } from '../model/use-profile-form'
import { ProfileAccount } from './profile-account'
import { ProfileLoadState } from './profile-controls'
import { ProfileNotifications, ProfileWorkspace } from './profile-preferences'
import './profile.css'

const sections = [
  {
    id: 'day',
    label: 'Мой день',
    icon: LayoutDashboard,
    description: 'Назначенные вам работы и их состояние.',
  },
  {
    id: 'calendar',
    label: 'Календарь',
    icon: CalendarDays,
    description: 'Ваш график и назначенные работы на выбранные даты.',
  },
  {
    id: 'events',
    label: 'События',
    icon: Bell,
    description:
      'Уведомления об авариях, ремонтах и действиях с оборудованием.',
  },
  {
    id: 'account',
    label: 'Профиль',
    icon: UserRound,
    description: 'Личные данные, пароль и права доступа.',
  },
  {
    id: 'notifications',
    label: 'Уведомления',
    icon: Settings2,
    description: 'Какие события получать и когда сделать паузу.',
  },
  {
    id: 'workspace',
    label: 'Рабочие настройки',
    icon: SlidersHorizontal,
    description: 'График смены и отображение списков ремонтов и аварий.',
  },
] as const

export function ProfilePage() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const current =
    sections.find((s) => s.id === params.get('section')) ?? sections[0]
  const notifications = useProfileForm(
    '/profile/notification-settings',
    defaultNotificationSettings,
  )
  const workspace = useProfileForm(
    '/profile/workspace-settings',
    defaultWorkspaceSettings,
  )
  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ')
  return (
    <PageContainer>
      <div className="pc">
        <header className="pc-header">
          <div>
            <h1>Личный кабинет</h1>
            <p>Ваши задачи, события и настройки работы</p>
          </div>
          <div className="pc-identity">
            <span className="pc-initials">
              {name
                .split(/\s+/)
                .slice(0, 2)
                .map((p) => p[0])
                .join('')}
            </span>
            <span>
              <strong>{name}</strong>
              <small>{user?.position}</small>
            </span>
          </div>
        </header>
        <div className="pc-layout">
          <aside className="pc-sidebar">
            <nav aria-label="Разделы личного кабинета">
              {sections.map((s) => {
                const Icon = s.icon
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-current={current.id === s.id ? 'page' : undefined}
                    onClick={() => setParams({ section: s.id })}
                  >
                    <Icon size={18} aria-hidden="true" />
                    <span>{s.label}</span>
                    {(s.id === 'notifications' && notifications.dirty) ||
                    (s.id === 'workspace' && workspace.dirty) ? (
                      <span
                        className="pc-draft-dot"
                        aria-label="Есть несохранённые изменения"
                      />
                    ) : null}
                  </button>
                )
              })}
            </nav>
            <p className="pc-sidebar-help">
              Настройки действуют только для вашего аккаунта. Права доступа
              меняет администратор.
            </p>
          </aside>
          <section className="pc-content" aria-label={current.label}>
            <header className="pc-content-heading">
              <h2>{current.label}</h2>
              <p>{current.description}</p>
            </header>
            {current.id === 'day' ? (
              <ProfileWorkdesk settings={workspace.saved} />
            ) : null}
            {current.id === 'calendar' ? (
              <>
                <ProfileLoadState
                  loading={workspace.loading}
                  error={workspace.loadError}
                  retry={workspace.load}
                />
                {!workspace.loading && !workspace.loadError ? (
                  <ProfileWorkCalendar settings={workspace.saved} />
                ) : null}
              </>
            ) : null}
            {current.id === 'events' ? <ProfileSmartFeed /> : null}
            <div hidden={current.id !== 'account'}>
              <ProfileAccount />
            </div>
            <div hidden={current.id !== 'notifications'}>
              <ProfileNotifications
                form={notifications}
                role={user?.position ?? 'Не определено'}
              />
            </div>
            <div hidden={current.id !== 'workspace'}>
              <ProfileWorkspace form={workspace} />
            </div>
          </section>
        </div>
      </div>
    </PageContainer>
  )
}
