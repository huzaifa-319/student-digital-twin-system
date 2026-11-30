export function LineChart({ variant = 'blue' }: { variant?: 'blue' | 'green' }) {
  const pts =
    variant === 'blue'
      ? '0,96 50,82 100,88 150,57 200,66 250,37 300,42 350,18 400,28 450,10'
      : '0,80 50,70 100,75 150,55 200,60 250,40 300,42 350,27 400,30 450,20'
  const strokeColor = variant === 'blue' ? '#2563eb' : '#10b981'

  return (
    <div className="line-chart">
      <div className="y-labels">
        <span>4.0</span>
        <span>3.5</span>
        <span>3.0</span>
        <span>2.5</span>
      </div>
      <svg viewBox="0 0 450 115" preserveAspectRatio="none">
        <defs>
          <linearGradient id={`grad-${variant}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={strokeColor} stopOpacity=".22" />
            <stop offset="1" stopColor={strokeColor} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`M${pts.replaceAll(' ', ' L')} L450,115 L0,115Z`} fill={`url(#grad-${variant})`} stroke="none" />
        <polyline
          points={pts}
          fill="none"
          stroke={strokeColor}
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
        />
        {pts.split(' ').map((p, i) => {
          const [x, y] = p.split(',')
          return <circle key={i} cx={x} cy={y} r="3.5" fill="white" stroke={strokeColor} strokeWidth="2" />
        })}
      </svg>
      <div className="x-labels">
        <span>Fall '22</span>
        <span>Spring '23</span>
        <span>Fall '23</span>
        <span>Spring '24</span>
        <span>Fall '24</span>
      </div>
    </div>
  )
}
