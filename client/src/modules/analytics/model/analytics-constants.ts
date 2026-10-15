import { statisticsTabs } from '../widgets/statistics-dashboard/model/statistics-data'
import { analyticsWidgets, type AnalyticsWidget, type AnalyticsWidgetId } from './analytics-config'

export const analyticsConstructorWidgets: AnalyticsWidget[] = analyticsWidgets.filter((widget) => (
  widget.availableInConstructor !== false
))

export const analyticsConstructorWidgetIds: AnalyticsWidgetId[] = analyticsConstructorWidgets.map((widget) => widget.id)

export const analyticsConstructorWidgetGroups = statisticsTabs
  .filter((tab) => tab.id !== 'transport')
  .map((tab) => ({
    id: tab.id,
    title: tab.label,
    widgets: analyticsConstructorWidgets.filter((widget) => widget.defaultTab === tab.id),
  }))
  .filter((group) => group.widgets.length > 0)
