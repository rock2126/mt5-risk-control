import { Empty, Spin } from "antd";
import { useResource } from "../../api/client";
import { Failure } from "../../components/Results";
import type { ReportPanel } from "../../components/ReportLayout";
import { t } from "../../i18n/locale";
import FinanceSeries from "./FinanceSeries";

interface BookPoint {
  at: string;
  aBook: number;
  bBook: number;
}
interface ServerPoint {
  at: string;
  server: string;
  pnl: number;
}
export function useSymbolHistory(
  enabled: boolean,
  choice: Record<string, string>,
  symbols: string[],
): ReportPanel[] {
  const query = new URLSearchParams(choice);
  symbols.forEach((s) => query.append("symbol", s));
  const root = "/reports/hub-symrisk/history/";
  const books = useResource<BookPoint[]>(
    enabled ? root + "books?" + query : null,
  );
  const servers = useResource<ServerPoint[]>(
    enabled
      ? root + "servers?" + new URLSearchParams({ server: choice.server ?? "" })
      : null,
  );
  if (!enabled) return [];
  const rows = books.data ?? [],
    points = servers.data ?? [];
  const dates = [...new Set(points.map((p) => p.at))];
  const names = [...new Set(points.map((p) => p.server))];
  const pnl = new Map(points.map((p) => [p.server + "/" + p.at, p.pnl]));
  const time = (s: string) => s.slice(5, 16).replace("T", " ");
  const empty = <Empty description={t("该次查询没有记录")} />;
  const title = t("分仓盈亏历史"),
    serverTitle = t("服务器整体盈亏历史");
  return [
    {
      id: "abpnl",
      title,
      width: 12,
      height: 8,
      content: books.error ? (
        <Failure error={books.error} />
      ) : books.loading ? (
        <Spin />
      ) : !rows.length ? (
        empty
      ) : (
        <FinanceSeries
          title={title}
          labels={rows.map((r) => time(r.at))}
          series={[
            {
              name: "A-Book",
              color: "#508bff",
              values: rows.map((r) => r.aBook),
              line: true,
            },
            {
              name: "B-Book",
              color: "#18c988",
              values: rows.map((r) => r.bBook),
              line: true,
            },
          ]}
        />
      ),
    },
    {
      id: "srvpnl",
      title: serverTitle,
      width: 12,
      height: 8,
      content: servers.error ? (
        <Failure error={servers.error} />
      ) : servers.loading ? (
        <Spin />
      ) : !points.length ? (
        empty
      ) : (
        <FinanceSeries
          title={serverTitle}
          labels={dates.map(time)}
          series={names.map((name, i) => ({
            name,
            color: ["#508bff", "#06b6d4", "#18c988", "#f55773"][i % 4],
            line: true,
            values: dates.map((at) => pnl.get(name + "/" + at) ?? null),
          }))}
        />
      ),
    },
  ];
}
