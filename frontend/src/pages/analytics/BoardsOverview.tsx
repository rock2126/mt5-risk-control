import { reportNumber } from "./reportNumbers";
import { useMemo, useState } from "react";
import { Button, Input, Select } from "antd";
import { useResource } from "../../api/client";
import { apiUrl } from "../../api/mode";
import type { Row } from "../../api/types";
import { Failure, ResultTable } from "../../components/Results";
import ReportLayout from "../../components/ReportLayout";
import { Kpis, money } from "./Kpis";
import { selectionLabel } from "./useReportSelection";
import FinanceSeries from "./FinanceSeries";
import { t } from "../../i18n/locale";
interface Choice {
  id: number;
  query: Record<string, string>;
}
interface Board {
  rows?: Row[];
  lossRows?: Row[];
  topProfit?: Row[];
  topLoss?: Row[];
  accountsTraded?: number;
  totalMatched?: number;
  winners?: number;
  losers?: number;
  totalPnlUsd?: number;
}
const clientCols = [
  "server",
  "login",
  "name",
  "country",
  "group",
  "pnlUsd",
  "todayPnlUsd",
  "pnlA",
  "pnlB",
  "trades",
  "closedLots",
];
const recentCols = ["server", "login", "name", "country", "pnlUsd"];
export default function BoardsOverview({ recent }: { recent: boolean }) {
  const ds = recent ? "hub-recent" : "hub-clients";
  const root = "/reports/" + ds;
  const choices = useResource<Choice[]>(
    root + "/details?section=" + (recent ? "recent-pnl" : "client-leaderboard"),
  );
  const exports = useResource<Choice[]>(
    recent ? null : root + "/details?section=client-leaderboard-export",
  );
  const options = (choices.data ?? []).filter(
    (c) => !recent || (c.query.from && c.query.to),
  );
  const [selected, setSelected] = useState<number>();
  const [search, setSearch] = useState("");
  const preferred = recent
    ? [...options].sort(
        (a, b) =>
          Date.parse(a.query.to) -
          Date.parse(a.query.from) -
          (Date.parse(b.query.to) - Date.parse(b.query.from)),
      )[0]
    : options.find((c) => !Object.keys(c.query).length);
  const active = selected ?? preferred?.id ?? options[0]?.id;
  const scope = options.find((c) => c.id === active)?.query;
  const full = exports.data?.find(
    (c) =>
      scope &&
      Object.keys(c.query).length === Object.keys(scope).length &&
      Object.entries(c.query).every(([k, v]) => scope[k] === v),
  );
  const snapshot = useResource<Board>(
    active ? root + "/details/" + active : null,
  );
  const data = snapshot.data;
  const filter = (rows: Row[]) =>
    rows.filter((row) =>
      [row.login, row.name, row.country, row.group, row.server].some((v) =>
        String(v ?? "")
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    );
  const profit = filter(
      (recent
        ? data?.rows?.filter((r) => Number(r.pnlUsd) > 0)
        : data?.topProfit) ?? [],
    ),
    loss = filter(
      (recent
        ? data?.lossRows?.filter((r) => Number(r.pnlUsd) < 0)
        : data?.topLoss) ?? [],
    );
  const top = useMemo(
    () =>
      [
        ...new Map(
          [...profit, ...loss].map((r) => [r.server + "/" + r.login, r]),
        ).values(),
      ]
        .sort((a, b) => Math.abs(Number(b.pnlUsd)) - Math.abs(Number(a.pnlUsd)))
        .slice(0, 15),
    [profit, loss],
  );
  const table = (rows: Row[], key: string) => (
    <ResultTable
      formatCell={reportNumber}
      pageSize={25}
      rows={rows}
      fields={recent ? recentCols : clientCols}
      captions={{ pnlUsd: t(recent ? "区间已实现盈亏（客户）" : "平仓盈亏（公司）"),
        todayPnlUsd: t("区间盈亏（公司）"), pnlA: t("A Book 盈亏（公司）"), pnlB: t("B Book 盈亏（公司）") }}
      loading={snapshot.loading}
      preferenceKey={ds + key}
    />
  );
  return (
    <>
      <div className="dealer-query">
        <Select
          aria-label={t("快照范围")}
          value={active}
          onChange={setSelected}
          style={{ minWidth: 240 }}
          options={options.map((c) => ({
            value: c.id,
            label: selectionLabel(c.query),
          }))}
        />
        <Input.Search
          style={{ width: 230 }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("账号、姓名或国家")}
          aria-label={t("筛选榜单")}
        />
        {active &&
          (recent ? ["boards"] : ["profit", "loss"]).map((side) => (
            <Button
              key={side}
              href={apiUrl(
                root +
                  "/boards.csv?" +
                  new URLSearchParams({
                    captureId: String(active),
                    search,
                    board: side === "boards" ? "profit" : side,
                  }),
              )}
            >
              {t(
                side === "boards"
                  ? "导出 CSV"
                  : side === "profit"
                    ? "导出盈利排行"
                    : "导出亏损排行",
              )}
            </Button>
          ))}
        {full && (
          <Button
            href={apiUrl(
              root +
                "/boards.csv?" +
                new URLSearchParams({
                  captureId: String(full.id),
                  board: "all",
                  search,
                }),
            )}
          >
            {t("导出全部账户")}
          </Button>
        )}
      </div>
      <Failure
        error={choices.error ?? snapshot.error}
        retry={() => {
          choices.reload();
          snapshot.reload();
        }}
      />
      <ReportLayout
        name={"demo-" + ds}
        panels={[
          {
            id: "kpi",
            fitSummary: true,
            title: t("区间汇总"),
            width: 12,
            height: 3,
            content: (
              <Kpis
                items={[
                  [
                    "交易账户",
                    data?.totalMatched ?? data?.accountsTraded ?? "—",
                  ],
                  ["盈利账户", data?.winners ?? "—"],
                  ["亏损账户", data?.losers ?? "—"],
                  [
                    "区间盈亏",
                    data?.totalPnlUsd == null ? "—" : money(data.totalPnlUsd),
                  ],
                ]}
              />
            ),
          },
          ...(recent
            ? [
                {
                  id: "chart",
                  title: t("账户盈亏 Top 15"),
                  width: 12,
                  height: 7,
                  content: (
                    <FinanceSeries
                      title={t("账户盈亏 Top 15")}
                      labels={top.map((r) => r.server + " / " + r.login)}
                      series={[
                        {
                          name: t("客户盈亏"),
                          values: top.map((r) => Number(r.pnlUsd)),
                          color: "#508bff",
                          signed: true,
                        },
                      ]}
                      onSelect={(i) => setSearch(String(top[i].login))}
                    />
                  ),
                },
              ]
            : []),
          {
            id: "profit",
            title: t("盈利排行"),
            width: 6,
            height: 14,
            content: table(profit, "profit"),
          },
          {
            id: "loss",
            title: t("亏损排行"),
            width: 6,
            height: 14,
            content: table(loss, "loss"),
          },
        ]}
      />
    </>
  );
}
