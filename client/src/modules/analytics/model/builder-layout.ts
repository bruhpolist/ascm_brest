import {
  getAnalyticsWidget,
  type AnalyticsWidgetId,
  type AnalyticsWidgetLayout,
  type AnalyticsWidgetWidth,
} from './analytics-config'

export const widgetWidths: AnalyticsWidgetWidth[] = [3, 4, 6, 8, 12]
export const widgetHeights = [2, 3, 4, 5, 6, 8] as const
const chartWidgets = new Set<AnalyticsWidgetId>([
  'load-forecast',
  'substation-load',
  'risk-distribution',
  'risk-factors',
  'telemetry-history',
])

export function widgetLayout(
  id: AnalyticsWidgetId,
  layout?: AnalyticsWidgetLayout,
): Required<Pick<AnalyticsWidgetLayout, 'width' | 'height'>> &
  Pick<AnalyticsWidgetLayout, 'heightPx'> {
  const defaults = getAnalyticsWidget(id)?.defaultLayout
  return {
    width: layout?.width ?? defaults?.width ?? 6,
    ...(layout?.heightPx !== undefined ? { heightPx: layout.heightPx } : {}),
    height:
      layout?.height ??
      (chartWidgets.has(id) ? (defaults?.height ?? 3) : 'auto'),
  }
}

export const widgetHeightPixels = (height: number) =>
  height * 88 + (height - 1) * 16
export const exactWidgetHeight = (pixels: number) =>
  Math.round(Math.max(80, Math.min(5000, pixels)))
export function nearestWidgetWidth(columns: number) {
  return widgetWidths.reduce(
    (best, width) =>
      Math.abs(width - columns) < Math.abs(best - columns) ? width : best,
    widgetWidths[0],
  )
}

export function moveWidget(
  ids: AnalyticsWidgetId[],
  moving: AnalyticsWidgetId,
  target: AnalyticsWidgetId,
  after = false,
) {
  if (moving === target) return ids
  const next = ids.filter((id) => id !== moving)
  const index = next.indexOf(target)
  if (index < 0) return ids
  next.splice(index + Number(after), 0, moving)
  return next
}
