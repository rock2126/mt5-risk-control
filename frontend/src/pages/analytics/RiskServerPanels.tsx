import { Empty, Spin } from "antd";
import type { Row } from "../../api/types";
import { t } from "../../i18n/locale";
import { money } from "./Kpis";

export function TurnoverRanking({
  rows,
  loading,
}: {
  rows: Row[];
  loading: boolean;
}) {
  if (loading) return <Spin />;
  const ranked = rows
    .flatMap(({ symbol, tradeVolumeUsd }) =>
      typeof symbol === "string" &&
      typeof tradeVolumeUsd === "number" &&
      tradeVolumeUsd >= 0
        ? [{ symbol, turnover: tradeVolumeUsd }]
        : [],
    )
    .sort((a, b) => b.turnover - a.turnover || a.symbol.localeCompare(b.symbol))
    .slice(0, 20);
  if (!ranked.length) return <Empty description={t("没有匹配的记录")} />;
  return (
    <ol className="turnover-ranking">
      {ranked.map(({ symbol, turnover }) => (
        <li key={symbol}>
          <span>{symbol}</span>
          <span aria-hidden="true" className="turnover-track">
            <i
              style={{
                width:
                  (ranked[0].turnover
                    ? (100 * turnover) / ranked[0].turnover
                    : 0) + "%",
              }}
            />
          </span>
          <data
            value={turnover}
            title={turnover.toLocaleString("en-US", {
              style: "currency",
              currency: "USD",
            })}
          >
            {money(turnover)}
          </data>
        </li>
      ))}
    </ol>
  );
}

export function ServerCards({ rows }: { rows: Row[] }) {
  if (!rows.length) return <Empty description={t("没有匹配的记录")} />;
  return (
    <div className="risk-server-cards">
      {rows.map((row) => {
        const count = (v: unknown) =>
          typeof v === "number" ? v.toLocaleString("en-US") : "—";
        return (
          <article key={String(row.server)}>
            <h3>{String(row.server)}</h3>
            <dl>
              {Object.entries({
                equity: "权益",
                floatingProfit: "浮动盈亏",
                balance: "余额",
                margin: "占用保证金",
              }).map(([key, label]) => (
                <div key={key}>
                  <dt>{t(label)}</dt>
                  <dd>
                    {typeof row[key] === "number" ? money(row[key]) : "—"}
                  </dd>
                </div>
              ))}
              <div>
                <dt>{t("保证金水平")}</dt>
                <dd>
                  {typeof row.marginLevel === "number"
                    ? count(row.marginLevel) + "%"
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>{t("账户数 / 持仓数")}</dt>
                <dd>
                  {count(row.accountCount)} / {count(row.openPositionCount)}
                </dd>
              </div>
            </dl>
          </article>
        );
      })}
    </div>
  );
}
