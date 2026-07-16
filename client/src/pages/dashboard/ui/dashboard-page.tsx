import { OverviewSection } from '../../../widgets/dashboard-overview/ui/overview-section'
import { LoadChartSection } from '../../../widgets/load-chart/ui/load-chart-section'
import { SystemEventsSection } from '../../../widgets/system-events/ui/system-events-section'

export function DashboardPage() {
  return (
    <div className="dashboard-page">
      <OverviewSection />
      <LoadChartSection />
      <SystemEventsSection />
    </div>
  )
}
