import { useCountUp } from '../lib/use-count-up'

type CountUpNumberProps = {
  value: number
  decimals?: number
}

export function CountUpNumber({ value, decimals = 0 }: CountUpNumberProps) {
  const animatedValue = useCountUp(value, { decimals })

  return <>{animatedValue.toLocaleString('ru-RU', { maximumFractionDigits: decimals, minimumFractionDigits: decimals })}</>
}
