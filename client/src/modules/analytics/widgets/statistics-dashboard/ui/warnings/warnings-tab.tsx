import { useCallback, useEffect, useMemo, useState } from 'react'
import { connectRealtime } from '../../../../../../shared/api/http'
import { getWarnings, updateWarningActive } from '../../api/warnings'
import { warningAlerts, warningSummaryMetrics, type WarningAlert } from '../../model/statistics-data'
import { StatisticsPageHeader } from '../statistics-page-header'
import { WarningAlertCard } from './warning-alert-card'
import { WarningHistoryCard } from './warning-history-card'
import { WarningSummaryCard } from './warning-summary-card'
import { WarningsToolbar } from './warnings-toolbar'

type WarningsView = 'active' | 'history'

export function WarningsTab() {
  const [warnings, setWarnings] = useState<WarningAlert[]>(warningAlerts)
  const [activeView, setActiveView] = useState<WarningsView>('active')
  const [leavingIds, setLeavingIds] = useState<string[]>([])
  const [error, setError] = useState('')
  const [isLoading, setLoading] = useState(true)

  const loadWarnings = useCallback(() => {
    setError('')

    return getWarnings()
      .then(setWarnings)
      .catch((loadError) => {
        setError(loadError instanceof Error ? loadError.message : 'Не удалось загрузить оповещения')
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadWarnings()
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [loadWarnings])

  useEffect(() => connectRealtime((event) => {
    if (event.type === 'warnings:changed') {
      void loadWarnings()
    }
  }), [loadWarnings])

  const activeWarnings = warnings.filter((warning) => warning.active)
  const historyWarnings = warnings.filter((warning) => !warning.active)

  const summaryMetrics = useMemo(() => warningSummaryMetrics.map((metric) => {
    if (metric.id === 'resolved') {
      return { ...metric, value: historyWarnings.length }
    }

    return {
      ...metric,
      value: activeWarnings.filter((warning) => warning.severity === metric.id).length,
    }
  }), [activeWarnings, historyWarnings.length])

  function handleDismiss(id: string) {
    const dismissedWarning = warnings.find((warning) => warning.id === id)

    if (!dismissedWarning) {
      return
    }

    setLeavingIds((currentIds) => [...currentIds, id])

    window.setTimeout(() => {
      setWarnings((currentWarnings) => currentWarnings.map((warning) => (
        warning.id === id
          ? { ...warning, active: false, resolvedAt: new Date().toISOString() }
          : warning
      )))
      setLeavingIds((currentIds) => currentIds.filter((currentId) => currentId !== id))
      void updateWarningActive(id, false).catch(() => {
        setWarnings((currentWarnings) => currentWarnings.map((warning) => (warning.id === id ? dismissedWarning : warning)))
        setError('Не удалось перенести оповещение в историю')
      })
    }, 220)
  }

  return (
    <section className="warnings-tab motion-section" aria-label="Оповещения">
      <StatisticsPageHeader
        subtitle="Активные предупреждения и история событий"
        title="Оповещения"
      />

      <div className="warnings-summary-grid">
        {summaryMetrics.map((metric) => (
          <WarningSummaryCard key={metric.id} metric={metric} />
        ))}
      </div>

      <div className="statistics-warnings-panel">
        <WarningsToolbar
          activeCount={activeWarnings.length}
          activeTab={activeView}
          historyCount={historyWarnings.length}
          onTabChange={setActiveView}
        />

        {error ? <p className="warnings-tab__error">{error}</p> : null}
        {isLoading ? <p className="warnings-tab__loading">Загружаем оповещения...</p> : null}

        <div className={`warnings-list ${activeView === 'history' ? 'warnings-list--history' : ''}`}>
          {activeView === 'active'
            ? activeWarnings.map((alert) => (
              <WarningAlertCard
                alert={alert}
                isLeaving={leavingIds.includes(alert.id)}
                key={alert.id}
                onDismiss={handleDismiss}
              />
            ))
            : historyWarnings.map((alert) => (
              <WarningHistoryCard alert={alert} key={alert.id} />
            ))}
        </div>
      </div>
    </section>
  )
}
