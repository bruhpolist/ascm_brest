import {
  getSecuritySettingCards,
  type SecuritySettings,
} from '../model/security-settings'
import { SecuritySettingCard } from './security-setting-card'

type SecuritySettingsGridProps = {
  settings: SecuritySettings
  onChange: (key: keyof SecuritySettings, value: boolean | number | string | string[]) => void
}

export function SecuritySettingsGrid({ settings, onChange }: SecuritySettingsGridProps) {
  const order = ['password-policy', 'blocking', 'sessions']
  const securitySettingCards = getSecuritySettingCards(settings).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))

  return (
    <section className="security-settings-grid" aria-label="Настройки безопасности">
      {securitySettingCards.map((card) => (
        <SecuritySettingCard card={card} key={card.id} onChange={onChange} />
      ))}
    </section>
  )
}
