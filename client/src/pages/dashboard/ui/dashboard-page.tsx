import { PageContainer } from '../../../shared/ui/page-container'
import { OverviewSection } from '../../../widgets/dashboard-overview/ui/overview-section'
import { LoadChartSection } from '../../../widgets/load-chart/ui/load-chart-section'
import { SystemEventsSection } from '../../../widgets/system-events/ui/system-events-section'

export function DashboardPage() {
  return (
    <PageContainer className="dashboard-page">
      <OverviewSection />
      <LoadChartSection />
      <SystemEventsSection />
    </PageContainer>
  )
}
