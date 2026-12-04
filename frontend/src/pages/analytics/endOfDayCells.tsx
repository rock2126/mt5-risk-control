import { t } from "../../i18n/locale";
import "./endOfDay.css";

export const eodColumns = [
  ["server", "服务器"], ["positionId", "持仓ID"], ["login", "账号"], ["name", "姓名"],
  ["country", "国家"], ["symbol", "品种"], ["direction", "方向"], ["lots", "手数"],
  ["openTime", "开仓时间"], ["openPrice", "开仓价"], ["marketPrice", "市价"],
  ["commission", "手续费"], ["taxes", "税费"], ["agentCommission", "代理佣金"],
  ["swap", "库存费"], ["profit", "盈亏"], ["currency", "币种"], ["comment", "备注"],
];
export const eodCaptions = Object.fromEntries(
  [...eodColumns, ["side", "方向"]].map(([key, title]) => [key, t(title)]),
);
export const eodDecimal = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export function eodTone(value: number) {
  return value > 0 ? "up" : value < 0 ? "down" : undefined;
}
const plainDecimals = new Set(["lots", "commission", "taxes", "agentCommission"]);
export function eodCell(key: string, value: unknown) {
  if (key === "side" || key === "direction") {
    const side = String(value).toLowerCase();
    if (side === "buy" || side === "sell")
      return <span className="eod-value" data-tone={side === "buy" ? "up" : "down"}>{t(side === "buy" ? "买" : "卖")}</span>;
  }
  if (value == null || value === "") return;
  const number = Number(value);
  if (!Number.isFinite(number)) return;
  if (key === "swap" || key === "profit")
    return <span className="eod-value" data-tone={eodTone(number)}>{eodDecimal.format(number)}</span>;
  if (plainDecimals.has(key)) return eodDecimal.format(number);
}
