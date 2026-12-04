import { reportNumber } from "./reportNumbers";
import { Empty } from "antd";
import { useResource } from "../../api/client";
import type { Row } from "../../api/types";
import type { ReportPanel } from "../../components/ReportLayout";
import { Failure, ResultTable } from "../../components/Results";
import { t } from "../../i18n/locale";
import FinanceSeries, { type Series } from "./FinanceSeries";

type Query = Record<string, string>;
interface Capture {
  id: number;
  query: Query;
}
function useExactCapture(section: string, query: Query) {
  const base = "/reports/hub-country/details";
  const captures = useResource<Capture[]>(
    section ? base + "?section=" + section : null,
  );
  const choice = captures.data?.find(
    (c) =>
      Object.keys(c.query).length === Object.keys(query).length &&
      Object.entries(query).every(([k, v]) => c.query[k] === v),
  );
  const report = useResource<Row[]>(choice ? base + "/" + choice.id : null);
  return {
    rows: report.data ?? [],
    loading: captures.loading || report.loading,
    error: captures.error ?? report.error,
  };
}

export function useCountryPanels(
  active: boolean,
  query: Query,
  countries: string[],
): ReportPanel[] {
  const dimensions = { ...query };
  if (countries.length) dimensions.countries = [...countries].sort().join(",");
  const daily = useExactCapture(active ? "country-daily" : "", dimensions);
  const symbols = useExactCapture(
    active ? "country-symbol-pnl" : "",
    dimensions,
  );
  if (!active) return [];
  const chart = (
    id: string,
    title: string,
    data: Row[],
    axis: string,
    lines: [string, string, string, boolean?][],
    error?: string,
  ): ReportPanel => ({
    id,
    title: t(title),
    width: 4,
    height: 8,
    content: error ? (
      <Failure error={error} />
    ) : data.length ? (
      <FinanceSeries
        title={t(title)}
        labels={data.map((row) => String(row[axis]))}
        series={lines.map(([key, name, color, line]): Series => ({
          name: t(name),
          color,
          line,
          values: data.map((r) => (r[key] == null ? null : Number(r[key]))),
        }))}
      />
    ) : (
      <Empty description={t("该次查询没有记录")} />
    ),
  });
  const top = (key: string) =>
    symbols.rows
      .filter((row) =>
        key === "intervalPnlUsd" ? row[key] != null : Number(row[key]) > 0,
      )
      .sort((a, b) => Math.abs(Number(b[key])) - Math.abs(Number(a[key])))
      .slice(0, 10);
  return [
    chart(
      "dailyvol",
      "日成交额",
      daily.rows,
      "date",
      [["volumeUsd", "成交额（USD）", "#508bff"]],
      daily.error,
    ),
    chart(
      "dailyflows",
      "每日出入金",
      daily.rows,
      "date",
      [
        ["depositUsd", "入金", "#18c988"],
        ["withdrawalUsd", "出金", "#f55773"],
        ["netDepositUsd", "净入金", "#06b6d4", true],
      ],
      daily.error,
    ),
    chart(
      "dailyinterval",
      "每日区间盈亏（公司）",
      daily.rows,
      "date",
      [["dayTotalUsd", "区间盈亏", "#508bff"]],
      daily.error,
    ),
    chart("topvolume", "品种成交额排行", top("tradeVolumeUsd"), "symbol", [
      ["tradeVolumeUsd", "成交额（USD）", "#508bff"],
    ]),
    chart("topinterval", "品种盈亏排行", top("intervalPnlUsd"), "symbol", [
      ["intervalPnlUsd", "区间盈亏", "#06b6d4"],
    ]),
    chart("toplots", "品种手数排行", top("lots"), "symbol", [
      ["lots", "已平手数", "#18c988"],
    ]),
    {
      id: "symtable",
      title: t("品种盈亏"),
      width: 12,
      height: 9,
      content: (
        <>
          <Failure error={symbols.error} />
          <ResultTable
            formatCell={reportNumber}
            rows={symbols.rows}
            fields={[
              "symbol",
              "positions",
              "lots",
              "tradeVolumeUsd",
              "pnlUsd",
              "intervalPnlUsd",
              "dpm",
              "clientWinRate",
            ]}
            pageSize={25}
            loading={symbols.loading}
            preferenceKey="country-symbols"
          />
        </>
      ),
    },
  ];
}
