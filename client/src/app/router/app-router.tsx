import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppLayout } from '../layouts/app-layout'
import { useAuth } from '../../features/auth/model/use-auth'
import { DashboardPage } from '../../pages/dashboard/ui/dashboard-page'
import { LoginPage } from '../../pages/login/ui/login-page'
import { NotFoundPage } from '../../pages/not-found/ui/not-found-page'
import { PlaceholderPage } from '../../pages/placeholder/ui/placeholder-page'

function LoginRoute() {
  const { isAuthenticated } = useAuth()
  const location = useLocation()
  const from = (location.state as { from?: Location } | null)?.from?.pathname ?? '/'

  if (isAuthenticated) {
    return <Navigate to={from} replace />
  }

  return <LoginPage />
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginRoute />} />

      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route
          path="users"
          element={<PlaceholderPage title="Пользователи" description="Управление учетными записями и активностью персонала." />}
        />
        <Route
          path="roles"
          element={<PlaceholderPage title="Роли и права" description="Матрица разрешений и ролевой доступ к системе." />}
        />
        <Route
          path="audit"
          element={<PlaceholderPage title="Аудит действий" description="Журнал изменений, входов и операторских действий." />}
        />
        <Route
          path="security"
          element={<PlaceholderPage title="Безопасность" description="Настройки политики доступа, защиты и критичных операций." />}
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
          element={<PlaceholderPage title="Карты" description="География объектов и пространственное отображение инфраструктуры." />}
        />
        <Route
          path="statistics"
          element={<PlaceholderPage title="Статистика" description="Агрегированные метрики работы системы и оборудования." />}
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
          element={<PlaceholderPage title="Логирование" description="Технические журналы, трассировка и служебные записи." />}
        />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
