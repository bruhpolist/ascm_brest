import { createElement, type ReactElement } from 'react'
import statisticsIcon from '../assets/figma/sidebar/statistics.svg'
import { AnalyticsAdminPage, AnalyticsModulePage } from './analytics'

export type PlatformModuleRoute = {
  adminOnly?: boolean
  element: ReactElement
  hideInSidebar?: boolean
  label: string
  path: string
  sidebarIcon: string
}

export type PlatformModule = {
  id: string
  name: string
  routes: PlatformModuleRoute[]
}

export const analyticsModule: PlatformModule = {
  id: 'extbel-analytics',
  name: 'ExtBel Analytics',
  routes: [
    {
      element: createElement(AnalyticsModulePage),
      label: 'Аналитика',
      path: '/analytics',
      sidebarIcon: statisticsIcon,
    },
    {
      adminOnly: true,
      element: createElement(AnalyticsAdminPage),
      label: 'Настройки аналитики',
      path: '/analytics/settings',
      sidebarIcon: statisticsIcon,
    },
  ],
}

export const platformModules = [
  analyticsModule,
]
