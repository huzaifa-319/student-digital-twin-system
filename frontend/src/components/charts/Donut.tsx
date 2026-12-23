export type DonutSegment = {
  label: string;
  value: number;
  color: string;
  className: string;
};

export function Donut({ segments, total }: { segments: DonutSegment[]; total: number }) {
  let accumulated = 0;
  const stops = segments.map((segment) => {
    const start = accumulated;
    accumulated += total ? (segment.value / total) * 100 : 0;
    return `${segment.color} ${start}% ${accumulated}%`;
  });

  return (
    <div className="donut-wrap">
      <div className="donut" style={{ background: `conic-gradient(${stops.join(", ")})` }}>
        <div>
          <strong>{total.toLocaleString()}</strong>
          <span>students</span>
        </div>
      </div>
    </div>
  );
}
