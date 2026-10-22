import { MqttConfigurationsPage } from '../../pages/mqtt-configurations/ui/mqtt-configurations-page'
import { MqttAnalyticsPage } from '../../modules/mqtt-analytics/ui/mqtt-analytics-page'
import { MqttDeviceDetailsPage } from '../../pages/mqtt-telemetry/ui/mqtt-device-details-page'
import { MqttTelemetryPage } from '../../pages/mqtt-telemetry/ui/mqtt-telemetry-page'
import type { ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppLayout } from '../layouts/app-layout'
import { useAuth } from '../../features/auth/model/use-auth'
import { AuditActionsPage } from '../../pages/audit-actions/ui/audit-actions-page'
import { AlarmsPage } from '../../pages/alarms/ui/alarms-page'
import { ConfigurationsPage } from '../../pages/configurations/ui/configurations-page'
import { ConstructorPage } from '../../pages/constructor/ui/constructor-page'
import { DashboardPage } from '../../pages/dashboard/ui/dashboard-page'
import { DeviceDetailsPage } from '../../pages/devices/ui/device-details-page'
import { DevicesPage } from '../../pages/devices/ui/devices-page'
import { LoginPage } from '../../pages/login/ui/login-page'
import { LoggingPage } from '../../pages/logging/ui/logging-page'
import { MapsPage } from '../../pages/maps/ui/maps-page'
import { NotFoundPage } from '../../pages/not-found/ui/not-found-page'
import { PlaceholderPage } from '../../pages/placeholder/ui/placeholder-page'
import { ProfilePage } from '../../pages/profile/ui/profile-page'
import { RequestsPage } from '../../pages/requests/ui/requests-page'
import { ReservesPage } from '../../pages/reserves/ui/reserves-page'
import { RolesPage } from '../../pages/roles/ui/roles-page'
import { SecurityPage } from '../../pages/security/ui/security-page'
import { SchemesPage } from '../../pages/schemes/ui/schemes-page'
import { StatisticsPage } from '../../pages/statistics/ui/statistics-page'
import { UsersPage } from '../../pages/users/ui/users-page'
import { platformModules } from '../../modules'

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

function AlarmsRoute() {
  const { user } = useAuth()
  const allowedRoles = ['Администратор', 'Диспетчер', 'Инженер', 'Наблюдатель']

  if (!user || !allowedRoles.includes(user.position)) {
    return (
      <NotFoundPage
        description="У вас нету прав доступа к этой странице"
        title="Доступ ограничен"
      />
    )
  }

  return <AlarmsPage />
}

function ConfigurationsRoute() {
  const { user } = useAuth()
  const allowedRoles = ['Администратор', 'Диспетчер', 'Инженер']

  if (!user || !allowedRoles.includes(user.position)) {
    return (
      <NotFoundPage
        description="У вас нету прав доступа к этой странице"
        title="Доступ ограничен"
      />
    )
  }

  return <ConfigurationsPage />
}

function ReservesRoute() {
  const { user } = useAuth()
  const allowedRoles = ['Администратор', 'Инженер']

  if (!user || !allowedRoles.includes(user.position)) {
    return (
      <NotFoundPage
        description="У вас нету прав доступа к этой странице"
        title="Доступ ограничен"
      />
    )
  }

  return <ReservesPage />
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginRoute />} />

      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="mqtt-telemetry" element={<Navigate to="/mqtt-telemetry/devices" replace />} />
        <Route path="mqtt-telemetry/devices" element={<MqttTelemetryPage tab="devices" />} />
        <Route path="mqtt-telemetry/schemes" element={<MqttTelemetryPage tab="schemes" />} />
        <Route path="mqtt-telemetry/messages" element={<MqttTelemetryPage tab="messages" />} />
        <Route path="mqtt-telemetry/configurations" element={<MqttConfigurationsPage />} />
        <Route path="mqtt-telemetry/analytics" element={<MqttAnalyticsPage />} />
        <Route path="mqtt-telemetry/devices/:deviceTopic" element={<MqttDeviceDetailsPage />} />
        <Route
          path="alarms"
          element={<AlarmsRoute />}
        />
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
          element={<DevicesPage />}
        />
        <Route
          path="devices/:deviceId"
          element={<DeviceDetailsPage />}
        />
        <Route
          path="requests"
          element={<RequestsPage />}
        />
        <Route
          path="maps"
          element={<MapsPage />}
        />
        <Route
          path="schemes"
          element={<SchemesPage />}
        />
        <Route
          path="constructor"
          element={<ConstructorPage />}
        />
        {platformModules.flatMap((module) => (
          module.routes.map((route) => (
            <Route
              element={route.adminOnly ? <AdminRoute>{route.element}</AdminRoute> : route.element}
              key={`${module.id}:${route.path}`}
              path={route.path.replace(/^\//, '')}
            />
          ))
        ))}
        <Route
          path="statistics"
          element={<StatisticsPage />}
        />
        <Route
          path="profile"
          element={<ProfilePage />}
        />
        <Route
          path="configurations"
          element={<ConfigurationsRoute />}
        />
        <Route
          path="reserves"
          element={<ReservesRoute />}
        />
        <Route
          path="logging"
          element={<AdminRoute><LoggingPage /></AdminRoute>}
        />
        <Route
          path="audit-actions"
          element={<AdminRoute><AuditActionsPage /></AdminRoute>}
        />
      </Route>

      <Route path="*" element={<NotFoundPage description="Данный ресурс отсутствует" />} />
    </Routes>
  )
}
