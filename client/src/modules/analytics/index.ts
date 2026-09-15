export { AnalyticsAdminPage } from './ui/analytics-admin-page'
export { AnalyticsModulePage } from './ui/analytics-module-page'
export { confirmRepair, createRepair, deleteRepair, getRepairs, setRepairStatus, updateRepair } from './widgets/statistics-dashboard/api/repairs'
export { RepairDetailsModal } from './widgets/statistics-dashboard/ui/repairs/repair-details-modal'
export { StatisticsDashboard } from './widgets/statistics-dashboard/ui/statistics-dashboard'
export {
  analyticsIndustryLabels,
  analyticsPresetSettings,
  analyticsWidgets,
  defaultAnalyticsSettings,
  getAnalyticsWidget,
  type AnalyticsIndustry,
  type AnalyticsModuleSettings,
  type AnalyticsPageConfig,
  type AnalyticsWidget,
  type AnalyticsWidgetId,
} from './model/analytics-config'
export {
  statisticsTabs,
  type AiAnalysisRecord,
  type AiStatisticsAnalysis,
  type RepairTask,
  type StatisticsTab,
  type StatisticsTabId,
} from './widgets/statistics-dashboard/model/statistics-data'
