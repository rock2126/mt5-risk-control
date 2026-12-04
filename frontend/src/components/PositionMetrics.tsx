import { t } from "../i18n/locale";
import { Statistic } from "antd";
import { useResource } from "../api/client";
import { Failure } from "./Results";
export default function PositionMetrics({
  dataset,
  query,
}: {
  dataset: string;
  query: string;
}) {
  const result = useResource<{ trades: number; lots: number; pnlUsd: number }>(
    "/reports/" + dataset + "/positions/metrics?" + query,
  );
  const stats = result.data;
  return (
    <>
      <Failure error={result.error} retry={result.reload} />
      <div className="metrics">
        <div className="metric">
          <Statistic
            loading={result.loading}
            title={dataset === "hub-open" ? t("当前持仓") : t("平仓笔数")}
            value={stats?.trades ?? "—"}
          />
        </div>
        <div className="metric">
          <Statistic
            loading={result.loading}
            title={t("总手数")}
            value={stats?.lots ?? "—"}
          />
        </div>
        <div className="metric">
          <Statistic
            loading={result.loading}
            title={
              dataset === "hub-open"
                ? t("浮动盈亏（客户，USD）")
                : t("含费用净盈亏（客户，USD）")
            }
            value={stats?.pnlUsd ?? "—"}
            precision={2}
          />
        </div>
      </div>
    </>
  );
}
