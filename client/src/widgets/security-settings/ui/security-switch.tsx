type SecuritySwitchProps = {
  enabled: boolean
  label: string
  onToggle?: () => void
}

export function SecuritySwitch({ enabled, label, onToggle }: SecuritySwitchProps) {
  return (
    <button
      aria-label={label}
      aria-pressed={enabled}
      className={enabled ? 'security-switch security-switch--enabled' : 'security-switch'}
      onClick={onToggle}
      type="button"
    >
      <span />
    </button>
  )
}
