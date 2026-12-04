import { Select, Tag } from "antd";
import { useState } from "react";
import { useResource } from "../../api/client";
import type { Page, Row } from "../../api/types";
import { Failure, ResultTable } from "../../components/Results";
import type { ReportPanel } from "../../components/ReportLayout";
import type { LiquidityAccount } from "../Liquidity";
import { t } from "../../i18n/locale";
import FinanceSeries from "./FinanceSeries";
import { allScope } from "./ScopeSelect";

export function ServerStatus({ server }: { server?: string }) {
  const read = useResource<Page<Row>>("/reports/hub-risk/risk-status?size=200");
  return (
    <div className="risk-servers">
      <strong>{t("服务器状态")}</strong>
      <Failure error={read.error} />
      {(read.data?.rows ?? [])
        .filter((r) => !server || r.server === server)
        .map((r) => (
          <span key={String(r.server)} title={String(r.lastSnapUtc)}>
            <Tag
              color={
                ["ok", "online"].includes(String(r.state).toLowerCase())
                  ? "green"
                  : "gold"
              }
            >
              {String(r.state)}
            </Tag>
            {String(r.server)} <small>{Number(r.ageSec)} s</small>
          </span>
        ))}
    </div>
  );
}

const exceptionNames: Record<string, string> = {
  limitBreach: "限额超限",
  hedgeMismatch: "对冲差额",
  lpAlerts: "LP 告警",
  dataStale: "数据过期",
};
export function useRiskPanels(
  selection: string,
  history: Row[],
  accounts: LiquidityAccount[],
) {
  const [days, setDays] = useState(7);
  const scope = new URLSearchParams({
    scope: selection || allScope,
    size: "200",
  });
  const exposure = useResource<Page<Row>>(
    "/reports/hub-risk/exposure-scoped?" + scope,
  );
  const currencies = useResource<Page<Row>>(
    "/reports/hub-currency/currency-scoped?" + scope,
  );
  const exceptions = useResource<Page<Row>>(
    "/reports/hub-risk/risk-exceptions",
  );
  const [server] = JSON.parse(selection || allScope) as string[];
  const serverRows = useResource<Page<Row>>(
    "/reports/hub-risk/servers?" +
      new URLSearchParams(server ? { server } : {}),
  );
  const points = [...history]
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(-days);
  const panels: ReportPanel[] = [
    {
      id: "exceptions",
      title: t("盈亏异常（全平台，24 小时）"),
      width: 6,
      height: 7,
      content: (
        <>
          <Failure error={exceptions.error} />
          <div className="exception-cards">
            {(exceptions.data?.rows ?? []).map((r) => (
              <div key={String(r.key)}>
                <small>
                  {t(exceptionNames[String(r.key)] ?? String(r.key))}
                </small>
                <strong>{r.available === false ? "—" : String(r.count)}</strong>
                <span>
                  Δ{" "}
                  {r.available === false
                    ? "—"
                    : Number(r.count) - Number(r.prevCount)}
                </span>
              </div>
            ))}
          </div>
          <a href="#/alerts">{t("查看全部告警")}</a>
        </>
      ),
    },
    {
      id: "trend",
      title: t("盈亏趋势"),
      width: 6,
      height: 7,
      content: (
        <>
          <Select
            aria-label={t("趋势天数")}
            value={days}
            onChange={setDays}
            size="small"
            options={[7, 30].map((d) => ({ label: d + "D", value: d }))}
          />
          <FinanceSeries
            title={t("盈亏趋势")}
            labels={points.map((p) => String(p.date))}
            series={[
              ["totalPnl", t("总盈亏"), "#508bff"],
              ["bbook", "B-Book", "#06b6d4"],
            ].map(([key, name, color]) => ({
              name,
              color,
              line: true,
              values: points.map((p) =>
                p[key] == null ? null : Number(p[key]),
              ),
            }))}
          />
        </>
      ),
    },
    {
      id: "currency",
      title: t("货币敞口"),
      width: 6,
      height: 9,
      content: (
        <>
          <Failure error={currencies.error} />
          <ResultTable
            rows={currencies.data?.rows ?? []}
            fields={["currency", "netVolume", "netUsd", "coverage"]}
            loading={currencies.loading}
            pageSize={10}
          />
          <a href="#/hub-currency">{t("货币敞口明细")}</a>
        </>
      ),
    },
    {
      id: "liquidity",
      title: t("LP 资金"),
      width: 6,
      height: 9,
      content: (
        <>
          <ResultTable
            rows={accounts.map((a) => ({
              ...a,
              current: a.snapshotEquity ?? a.manualCurrent,
            }))}
            fields={["label", "beginning", "netDeposit", "current", "pnl"]}
            loading={false}
          />
          <a href="#/liquidity">{t("流动性提供商")}</a>
        </>
      ),
    },
    {
      id: "exposure",
      title: t("品种敞口"),
      width: 12,
      height: 10,
      content: (
        <>
          <Failure error={exposure.error} />
          <ResultTable
            rows={exposure.data?.rows ?? []}
            fields={[
              "symbol",
              "longVolume",
              "shortVolume",
              "netVolume",
              "netNotional",
              "positionCount",
              "floatingUsd",
              "todayPnl",
            ]}
            loading={exposure.loading}
            preferenceKey="risk-exposure"
            pageSize={25}
          />
        </>
      ),
    },
    {
      id: "servers",
      title: t("服务器汇总"),
      width: 12,
      height: 8,
      content: (
        <>
          <Failure error={serverRows.error} />
          <ResultTable
            rows={serverRows.data?.rows ?? []}
            fields={[
              "server",
              "accountCount",
              "openPositionCount",
              "equity",
              "balance",
              "margin",
              "marginFree",
              "todayClosedPnl",
            ]}
            loading={serverRows.loading}
          />
        </>
      ),
    },
  ];
  return {
    server,
    panels,
    reload() {
      exposure.reload();
      currencies.reload();
      exceptions.reload();
      serverRows.reload();
    },
  };
}
