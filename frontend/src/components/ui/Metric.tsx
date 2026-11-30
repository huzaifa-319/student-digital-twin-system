import type { IconName } from '../../types'
import { Icon } from './Icon'

type MetricProps = {
  label: string
  value: string
  change: string
  icon: IconName
  tone: string
}

export function Metric({ label, value, change, icon, tone }: MetricProps) {
  return (
    <div className="card metric">
      <div className={`metric-icon ${tone}`}>
        <Icon name={icon} size={21} />
      </div>
      <div className="metric-top">
        <span>{label}</span>
        <button>
          <Icon name="more" size={17} />
        </button>
      </div>
      <strong>{value}</strong>
      <p>
        <span className={change.startsWith('+') ? 'positive' : change.startsWith('-') ? 'negative' : ''}>
          {change}
        </span>{' '}
        vs last semester
      </p>
    </div>
  )
}
