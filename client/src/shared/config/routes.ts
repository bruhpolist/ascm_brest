import configurationsIcon from '../../assets/figma/sidebar/configurations.svg'
import devicesIcon from '../../assets/figma/sidebar/devices.svg'
import homeIcon from '../../assets/figma/sidebar/home.svg'
import integrationsIcon from '../../assets/figma/sidebar/integrations.svg'
import loggingIcon from '../../assets/figma/sidebar/logging.svg'
import mapsIcon from '../../assets/figma/sidebar/maps.svg'
import monitoringIcon from '../../assets/figma/sidebar/monitoring.svg'
import rolesIcon from '../../assets/figma/sidebar/roles.svg'
import securityIcon from '../../assets/figma/sidebar/security.svg'
import statisticsIcon from '../../assets/figma/sidebar/statistics.svg'
import usersIcon from '../../assets/figma/sidebar/users.svg'
import { platformModules } from '../../modules'

export type AppRoute = {
  path: string
  label: string
  icon: string
  adminOnly?: boolean
  hideInSidebar?: boolean
}

export const appRoutes = [
  { path: '/', label: 'Главная', icon: homeIcon },
  { path: '/alarms', label: 'Аварии', icon: monitoringIcon },
  { path: '/users', label: 'Пользователи', icon: usersIcon, adminOnly: true },
  { path: '/roles', label: 'Роли и права', icon: rolesIcon, adminOnly: true },
  { path: '/security', label: 'Безопасность', icon: securityIcon, adminOnly: true },
  { path: '/integrations', label: 'Интеграции', icon: integrationsIcon },
  { path: '/devices', label: 'Устройства', icon: devicesIcon },
  { path: '/mqtt-telemetry', label: 'Телеметрия MQTT', icon: monitoringIcon, hideInSidebar: true },
  { path: '/requests', label: 'Заявки', icon: loggingIcon },
  { path: '/maps', label: 'Карты', icon: mapsIcon },
  { path: '/schemes', label: 'Схемы', icon: configurationsIcon },
  { path: '/constructor', label: 'Конструктор', icon: configurationsIcon },
  ...platformModules.flatMap((module) => module.routes.map((route) => ({
    adminOnly: route.adminOnly,
    hideInSidebar: route.hideInSidebar,
    icon: route.sidebarIcon,
    label: route.label,
    path: route.path,
  }))),
  { path: '/statistics', label: 'Статистика', icon: statisticsIcon, hideInSidebar: true },
  { path: '/profile', label: 'Личный кабинет', icon: usersIcon, hideInSidebar: true },
  { path: '/configurations', label: 'Конфигурации', icon: configurationsIcon },
  { path: '/reserves', label: 'Резервирование', icon: loggingIcon },
  { path: '/logging', label: 'Логирование', icon: loggingIcon, adminOnly: true },
  { path: '/audit-actions', label: 'Аудит действий', icon: loggingIcon, adminOnly: true },
] as const satisfies readonly AppRoute[]

export type AppRoutePath = (typeof appRoutes)[number]['path']

export function canAccessRoute(route: AppRoute, userRole?: string) {
  return !('adminOnly' in route && route.adminOnly) || userRole === 'Администратор'
}

export const mqttRoutes: AppRoute[] = [
  { path: '/mqtt-telemetry/analytics', label: 'Аналитика MQTT', icon: statisticsIcon },
  { path: '/mqtt-telemetry/devices', label: 'Устройства и графики', icon: monitoringIcon },
  { path: '/mqtt-telemetry/schemes', label: 'Схемы MQTT', icon: configurationsIcon },
  { path: '/mqtt-telemetry/messages', label: 'История сообщений', icon: loggingIcon },
  { path: '/mqtt-telemetry/configurations', label: 'Конфигурации MQTT', icon: configurationsIcon },
]
