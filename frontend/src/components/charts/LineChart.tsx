type LineChartProps = {
  variant?: "blue" | "green";
  data?: { label: string; value: number }[];
};

export function LineChart({ variant = "blue", data }: LineChartProps) {
  const dynamic = data !== undefined;
  const pts = dynamic
    ? data
        .map((point, index) => {
          const x = data.length <= 1 ? 225 : (index / (data.length - 1)) * 450;
          const y = 110 - (Math.max(0, Math.min(100, point.value)) / 100) * 100;
          return `${x},${y}`;
        })
        .join(" ")
    : variant === "blue"
      ? "0,96 50,82 100,88 150,57 200,66 250,37 300,42 350,18 400,28 450,10"
      : "0,80 50,70 100,75 150,55 200,60 250,40 300,42 350,27 400,30 450,20";
  const strokeColor = variant === "blue" ? "#2563eb" : "#10b981";
  const points = pts.split(" ").filter(Boolean);

  return (
    <div className="line-chart">
      <div className="y-labels">
        {dynamic ? (
          <>
            <span>100%</span>
            <span>75%</span>
            <span>50%</span>
            <span>25%</span>
            <span>0%</span>
          </>
        ) : (
          <>
            <span>4.0</span>
            <span>3.5</span>
            <span>3.0</span>
            <span>2.5</span>
          </>
        )}
      </div>
      <svg viewBox="0 0 450 115" preserveAspectRatio="none">
        <defs>
          <linearGradient id={`grad-${variant}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={strokeColor} stopOpacity=".22" />
            <stop offset="1" stopColor={strokeColor} stopOpacity="0" />
          </linearGradient>
        </defs>
        {points.length > 1 && (
          <path
            d={`M${pts.replaceAll(" ", " L")} L450,115 L0,115Z`}
            fill={`url(#grad-${variant})`}
            stroke="none"
          />
        )}
        {points.length > 1 && (
          <polyline
            points={pts}
            fill="none"
            stroke={strokeColor}
            strokeWidth="3"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {points.map((p, i) => {
          const [x, y] = p.split(",");
          return (
            <circle
              key={i}
              cx={x}
              cy={y}
              r="3.5"
              fill="white"
              stroke={strokeColor}
              strokeWidth="2"
            />
          );
        })}
      </svg>
      <div
        className={`x-labels ${dynamic ? "dynamic" : ""}`}
        style={
          dynamic
            ? { gridTemplateColumns: `repeat(${Math.max(data.length, 1)}, minmax(0, 1fr))` }
            : undefined
        }
      >
        {dynamic ? (
          data.map((point, index) => (
            <span key={`${point.label}-${index}`} title={point.label}>
              {point.label}
            </span>
          ))
        ) : (
          <>
            <span>Fall '22</span>
            <span>Spring '23</span>
            <span>Fall '23</span>
            <span>Spring '24</span>
            <span>Fall '24</span>
          </>
        )}
      </div>
    </div>
  );
}
