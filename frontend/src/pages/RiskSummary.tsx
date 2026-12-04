import { ServerStatus, useRiskPanels } from "./analytics/RiskPanels";
import { t } from "../i18n/locale";
import { useEffect, useState } from "react";
import type { LiquidityAccount } from "./Liquidity";
import ReportLayout from "../components/ReportLayout";
import { Button, Switch, Spin } from "antd";
import { usePolicy } from "../api/policy";
import { ScopeFields, allScope } from "./analytics/ScopeSelect";
import { apiUrl } from "../api/mode";
import { useResource } from "../api/client";
import type { Page, Row } from "../api/types";
import { Failure } from "../components/Results";

interface Metric {
  key: string;
  name: string;
  value?: number;
  count?: boolean;
  note?: string;
}
function numeric(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}
function money(value: number) {
  const amount = Math.abs(value),
    suffix = amount >= 1e6 ? "M" : amount >= 1e3 ? "K" : "";
  return (
    (value < 0 ? "-$" : "$") +
    (amount / (suffix === "M" ? 1e6 : suffix === "K" ? 1e3 : 1)).toFixed(2) +
    suffix
  );
}
function MetricCard({
  metric,
  history,
  base,
}: {
  metric: Metric;
  history: Row[];
  base: Row | undefined;
}) {
  const { key, name, value, count, note } = metric;
  const baseline = numeric(base ? base[key] : history.at(-1)?.[key]);
  const delta =
    value !== undefined && baseline !== undefined && baseline !== 0
      ? ((value - baseline) / Math.abs(baseline)) * 100
      : undefined;
  const percent =
    delta === undefined
      ? undefined
      : (delta >= 0.05 ? "+" : "") +
        (Math.abs(delta) < 0.05 ? 0 : delta).toFixed(1) +
        "%";
  const series = history
    .map((r) => numeric(r[key]))
    .filter((v): v is number => v !== undefined);
  if (value !== undefined) series.push(value);
  const min = Math.min(...series),
    max = Math.max(...series);
  return (
    <div className="risk-indicator">
      <span>{name}</span>
      <strong>
        {value === undefined
          ? "—"
          : count
            ? value.toLocaleString("en-US")
            : money(value)}
      </strong>
      <small>{note ?? (count ? undefined : percent)}</small>
      {series.length > 1 && (
        <svg aria-hidden="true" viewBox="0 0 100 20" preserveAspectRatio="none">
          <polyline
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
            points={series
              .map((v, i) =>
                [
                  (i * 100) / (series.length - 1),
                  18 - ((v - min) / (max - min || 1)) * 16,
                ].join(","),
              )
              .join(" ")}
          />
        </svg>
      )}
    </div>
  );
}

