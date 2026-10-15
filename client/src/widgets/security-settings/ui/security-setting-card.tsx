import type { SecuritySettingCard as SecuritySettingCardData, SecuritySettings } from '../model/security-settings'
import { SecurityNumberField } from './security-number-field'
import { SecuritySwitch } from './security-switch'

type SecuritySettingCardProps = {
  card: SecuritySettingCardData
  onChange: (key: keyof SecuritySettings, value: boolean | number | string | string[]) => void
}

export function SecuritySettingCard({ card, onChange }: SecuritySettingCardProps) {
  const Icon = card.icon

  return (
    <article className="security-card">
      <header className="security-card__header">
        <span className={`security-card__icon security-card__icon--${card.tone}`}>
          <Icon aria-hidden="true" size={16} strokeWidth={2} />
        </span>
        <h2>{card.title}</h2>
      </header>

      <div className="security-card__body">
        {card.rows.map((row) => (
          <div className="security-card__row" key={`${card.id}-${row.label}`}>
            <div className="security-card__label">
              <span>{row.label}</span>
              {'description' in row && row.description ? <small>{row.description}</small> : null}
            </div>

            {row.type === 'number' ? (
              <SecurityNumberField
                onChange={(value) => onChange(row.key, value)}
                value={row.value}
                unit={row.unit}
              />
            ) : null}

            {row.type === 'text' ? (
              <input
                className="security-text-field"
                onChange={(event) => onChange(row.key, event.target.value)}
                placeholder={row.placeholder}
                value={row.value}
              />
            ) : null}

            {row.type === 'switch' ? (
              <SecuritySwitch
                enabled={row.enabled}
                label={row.label}
                onToggle={() => onChange(row.key, !row.enabled)}
              />
            ) : null}

            {row.type === 'segments' ? (
              <div className="security-segments" aria-label={row.label}>
                {row.options.map((option) => (
                  <button
                    className={
                      option === row.activeOption
                        ? 'security-segments__button security-segments__button--active'
                        : 'security-segments__button'
                    }
                    key={option}
                    onClick={() => onChange(row.key, option)}
                    type="button"
                  >
                    {option}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </article>
  )
}
