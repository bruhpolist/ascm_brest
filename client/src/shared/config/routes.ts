import { figmaAssets } from './figma-assets'

export const appRoutes = [
  { path: '/', label: 'Главная', icon: figmaAssets.sidebar.icons[0] },
  { path: '/users', label: 'Пользователи', icon: figmaAssets.sidebar.icons[1], adminOnly: true },
  { path: '/roles', label: 'Роли и права', icon: figmaAssets.sidebar.icons[2], adminOnly: true },
  { path: '/security', label: 'Безопасность', icon: figmaAssets.sidebar.icons[4], adminOnly: true },
  { path: '/integrations', label: 'Интеграции', icon: figmaAssets.sidebar.icons[5] },
  { path: '/devices', label: 'Устройства', icon: figmaAssets.sidebar.icons[6] },
  { path: '/maps', label: 'Карты', icon: figmaAssets.sidebar.icons[7] },
  { path: '/statistics', label: 'Статистика', icon: figmaAssets.sidebar.icons[8] },
  { path: '/monitoring', label: 'Мониторинг', icon: figmaAssets.sidebar.icons[9] },
  { path: '/configurations', label: 'Конфигурации', icon: figmaAssets.sidebar.icons[10] },
  { path: '/logging', label: 'Логирование', icon: figmaAssets.sidebar.icons[11], adminOnly: true },
] as const

export type AppRoutePath = (typeof appRoutes)[number]['path']

export function canAccessRoute(route: (typeof appRoutes)[number], userRole?: string) {
  return !('adminOnly' in route && route.adminOnly) || userRole === 'Администратор'
}
