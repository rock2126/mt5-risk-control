import { eodCaptions, eodCell } from "./analytics/endOfDayCells";
import TradingPageTitle from "../components/TradingPageTitle";
import { language, t } from "../i18n/locale";
import {
  Button,
  Input,
  Form,
  Pagination,
  Select,
  Space,
  Tabs,
  Tag,
} from "antd";
import { apiUrl } from "../api/mode";
import { useState } from "react";
import { useResource } from "../api/client";
import type { Page, Row } from "../api/types";
import { accountPage, Failure, ResultTable } from "../components/Results";

export const liveReports: Record<
  string,
  { kind: string; login?: boolean; symbol?: boolean }
> = {
  "hub-eodpos": { kind: "eod", login: true, symbol: true },
  "vts-daily-balances": { kind: "daily-balances", login: true },
  "vts-overnight-fees": { kind: "overnight-fees", login: true, symbol: true },
  "vts-allocation": { kind: "allocation", login: true, symbol: true },
  "vts-close-allocations": {
    kind: "close-allocations",
    login: true,
    symbol: true,
  },
  "vts-reconciliation": { kind: "reconciliation", login: true, symbol: true },
  "vts-hedges": { kind: "hedges", login: true, symbol: true },
  "hub-currency": { kind: "currencies" },
  "hub-risk": { kind: "groups" },
  "hub-symrisk": { kind: "exposure", symbol: true },
  "hub-sympnl": { kind: "company-pnl", symbol: true },
  "hub-recent": { kind: "clients", login: true },
  "hub-nop": { kind: "exposure", symbol: true },
  "hub-daily": { kind: "daily" },
  "hub-country": { kind: "country" },
  "hub-clients": { kind: "clients", login: true },
  accounts: { kind: "accounts", login: true },
  "hub-open": { kind: "positions", login: true, symbol: true },
  "hub-report": { kind: "closed", login: true, symbol: true },
  "hub-balance": { kind: "cash", login: true },
  products: { kind: "symbols", symbol: true },
  "mt5-orders": { kind: "orders", login: true, symbol: true },
  "mt5-deals": { kind: "deals", login: true, symbol: true },
};

export function LiveEndOfDay() {
  const views = [
    { key: "hub-eodpos", label: t("日终持仓") },
    { key: "vts-daily-balances", label: t("每日余额记录") },
    { key: "vts-overnight-fees", label: t("隔夜费结算") },
  ];
  return (
    <>
      <TradingPageTitle route="hub-eodpos" />
      <Tabs
        items={views.map((view) => ({
          ...view,
          children: <LiveReport dataset={view.key} embedded />,
        }))}
      />
    </>
  );
}

