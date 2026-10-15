import { useEffect, useState } from 'react'
import { PageContainer } from '../../../shared/ui/page-container'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
import {
  mapActiveSession,
  type ActiveSession,
  type ApiActiveSession,
} from '../../../widgets/active-sessions/model/active-sessions'
import { ActiveSessionsWidget } from '../../../widgets/active-sessions/ui/active-sessions-widget'
import {
  defaultSecuritySettings,
  saveSecurityIcon,
  type SecuritySettings,
} from '../../../widgets/security-settings/model/security-settings'
import { SecuritySettingsGrid } from '../../../widgets/security-settings/ui/security-settings-grid'

export function SecurityPage() {
  const SaveIcon = saveSecurityIcon
  const [settings, setSettings] = useState<SecuritySettings>(defaultSecuritySettings)
  const [sessions, setSessions] = useState<ActiveSession[]>([])

  function loadSessions() {
    return apiFetch<ApiActiveSession[]>('/security/sessions').then((items) =>
      setSessions(items.map(mapActiveSession)),
    )
  }

  function loadSettings() {
    return apiFetch<SecuritySettings>('/security/settings').then(setSettings)
  }

  useEffect(() => {
    loadSettings().catch(() => undefined)
    loadSessions().catch(() => undefined)
  }, [])

  useEffect(() => connectRealtime((event) => {
    if (event.type === 'auth:changed') {
      loadSessions().catch(() => undefined)
    }

    if (event.type === 'security:changed') {
      loadSettings().catch(() => undefined)
    }
  }), [])

  function handleSettingChange(key: keyof SecuritySettings, value: boolean | number | string | string[]) {
    setSettings((currentSettings) => ({
      ...currentSettings,
      [key]: key === 'allowedIpAddresses' && typeof value === 'string'
        ? value.split(/[\n,]/).map((item) => item.trim()).filter(Boolean)
        : value,
    }))
  }

  async function handleSave() {
    const savedSettings = await apiFetch<SecuritySettings>('/security/settings', {
      method: 'PUT',
      json: settings,
    })
    setSettings(savedSettings)
  }

  async function handleTerminateAll() {
    await apiFetch<void>('/security/sessions', { method: 'DELETE' })
    setSessions([])
  }

  async function handleTerminateSession(id: string) {
    await apiFetch<void>(`/security/sessions/${id}`, { method: 'DELETE' })
    await loadSessions()
  }

  return (
    <PageContainer className="security-page">
      <header className="security-page__heading">
        <h1>Безопасность</h1>
        <p>Политики безопасности и управление сессиями</p>
      </header>

      <SecuritySettingsGrid settings={settings} onChange={handleSettingChange} />
      <ActiveSessionsWidget
        onTerminateAll={handleTerminateAll}
        onTerminateSession={handleTerminateSession}
        sessions={sessions}
      />

      <div className="security-page__actions">
        <button className="security-page__save" onClick={handleSave} type="button">
          <SaveIcon aria-hidden="true" size={16} strokeWidth={2} />
          <span>Сохранить настройки</span>
        </button>
      </div>
    </PageContainer>
  )
}
