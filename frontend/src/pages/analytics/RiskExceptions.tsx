import type { Row } from "../../api/types";
import { t } from "../../i18n/locale";

const types: Record<string, [string, string]> = {
  limitBreach: ["限额突破", "NOP / 敞口 / 日结算限额"],
  hedgeMismatch: ["对冲偏差", "NOP 差异持续超容差"],
  lpAlerts: ["LP 告警", "保证金率 / 品种映射"],
  dataStale: ["数据断更", "LP 采集 / 报价中断"],
};

export default function RiskExceptions({ rows }: { rows: Row[] }) {
  return (
    <div className="exception-cards">
      {rows.map((row) => {
        const key = String(row.key);
        const [name, reason] = types[key] ?? [key, ""];
        const delta =
          row.available !== false &&
          typeof row.count === "number" &&
          typeof row.prevCount === "number"
            ? row.count - row.prevCount
            : 0;
        return (
          <div key={key} data-kind={key}>
            <b>{t(name)}</b>
            <div className="exception-count">
              <strong>
                {row.available === false ? "—" : String(row.count)}
              </strong>
              <span data-direction={Math.sign(delta)}>
                {delta === 0 ? "–" : (delta > 0 ? "↑" : "↓") + Math.abs(delta)}
              </span>
            </div>
            <small>{t(reason)}</small>
          </div>
        );
      })}
    </div>
  );
}
