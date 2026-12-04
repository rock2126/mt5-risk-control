import { useResource } from "../../api/client";
import { Failure } from "../../components/Results";
import { t } from "../../i18n/locale";
import { Kpis, money } from "./Kpis";
export function EndOfDayMetrics({ query }: { query: string }) {
  const result = useResource<{
    positions: number;
    accounts: number;
    lots: number | null;
    profit: number | null;
    currency: string | null;
  }>("/reports/hub-eodpos/totals?" + query);
  const data = result.data;
  const pnl =
    data?.profit == null
      ? "—"
      : data.profit.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return (
    <>
      <Failure error={result.error} />
      <Kpis
        items={[
          ["持仓笔数", data?.positions ?? "—"],
          ["交易账户", data?.accounts ?? "—"],
          [
            data?.currency
              ? t("浮动盈亏") + " (" + data.currency + ")"
              : t("浮动盈亏（多币种原值合计）"),
            pnl,
          ],
          ["总手数", data?.lots?.toLocaleString() ?? "—"],
        ]}
      />
    </>
  );
}

interface CashFlow {
  kind: string;
  entries: number;
  amountUsd: number | null;
  unconverted: number;
}
export function BalanceMetrics({ query }: { query: string }) {
  const result = useResource<CashFlow[]>(
    "/reports/hub-balance/totals?" + query,
  );
  const rows = result.data ?? [];
  const amount = (...kinds: string[]) =>
    result.data
      ? money(
          rows
            .filter((r) => kinds.includes(r.kind))
            .reduce((a, r) => a + (r.amountUsd ?? 0), 0),
        )
      : "—";
  return (
    <>
      <Failure error={result.error} />
      <Kpis
        items={[
          ["外部入金", amount("deposit")],
          ["外部出金", amount("withdraw")],
          ["出金退款", amount("refund_wd")],
          ["净入金", amount("deposit", "withdraw", "refund_wd")],
          ["转入", amount("transfer_in")],
          ["转出", amount("transfer_out")],
          ["转账退款", amount("refund_tf")],
          [
            "内部净划转",
            amount("transfer_in", "transfer_out", "refund_tf", "transfer"),
          ],
          ["记录", result.data ? rows.reduce((a, r) => a + r.entries, 0) : "—"],
        ]}
      />
      {rows.some((r) => r.unconverted > 0) && (
        <span>
          {t("缺少汇率的流水")} · {rows.reduce((a, r) => a + r.unconverted, 0)}
        </span>
      )}
    </>
  );
}
