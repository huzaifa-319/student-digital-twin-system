export function Donut({ value, label, color = '#2563eb' }: { value: number; label: string; color?: string }) {
  return (
    <div className="donut-wrap">
      <div className="donut" style={{ background: `conic-gradient(${color} ${value * 3.6}deg, #eef2f7 0)` }}>
        <div>
          <strong>{value}%</strong>
          <span>{label}</span>
        </div>
      </div>
    </div>
  )
}
