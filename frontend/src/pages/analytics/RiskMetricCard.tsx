import type { Row } from "../../api/types";
import "./riskMetrics.css";

export interface RiskMetric {
  key: string;
  name: string;
  value?: number;
  count?: boolean;
  note?: string;
  ratio?: number;
  chart?: "line" | "bars";
  signed?: boolean;
  muted?: boolean;
}

export function numeric(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function money(value: number) {
  const amount = Math.abs(value);
  const scale = amount >= 1e6 ? 1e6 : amount >= 1e3 ? 1e3 : 1;
  const suffix = scale === 1e6 ? "M" : scale === 1e3 ? "K" : "";
  return (value < 0 ? "-$" : "$") + (amount / scale).toFixed(2) + suffix;
}

function tone(value?: number) {
  if (value === undefined || value === 0) return undefined;
  return value > 0 ? "positive" : "negative";
}

function Trend({
  values,
  chart,
  color,
}: {
  values: number[];
  chart: "line" | "bars";
  color?: string;
}) {
  if (values.length < 2) return null;
  if (chart === "bars") {
    const min = Math.min(0, ...values);
    const max = Math.max(0, ...values);
    const y = (v: number) => 20 - ((v - min) / (max - min || 1)) * 20;
    return (
      <svg
        className="metric-trend"
        aria-hidden="true"
        viewBox="0 0 100 20"
        preserveAspectRatio="none"
      >
        {values.map((value, i) => (
          <rect
            key={i}
            x={((i + 0.18) * 100) / values.length}
            width={65 / values.length}
            y={Math.min(y(0), y(value))}
            height={Math.abs(y(value) - y(0))}
            data-tone={value < 0 ? "negative" : undefined}
            opacity={i === values.length - 1 ? 1 : 0.55}
          />
        ))}
      </svg>
    );
  }
  const min = Math.min(...values);
  const range = Math.max(...values) - min;
  const points = values.map((v, i) => [
    2 + (i * 96) / (values.length - 1),
    range ? 18 - ((v - min) * 16) / range : 10,
  ]);
  const path = points.map((point) => point.join(",")).join(" ");
  const last = points[points.length - 1];
  return (
    <svg
      className="metric-trend"
      data-tone={color}
      aria-hidden="true"
      viewBox="0 0 100 20"
      preserveAspectRatio="none"
    >
      <polygon points={"2,20 " + path + " 98,20"} opacity="0.16" />
      <polyline
        points={path}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={last[0]} cy={last[1]} r="1.8" />
    </svg>
  );
}

export function RiskMetricCard({
  metric,
  history,
  base,
}: {
  metric: RiskMetric;
  history: Row[];
  base?: Row;
}) {
  const { key, name, value, count, note, ratio, chart } = metric;
  const baseline = numeric(base ? base[key] : history.at(-1)?.[key]);
  const delta =
    value !== undefined && baseline !== undefined && baseline !== 0
      ? Number((((value - baseline) / Math.abs(baseline)) * 100).toFixed(1))
      : undefined;
  const change =
    delta === undefined ? "" : (delta > 0 ? "+" : "") + delta.toFixed(1) + "%";
  const series = history
    .slice(-7)
    .map((row) => numeric(row[key]))
    .filter((v): v is number => v !== undefined);
  if (value !== undefined) series.push(value);
  return (
    <div className="risk-indicator">
      <span>{name}</span>
      <strong
        data-tone={
          metric.muted ? "muted" : metric.signed ? tone(value) : undefined
        }
      >
        {value === undefined
          ? "—"
          : count
            ? value.toLocaleString("en-US")
            : money(value)}
      </strong>
      <small
        data-tone={
          ratio === undefined && !count && !note ? tone(delta) : undefined
        }
      >
        {note ??
          (ratio !== undefined ? ratio.toFixed(1) + "%" : count ? "" : change)}
      </small>
      {ratio !== undefined && (
        <div className="metric-meter" aria-hidden="true">
          <i style={{ width: Math.min(100, Math.max(0, ratio)) + "%" }} />
        </div>
      )}
      {chart && value !== undefined && (
        <Trend chart={chart} values={series} color={tone(delta)} />
      )}
    </div>
  );
}
