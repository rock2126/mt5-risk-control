import { t } from "../i18n/locale";
import { Empty, Spin } from "antd";
import { useResource } from "../api/client";
import { Failure } from "./Results";

const titles: Record<string, string> = {
  "hub-currency/rows": t("货币净敞口（USD）"),
  "hub-symrisk/rows": t("品种净名义金额（USD）"),
  "hub-nop/rows": t("预期对冲与 LP 仓位差额（品种原生单位）"),
  "hub-country/rows": t("国家区间盈亏（公司口径，USD）"),
  "hub-sympnl/rows": t("品种平仓盈亏（公司口径，USD）"),
  "hub-clients/topProfit": t("公司盈利排行（USD）"),
  "hub-clients/topLoss": t("公司亏损排行（USD）"),
  "hub-eodpos/rows": t("按品种浮动盈亏（账户原币）"),
  "hub-open/positions": t("按品种浮动盈亏（客户口径，USD）"),
  "hub-daily/rows": t("日度盈亏（公司口径，USD）"),
};
export default function ReportChart({
  path,
  query,
  onSelect,
}: {
  path: string;
  query: string;
  onSelect?: (label: string) => void;
}) {
  const title = titles[path];
  const chart = useResource<{ label: string; value: number }[]>(
    title ? "/reports/" + path + "/chart?" + query : null,
  );
  if (!title) return null;
  const points = chart.data ?? [];
  const peak = Math.max(1, ...points.map((p) => Math.abs(p.value)));
  const money = (v: number) =>
    v.toLocaleString("zh-CN", { maximumFractionDigits: 2 });
  return (
    <section className="series-chart">
      <h2>{title}</h2>
      <Failure error={chart.error} retry={chart.reload} />
      {chart.loading ? (
        <Spin size="small" />
      ) : !points.length ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={t("没有匹配的数据")}
        />
      ) : (
        <div className="chart-points">
          {points.map((p) => (
            <div key={p.label} className="chart-point">
              {onSelect ? (
                <button onClick={() => onSelect(p.label)}>{p.label}</button>
              ) : (
                <span>{p.label}</span>
              )}
              <div className="bar-axis">
                <i
                  className={p.value < 0 ? "loss" : "gain"}
                  style={{ width: (Math.abs(p.value) / peak) * 50 + "%" }}
                />
              </div>
              <span>{money(p.value)}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
