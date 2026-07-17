import type { ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppLayout } from '../layouts/app-layout'
import { useAuth } from '../../features/auth/model/use-auth'
import { DashboardPage } from '../../pages/dashboard/ui/dashboard-page'
import { LoginPage } from '../../pages/login/ui/login-page'
import { LoggingPage } from '../../pages/logging/ui/logging-page'
import { MapsPage } from '../../pages/maps/ui/maps-page'
import { NotFoundPage } from '../../pages/not-found/ui/not-found-page'
import { PlaceholderPage } from '../../pages/placeholder/ui/placeholder-page'
import { RolesPage } from '../../pages/roles/ui/roles-page'
import { SecurityPage } from '../../pages/security/ui/security-page'
import { StatisticsPage } from '../../pages/statistics/ui/statistics-page'
import { UsersPage } from '../../pages/users/ui/users-page'

function LoginRoute() {
  const { isAuthenticated, isAuthLoading } = useAuth()
  const location = useLocation()
  const from = (location.state as { from?: Location } | null)?.from?.pathname ?? '/'

  if (isAuthLoading) {
    return null
  }

  if (isAuthenticated) {
    return <Navigate to={from} replace />
  }

  return <LoginPage />
}

function AdminRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth()

  if (user?.position !== 'Администратор') {
    return (
      <NotFoundPage
        description="У вас нету прав доступа к этой странице"
        title="Доступ ограничен"
      />
    )
  }

  return children
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginRoute />} />

      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route
          path="users"
          element={<AdminRoute><UsersPage /></AdminRoute>}
        />
        <Route
          path="roles"
          element={<AdminRoute><RolesPage /></AdminRoute>}
        />
        <Route
          path="security"
          element={<AdminRoute><SecurityPage /></AdminRoute>}
        />
        <Route
          path="integrations"
          element={<PlaceholderPage title="Интеграции" description="Подключения к внешним сервисам, шлюзам и каналам обмена." />}
        />
        <Route
          path="devices"
          element={<PlaceholderPage title="Устройства" description="Парк оборудования, состояния и карточки устройств." />}
        />
        <Route
          path="maps"
          element={<MapsPage />}
        />
        <Route
          path="statistics"
          element={<StatisticsPage />}
        />
        <Route
          path="monitoring"
          element={<PlaceholderPage title="Мониторинг" description="Оперативный контроль состояния подстанций и сигналов." />}
        />
        <Route
          path="configurations"
          element={<PlaceholderPage title="Конфигурации" description="Параметры контуров, шаблоны и системные настройки." />}
        />
        <Route
          path="logging"
          element={<AdminRoute><LoggingPage /></AdminRoute>}
        />
      </Route>

      <Route path="*" element={<NotFoundPage description="Данный ресурс отсутствует" />} />
    </Routes>
  )
}