export default function LiveReport({
  dataset,
  embedded = false,
}: {
  dataset: string;
  embedded?: boolean;
}) {
  const report = liveReports[dataset];
  const ledgerOnly = dataset.startsWith("vts-");
  const [platform, setPlatform] = useState(ledgerOnly ? "vts" : "mt5");
  const endpoint =
    "/" +
    platform +
    (platform === "vts" && (ledgerOnly || report.kind === "eod")
      ? "/ledger/"
      : "/") +
    report.kind;
  const hasVts = [
    "eod",
    "accounts",
    "positions",
    "deals",
    "closed",
    "exposure",
    "pnl",
    "company-pnl",
    "daily",
    "clients",
  ].includes(report.kind);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(50);
  const supportsDates = [
    "daily-balances",
    "overnight-fees",
    "deals",
    "closed",
    "cash",
    "daily",
    "company-pnl",
    "clients",
    "country",
  ].includes(report.kind);
  const [filter, setFilter] = useState<Record<string, string>>({});
  const [form] = Form.useForm();
  const from = Form.useWatch("from", form);
  const to = Form.useWatch("to", form);
  const params = new URLSearchParams({
    ...filter,
    page: String(page),
    size: String(size),
  });
  const resource = useResource<
    Page<Row> & {
      readAt: string;
      serverZone: string;
      feed?: { collectedAt: string; latestTradeAt?: string };
    }
  >(endpoint + "?" + params);
  const data = resource.data,
    rows = data?.rows || [];
  const exportButton = <Button href={apiUrl(endpoint + "/csv?" + new URLSearchParams(filter))}>{t("导出 CSV")}</Button>;
  return (
    <>
      <div className="heading">
        {!ledgerOnly && !embedded && <TradingPageTitle route={dataset} />}
        {hasVts ? (
          <Select
            aria-label={t("交易平台")}
            value={platform}
            options={[
              { value: "mt5", label: t("MT5 快照") },
              { value: "vts", label: t("VTS 交易库") },
            ]}
            onChange={(p) => {
              setPlatform(p);
              setPage(1);
            }}
          />
        ) : (
          <Tag color="blue">{t(ledgerOnly ? "VTS 交易库" : "MT5 快照")}</Tag>
        )}
      </div>
      <div className="panel">
        <Form
          form={form}
          layout="inline"
          className="filters"
          onFinish={(v) => {
            setFilter(
              Object.fromEntries(
                Object.entries(v)
                  .filter(([, value]) => Boolean(value))
                  .map(([key, value]) => [key, String(value).trim()]),
              ),
            );
            setPage(1);
          }}
        >
          {report.login && (
            <Form.Item
              label={t("账户")}
              name="login"
              rules={[
                { pattern: /^[0-9]{0,20}$/, message: t("请输入交易账号") },
              ]}
            >
              <Input allowClear />
            </Form.Item>
          )}
          {report.symbol && (
            <Form.Item label={t("品种")} name="symbol">
              <Input allowClear />
            </Form.Item>
          )}
          {report.kind === "eod" && (
            <Form.Item name="to" label={t("日切日期")}>
              <Input type="date" />
            </Form.Item>
          )}
          {supportsDates && (
            <>
              <Form.Item name="from" label={t("开始日期")}>
                <Input type="date" max={to} />
              </Form.Item>
              <Form.Item name="to" label={t("结束日期")}>
                <Input type="date" min={from} />
              </Form.Item>
            </>
          )}
          {(report.login || report.symbol || supportsDates) && (
            <Button htmlType="submit">{t("查询")}</Button>
          )}
        </Form>
        <div className="table-toolbar">
          <strong>
            {data ? data.total.toLocaleString() + t(" 条记录") : t("记录")}
          </strong>
          <Space>
            <Button onClick={resource.reload}>{t("刷新")}</Button>
            {(report.kind !== "eod" || !rows.length) && exportButton}
          </Space>
        </div>
        {report.kind === "eod" && (
          <p>
            {t(
              "按当前持仓逆推日切后的成交，仅展示日终方向与手数。未选择日期时使用上一交易日历日。",
            )}
          </p>
        )}
        {report.kind === "daily-balances" && (
          <p>{t("余额按 VTS 归档日期和账户原值展示，归档表未记录币种。")}</p>
        )}
        {report.kind === "overnight-fees" && (
          <p>
            {t(
              "每条记录对应一笔持仓在结算日入账的隔夜费，原币和美元金额均来自结算账本。",
            )}
          </p>
        )}
        <Failure error={resource.error} retry={resource.reload} />
        <ResultTable
          key={platform + dataset}
          cellLink={(key, row) =>
            key === "login" ? accountPage(row, platform) : undefined
          }
          columnActions={report.kind === "eod" && rows.length ? exportButton : undefined}
          captions={report.kind === "eod" ? eodCaptions : undefined}
          formatCell={report.kind === "eod" ? eodCell : undefined}
          preferenceKey={"live:" + platform + ":" + dataset}
          rows={rows}
          fields={Object.keys(rows[0] || {})}
          loading={resource.loading}
        />
        <Pagination
          className="pager"
          current={page}
          pageSize={size}
          total={data?.total || 0}
          showSizeChanger
          pageSizeOptions={[20, 50, 100, 200]}
          onChange={(next, n) => {
            setPage(n === size ? next : 1);
            setSize(n);
          }}
        />
        {data && (
          <p>
            {t("交易时间采用")}
            {data.serverZone}
            {t("。本次读取于")}{" "}
            {new Date(data.readAt).toLocaleString(
              language === "en" ? "en-GB" : "zh-CN",
            )}
            {data.feed && (
              <>
                {" "}
                · {t("上次成功采集（UTC）")} {data.feed.collectedAt}
                {data.feed.latestTradeAt && (
                  <>
                    {" "}
                    · {t("最近成交时间（UTC）")} {data.feed.latestTradeAt}
                  </>
                )}
              </>
            )}
          </p>
        )}
      </div>
    </>
  );
}
