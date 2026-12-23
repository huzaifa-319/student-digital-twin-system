import type { IconName } from "../../types";
import { Icon } from "./Icon";

type MetricProps = {
  label: string;
  value: string;
  change?: string;
  caption?: string;
  icon: IconName;
  tone: string;
};

export function Metric({ label, value, change, caption, icon, tone }: MetricProps) {
  const safeChange = change ?? "";

  return (
    <div className="card metric">
      <div className={`metric-icon ${tone}`}>
        <Icon name={icon} size={21} />
      </div>

      <div className="metric-top">
        <span>{label}</span>

        <button type="button">
          <Icon name="more" size={17} />
        </button>
      </div>

      <strong>{value}</strong>

      <p>
        <span
          className={
            safeChange.startsWith("+")
              ? "positive"
              : safeChange.startsWith("-")
                ? "negative"
                : ""
          }
        >
          {safeChange || "—"}
        </span>{" "}
        {caption ?? "vs last semester"}
      </p>
    </div>
  );
}
