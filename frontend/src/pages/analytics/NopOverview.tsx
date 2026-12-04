import { useState } from "react";
import { Button, Select, Tag } from "antd";
import { useResource } from "../../api/client";
import { apiUrl } from "../../api/mode";
import type { Page, Row } from "../../api/types";
import { Failure, ResultTable } from "../../components/Results";
import ReportLayout from "../../components/ReportLayout";
import { Kpis } from "./Kpis";
import FinanceSeries from "./FinanceSeries";
import { t } from "../../i18n/locale";
interface Choice {
  id: number;
  subject: string;
}
function useCoreSnapshot(section: string, core: string) {
  const options = useResource<Choice[]>(
    "/reports/hub-nop/details?" +
      new URLSearchParams({ section, subject: core }),
  );
  const id = options.data?.find((o) => o.subject === core)?.id;
  return useResource<Row[]>(id ? "/reports/hub-nop/details/" + id : null);
}
export default function NopOverview() {
  const data = useResource<Page<Row>>("/reports/hub-nop/rows?size=200");
  const rows = data.data?.rows ?? [];
  const [selection, select] = useState<string>();
  const core = selection ?? String(rows[0]?.coreSymbol ?? "");
  const selected = rows.find((r) => r.coreSymbol === core);
  const history = useCoreSnapshot("nop-history", core),
    accounts = useCoreSnapshot("nop-detail", core);
  const lpNames = [
    ...new Set(
      rows.flatMap((r) =>
        ((r.byLp as Row[]) ?? []).map((lp) => String(lp.displayName)),
      ),
    ),
  ];
  const expanded = rows.map((r) => ({
    ...r,
    ...Object.fromEntries(
      ((r.byLp as Row[]) ?? []).map((lp) => [String(lp.displayName), lp.units]),
    ),
  }));
  const hist = history.data ?? [];
  return (
    <>
      <div className="dealer-query">
        <Select
          value={core || undefined}
          aria-label={t("核心品种")}
          onChange={select}
          options={rows.map((r) => ({
            value: String(r.coreSymbol),
            label: String(r.coreSymbol),
          }))}
        />
        <Button
          onClick={() => {
            data.reload();
            accounts.reload();
            history.reload();
          }}
        >
          {t("刷新")}
        </Button>
        <Button href={apiUrl("/reports/hub-nop/overview.csv")}>
          {t("导出 CSV")}
        </Button>
      </div>
      <Failure error={data.error ?? history.error ?? accounts.error} />
      <ReportLayout
        name="demo-nop"
        panels={[
          {
            id: "kpi",
            fitSummary: true,
            title: t("汇总"),
            width: 12,
            height: 3,
            content: (
              <Kpis
                items={[
                  ["核心品种", rows.length],
                  ["流动性提供商", lpNames.length],
                  ["超出容差", rows.filter((r) => r.highlighted).length],
                  ["独立品种", rows.filter((r) => r.standalone).length],
                ]}
              />
            ),
          },
          {
            id: "table",
            title: t("对冲差额明细"),
            width: 8,
            height: 12,
            content: (
              <ResultTable
                rows={expanded}
                fields={[
                  "coreSymbol",
                  "expectedAUnits",
                  ...lpNames,
                  "diffUnits",
                  "sweepUnits",
                  "serverNetUnits",
                ]}
                loading={data.loading}
                preferenceKey="nop-positions"
              />
            ),
          },
          {
            id: "spark",
            title: t("对冲差额历史") + " · " + core,
            width: 4,
            height: 12,
            content: hist.length ? (
              <FinanceSeries
                title={t("对冲差额历史")}
                labels={hist.map((r) => String(r.ts))}
                series={["expectedAUnits", "lpTotalUnits", "diffUnits"].map(
                  (k, i) => ({
                    name: t(["预期对冲", "LP 净仓", "差额"][i]),
                    values: hist.map((r) => Number(r[k])),
                    color: ["#508bff", "#18c988", "#f59e0b"][i],
                    line: true,
                  }),
                )}
              />
            ) : (
              <Tag>{t("该次查询没有记录")}</Tag>
            ),
          },
          {
            id: "servers",
            title: t("按服务器") + " · " + core,
            width: 6,
            height: 8,
            content: (
              <ResultTable
                rows={(selected?.byServer as Row[]) ?? []}
                fields={[
                  "server",
                  "platform",
                  "expectedAUnits",
                  "clientNetUnits",
                ]}
                loading={data.loading}
              />
            ),
          },
          {
            id: "accounts",
            title: t("账户明细") + " · " + core,
            width: 6,
            height: 8,
            content: (
              <ResultTable
                rows={accounts.data ?? []}
                fields={[
                  "server",
                  "login",
                  "name",
                  "group",
                  "fractionA",
                  "netLots",
                  "floatingUsd",
                ]}
                loading={accounts.loading}
              />
            ),
          },
        ]}
      />
    </>
  );
}
