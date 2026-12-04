import { Button, Empty, Input, Space, Spin, Tabs } from "antd";
import { useState } from "react";
import type { Page, Row } from "../../api/types";
import { useResource } from "../../api/client";
import { apiUrl } from "../../api/mode";
import { Failure, ResultTable } from "../../components/Results";
import { t } from "../../i18n/locale";
import { Payload } from "../ReportDetails";

export default function AccountHistory({
  account,
  period,
}: {
  account: Row;
  period: { fromDate: string; toDate: string };
}) {
  const [kind, setKind] = useState("closed");
  const [range, setRange] = useState({
    from: period.fromDate,
    to: period.toDate,
  });
  const [page, setPage] = useState(1);
  const server = String(account.server),
    login = String(account.login);
  const path =
    kind === "closed"
      ? "/reports/hub-report/positions"
      : "/reports/hub-balance/rows";
  const query = new URLSearchParams({ server, login, ...range });
  const ledger = useResource<Page<Row>>(
    kind === "risk" ? null : path + "?" + query + "&size=25&page=" + page,
  );
  const subject = server + ":" + login;
  const captures = useResource<
    { id: number; subject: string; query: { from: string; to: string } }[]
  >(
    kind === "risk"
      ? "/reports/hub-account/details?" +
          new URLSearchParams({ section: "client-risk", subject })
      : null,
  );
  const profile = captures.data?.find((c) => c.subject === subject);
  const risk = useResource<unknown>(
    kind === "risk" && profile
      ? "/reports/hub-account/details/" + profile.id
      : null,
  );
  return (
    <section>
      <Tabs
        activeKey={kind}
        onChange={(v) => {
          setKind(v);
          setPage(1);
        }}
        items={[
          { key: "closed", label: t("平仓报告") },
          { key: "cash", label: t("出入金") },
          { key: "risk", label: t("账户风险画像") },
        ]}
      />
      {kind === "risk" ? (
        <>
          <Failure error={captures.error || risk.error} />
          {captures.loading || risk.loading ? (
            <Spin />
          ) : risk.data ? (
            <>
              <p>
                {profile?.query.from} – {profile?.query.to}
              </p>
              <Payload value={risk.data} />
            </>
          ) : (
            <Empty description={t("此条件下没有已采集的快照")} />
          )}
        </>
      ) : (
        <>
          <Space wrap>
            <Input
              aria-label={t("起始日期")}
              type="date"
              value={range.from}
              max={range.to}
              onChange={(e) => {
                setRange({ ...range, from: e.target.value });
                setPage(1);
              }}
            />
            <Input
              aria-label={t("截止日期")}
              type="date"
              value={range.to}
              min={range.from}
              onChange={(e) => {
                setRange({ ...range, to: e.target.value });
                setPage(1);
              }}
            />
            {[7, 30, 90].map((days) => (
              <Button
                key={days}
                onClick={() => {
                  const end = new Date(period.toDate + "T00:00:00Z");
                  end.setUTCDate(end.getUTCDate() - days + 1);
                  setRange({
                    from: end.toISOString().slice(0, 10),
                    to: period.toDate,
                  });
                  setPage(1);
                }}
              >
                {t("近 N 天").replace("N", String(days))}
              </Button>
            ))}
            <Button href={apiUrl(path + "/csv?" + query)}>
              {t("导出 CSV")}
            </Button>
          </Space>
          <Failure error={ledger.error} />
          <ResultTable
            rows={ledger.data?.rows ?? []}
            loading={ledger.loading}
            fields={
              kind === "closed"
                ? [
                    "ticket",
                    "symbol",
                    "direction",
                    "volume",
                    "openTimeUtc",
                    "closeTimeUtc",
                    "profitUsd",
                  ]
                : [
                    "dealId",
                    "dealTimeUtc",
                    "kind",
                    "ccy",
                    "amount",
                    "amountUsd",
                    "comment",
                  ]
            }
          />
          {(page > 1 || (ledger.data?.total ?? 0) > 25) && (
            <Space>
              <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
                {t("上一页")}
              </Button>
              <Button
                disabled={page * 25 >= (ledger.data?.total ?? 0)}
                onClick={() => setPage(page + 1)}
              >
                {t("下一页")}
              </Button>
            </Space>
          )}
        </>
      )}
    </section>
  );
}