export default function RiskSummary() {
  const [selection, setSelection] = useState("");
  const available = useResource<Page<Row>>(
    "/reports/hub-risk/totals-scoped?size=200",
  );
  const scopeQuery = selection
    ? "-scoped?scope=" + encodeURIComponent(selection) + "&"
    : "?";
  const totals = useResource<Page<Row>>(
    "/reports/hub-risk/totals" + scopeQuery + "size=1",
  );
  const history = useResource<Page<Row>>(
    "/reports/hub-risk/history" + scopeQuery + "size=200",
  );
  const lp = useResource<LiquidityAccount[]>("/liquidity");
  const risk = useRiskPanels(
    selection,
    history.data?.rows ?? [],
    lp.data ?? [],
  );
  const sources = [totals, history, lp];
  const [automatic, setAutomatic] = useState(true);
  const policy = usePolicy();
  useEffect(() => {
    if (!automatic) return;
    const timer = window.setInterval(
      () => {
        totals.reload();
        history.reload();
        lp.reload();
      },
      (policy?.refreshSec ?? 60) * 1000,
    );
    return () => window.clearInterval(timer);
  }, [automatic, policy?.refreshSec, totals.reload, history.reload, lp.reload]);
  if (sources.some((s) => s.loading)) return <Spin />;
  const error = sources.find((s) => s.error)?.error;
  if (error)
    return (
      <Failure error={error} retry={() => sources.forEach((s) => s.reload())} />
    );
  const row = totals.data?.rows[0] ?? {},
    v = (key: string) => numeric(row[key]);
  const equity = v("equity"),
    credit = v("credit"),
    bookA = v("abBookA");
  const actual =
    lp.data?.length && lp.data.every((r) => r.pnl !== null)
      ? lp.data.reduce((sum, r) => sum + Number(r.pnl), 0)
      : undefined;
  const ratio = (margin?: number) =>
    equity !== undefined && equity !== 0 && margin !== undefined
      ? ((margin / equity) * 100).toFixed(1) + "%"
      : undefined;
  const groups: { title: string; metrics: Metric[] }[] = [
    {
      title: t("净值与余额"),
      metrics: [
        { key: "equity", name: t("总净值"), value: equity },
        {
          key: "netEquity",
          name: t("净净值"),
          value:
            equity !== undefined && credit !== undefined
              ? equity - credit
              : undefined,
        },
        { key: "balance", name: t("总余额"), value: v("balance") },
      ],
    },
    {
      title: t("保证金与风险"),
      metrics: [
        {
          key: "margin",
          name: t("已用保证金"),
          value: v("margin"),
          note: ratio(v("margin")),
        },
        {
          key: "marginFree",
          name: t("可用保证金"),
          value: v("marginFree"),
          note: ratio(v("marginFree")),
        },
      ],
    },
    {
      title: t("账户活动"),
      metrics: [
        {
          key: "accounts",
          name: t("账户数"),
          value: v("accountCount"),
          count: true,
        },
        {
          key: "positions",
          name: t("持仓数"),
          value: v("openPositionCount"),
          count: true,
        },
        { key: "deposit", name: t("入金"), value: v("deposit") },
        { key: "withdrawal", name: t("出金"), value: v("withdrawal") },
        { key: "netDeposit", name: t("净入金"), value: v("netDeposit") },
      ],
    },
    {
      title: t("盈亏与交易"),
      metrics: [
        { key: "floating", name: t("总浮动盈亏"), value: v("floatingProfit") },
        {
          key: "floatChange",
          name: t("总浮盈变化"),
          value: v("floatingChange"),
        },
        {
          key: "todayClosed",
          name: t("今日已平仓盈亏"),
          value: v("todayClosedPnl"),
        },
        {
          key: "abook",
          name: t("LP 实际盈亏"),
          value: actual,
          note: t("全部 LP 合计"),
        },
        { key: "bbook", name: t("归因 B 仓盈亏"), value: v("abBookB") },
        { key: "totalPnl", name: t("总盈亏"), value: v("totalPnl") },
        {
          key: "turnover",
          name: t("今日成交额"),
          value: v("todayTurnoverUsd"),
        },
        {
          key: "lpcost",
          name: t("LP 成本"),
          value:
            !selection && actual !== undefined && bookA !== undefined
              ? -(actual + bookA)
              : undefined,
          note: t("估算对冲成本"),
        },
      ],
    },
  ];
  const base = available.data?.rows.find(
    (r) => r.scopeKey === (selection || '["","",""]'),
  )?.baseline as Row | undefined;
  const panels = groups.map((group, i) => ({
    id: ["equity", "margin", "activity", "profit"][i],
    title: group.title,
    width: [4, 3, 5, 12][i],
    height: i === 3 ? 7 : 8,
    fitSummary: true,
    content: (
      <div className="risk-indicators">
        {group.metrics.map((metric) => (
          <MetricCard
            key={metric.key}
            metric={metric}
            base={base}
            history={history.data?.rows ?? []}
          />
        ))}
      </div>
    ),
  }));
  return (
    <>
      <div className="table-toolbar">
        <ScopeFields
          rows={available.data?.rows ?? []}
          value={selection || allScope}
          onChange={(v) => setSelection(v === allScope ? "" : v)}
        />
        <label>
          <Switch size="small" checked={automatic} onChange={setAutomatic} />{" "}
          {t("自动刷新")}
        </label>
        <Button
          href={apiUrl(
            "/reports/hub-risk/exposure.csv" +
              (selection ? "?scope=" + encodeURIComponent(selection) : ""),
          )}
          download
        >
          {t("导出 CSV")}
        </Button>
        <Button
          onClick={() => {
            sources.forEach((s) => s.reload());
            risk.reload();
          }}
        >
          {t("刷新")}
        </Button>
      </div>
      <Failure error={available.error} retry={available.reload} />
      <ServerStatus server={risk.server} />
      <ReportLayout
        name="demo-risk-overview"
        panels={[...panels, ...risk.panels]}
      />
    </>
  );
}
