type SecurityNumberFieldProps = {
  onChange?: (value: number) => void
  value: string
  unit: string
}

export function SecurityNumberField({ onChange, value, unit }: SecurityNumberFieldProps) {
  return (
    <div className="security-number-field">
      <input
        className="security-number-field__value"
        min={0}
        onChange={(event) => onChange?.(Number(event.target.value))}
        type="number"
        value={value}
      />
      <span className="security-number-field__unit">{unit}</span>
    </div>
  )
}
