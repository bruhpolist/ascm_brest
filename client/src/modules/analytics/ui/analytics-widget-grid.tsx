import { type CSSProperties, type ReactNode } from 'react'
import { widgetHeightPixels, widgetLayout } from '../model/builder-layout'
import type {
  AnalyticsWidgetId,
  AnalyticsWidgetLayout,
} from '../model/analytics-config'
import './analytics-builder.css'

// Ordinary rows keep additions in reading order and start a full new row at
// the leading edge. No quantized row spans or masonry backfilling.
export function AnalyticsWidgetGrid({ children }: { children: ReactNode }) {
  return <div className="analytics-widget-grid">{children}</div>
}

export function AnalyticsWidgetSurface({
  id,
  layout,
  children,
  previewHeight,
}: {
  id: AnalyticsWidgetId
  layout?: AnalyticsWidgetLayout
  children: ReactNode
  previewHeight?: number
}) {
  const size = widgetLayout(id, layout)
  const height =
    previewHeight ??
    size.heightPx ??
    (size.height === 'auto' ? undefined : widgetHeightPixels(size.height))
  return (
    <div
      className={`analytics-widget-surface ${height === undefined ? 'analytics-widget-surface--auto' : ''}`}
      style={{ height } as CSSProperties}
    >
      <div className="analytics-widget-surface__content">{children}</div>
    </div>
  )
}
