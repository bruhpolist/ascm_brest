import { useEffect, useMemo, useState } from 'react'
import { PageContainer } from '../../../shared/ui/page-container'
import { StatisticsDashboard } from '../widgets/statistics-dashboard/ui/statistics-dashboard'
import { getAnalyticsSettings } from '../api/analytics-settings'
import {
  defaultAnalyticsSettings,
  type AnalyticsModuleSettings,
} from '../model/analytics-config'

export function AnalyticsModulePage() {
  const [settings, setSettings] = useState<AnalyticsModuleSettings>(
    defaultAnalyticsSettings,
  )

  useEffect(() => {
    getAnalyticsSettings()
      .then(setSettings)
      .catch(() => undefined)
  }, [])

  const visibleTabs = useMemo(
    () => settings.visibleTabs,
    [settings.visibleTabs],
  )

  return (
    <PageContainer>
      <StatisticsDashboard
        pages={settings.layoutMode === 'classic' ? undefined : settings.pages}
        visibleTabs={visibleTabs}
      />
    </PageContainer>
  )
}
