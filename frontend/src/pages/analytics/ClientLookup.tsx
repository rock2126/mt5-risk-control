import { positionCell } from "./reportNumbers";
import { Button, Empty, Form, Input, Select, Space, Spin, Tabs } from "antd";
import { useState } from "react";
import { useResource } from "../../api/client";
import { apiUrl } from "../../api/mode";
import type { Row } from "../../api/types";
import { Failure, ResultTable } from "../../components/Results";
import { t } from "../../i18n/locale";
import { Kpis, money } from "./Kpis";
import AccountHistory from "./AccountHistory";

interface Match {
  id: number;
  personId: string;
  name: string;
  accounts: number;
}
interface Client {
  name: string;
  idNumber: string;
  email: string;
  accounts: Row[];
  positions: { positions: Row[]; bySymbol: Row[] };
  summary: Record<string, number>;
  period: { fromDate: string; toDate: string };
}
const accountFields = [
  "server",
  "login",
  "name",
  "group",
  "country",
  "currency",
  "balance",
  "credit",
  "equity",
  "floating",
  "margin",
  "marginFree",
  "marginLevel",
  "dpm90d",
];
const positionFields = [
  "server",
  "login",
  "ticket",
  "symbol",
  "direction",
  "volume",
  "openTimeUtc",
  "priceOpen",
  "priceSL",
  "priceTP",
  "priceCurrent",
  "swap",
  "profitUsd",
];

function Customer({
  client,
  pinnedLogin,
}: {
  client: Client;
  pinnedLogin?: string;
}) {
  const rows: Row[] = client.accounts.map((a) => ({
    ...a,
    accountKey: String(a.server) + ":" + String(a.login),
  }));
  if (pinnedLogin)
    rows.sort(
      (a, b) =>
        Number(String(b.login) === pinnedLogin) -
        Number(String(a.login) === pinnedLogin),
    );
  const summary = client.summary;
  return (
    <section>
      <h2>{client.name}</h2>
      <p>
        {client.idNumber} · {client.email}
      </p>
      <Kpis
        items={[
          ["账户数", summary.accountCount],
          ["持仓数", summary.positionCount],
          ["净值（美元）", money(summary.equityUsd)],
          ["浮动盈亏（美元）", money(summary.floatingUsd)],
        ]}
      />
      <h3>
        {t("期间盈亏与出入金")} · {client.period.fromDate} –{" "}
        {client.period.toDate}
      </h3>
      <Kpis
        items={[
          ["已实现盈亏", money(summary.closedPnlUsd)],
          ["净盈亏", money(summary.netPnlUsd)],
          ["入金", money(summary.depositUsd)],
          ["出金", money(summary.withdrawUsd)],
          ["净入金", money(summary.netDepositUsd)],
        ]}
      />
      <ResultTable
        formatCell={positionCell}
        rows={rows}
        captions={{ dpm90d: t("90 天每百万成交额盈亏") }}
        fields={accountFields}
        loading={false}
        expansion={{
          field: "accountKey",
          render: (a) => <AccountHistory account={a} period={client.period} />,
        }}
      />
      <Tabs
        items={[
          {
            key: "positions",
            label: t("持仓明细"),
            children: (
              <ResultTable
                formatCell={positionCell}
                rows={client.positions.positions}
                fields={positionFields}
                loading={false}
                pageSize={20}
              />
            ),
          },
          {
            key: "symbols",
            label: t("按品种"),
            children: (
              <ResultTable
                formatCell={positionCell}
                rows={client.positions.bySymbol}
                captions={{
                  positions: t("持仓笔数"),
                  buyVolume: t("买入手数"),
                  sellVolume: t("卖出手数"),
                  buyAvgPrice: t("买入均价"),
                  sellAvgPrice: t("卖出均价"),
                }}
                fields={[
                  "symbol",
                  "positions",
                  "buyVolume",
                  "buyAvgPrice",
                  "sellVolume",
                  "sellAvgPrice",
                  "netVolume",
                  "profitUsd",
                ]}
                loading={false}
                pageSize={20}
              />
            ),
          },
        ]}
      />
    </section>
  );
}
export default function ClientLookup({ search }: { search: string }) {
  const params = new URLSearchParams(search);
  const login = params.get("login") ?? "";
  const [input, setInput] = useState(login);
  const [query, setQuery] = useState({
    q: login,
    server: params.get("server") ?? "",
  });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<number>();
  const matches = useResource<Match[]>(
    query.q
      ? "/reports/hub-account/customers?" +
          new URLSearchParams({ ...query, page: String(page) })
      : null,
  );
  const choices = matches.data?.slice(0, 50) ?? [];
  const current = choices.find((m) => m.id === selected) ?? choices[0];
  const detail = useResource<Client>(
    current ? "/reports/hub-account/details/" + current.id : null,
  );
  return (
    <>
      <Form
        layout="inline"
        className="filters"
        onFinish={() => {
          setSelected(undefined);
          setPage(1);
          setQuery({ q: input.trim(), server: "" });
        }}
      >
        <Form.Item label={t("证件号 / 邮箱 / 姓名 / 交易账号")}>
          <Input
            aria-label={t("客户查询")}
            maxLength={160}
            allowClear
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        </Form.Item>
        <Button type="primary" htmlType="submit" disabled={!input.trim()}>
          {t("查询")}
        </Button>
      </Form>
      {current && (
        <Button
          href={apiUrl(
            "/reports/hub-account/customers/csv?" + new URLSearchParams(query),
          )}
        >
          {t("导出 CSV")}
        </Button>
      )}
      <Failure error={matches.error || detail.error} />
      {!query.q ? (
        <Empty description={t("输入证件号、邮箱、姓名或交易账号查询客户")} />
      ) : (
        <>
          {(choices.length > 1 || page > 1) && (
            <Space wrap>
              <Select
                aria-label={t("选择客户")}
                value={current?.id}
                onChange={setSelected}
                options={choices.map((m) => ({
                  value: m.id,
                  label: m.name + " · " + m.personId + " (" + m.accounts + ")",
                }))}
              />
              <Button
                disabled={page === 1}
                onClick={() => {
                  setPage(page - 1);
                  setSelected(undefined);
                }}
              >
                {t("上一页")}
              </Button>
              <Button
                disabled={(matches.data?.length ?? 0) <= 50}
                onClick={() => {
                  setPage(page + 1);
                  setSelected(undefined);
                }}
              >
                {t("下一页")}
              </Button>
            </Space>
          )}
          {matches.loading || detail.loading ? (
            <Spin />
          ) : current && detail.data ? (
            <Customer
              key={current.id}
              client={detail.data}
              pinnedLogin={query.q}
            />
          ) : (
            !matches.error &&
            !detail.error && <Empty description={t("没有匹配的记录")} />
          )}
        </>
      )}
    </>
  );
}
