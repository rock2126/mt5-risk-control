import { Button } from "antd";
import { useState } from "react";
import { t } from "../../i18n/locale";
import { useResource } from "../../api/client";
import type { Row } from "../../api/types";
import { Failure } from "../../components/Results";
import ReportLayout from "../../components/ReportLayout";
import FinanceSeries from "./FinanceSeries";
import BalanceGroups from "./BalanceGroups";
import { BookFilter, groupBook, type ProfileAccess } from "./dealerFilters";
import { reportNumber } from "./reportNumbers";
import { useDealerHistory } from "./DealerHistory";
import "./dealerRisk.css";

const columns: [string, string][] = [
  ["symbol", "品种"],
  ["category", "类别"],
  ["longLots", "多头"],
  ["shortLots", "空头"],
  ["netLots", "净手数"],
  ["positionCount", "持仓数"],
  ["netNotionalUsd", "净名义额 (USD)"],
  ["longVolumeUsd", "多头名义额"],
  ["shortVolumeUsd", "空头名义额"],
  ["dayPnlUsd", "今日盈亏"],
  ["realisedUsd", "已实现"],
  ["floatingChangeUsd", "浮动变化"],
  ["unrealisedUsd", "未实现(浮动)"],
  ["tradeVolumeUsd", "成交额(USD)"],
  ["volumeAUsd", "A Book 成交额(USD)"],
  ["volumeBUsd", "B Book 成交额(USD)"],
  ["profitPerMm", "当前 DPM"],
  ["servers", "服务器"],
];
const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const amount = (n: number) => dollars.format(n);
type Scopes = Record<string, Row[]>;
const total = (rows: Row[], key: string) =>
  rows.reduce((s, r) => s + Number(r[key] ?? 0), 0);
function scopedRows(
  scopes: Scopes,
  server: string,
  groups: string[],
  book: string,
) {
  if (!groups.length) return scopes[[server, "", book].join("|")] ?? [];
  const selected = groups.filter((g) => !book || groupBook(g) === book);
  if (selected.length === 1)
    return scopes[[server, selected[0], ""].join("|")] ?? [];
  const rowsBySymbol = new Map<string, Row[]>(),
    serversBySymbol = new Map<string, Set<string>>();
  for (const [key, records] of Object.entries(scopes)) {
    const [srv, g, b] = key.split("|");
    if (!srv || b || !selected.includes(g) || (server && server !== srv))
      continue;
    for (const r of records) {
      const sym = String(r.symbol);
      if (!rowsBySymbol.has(sym)) {
        rowsBySymbol.set(sym, []);
        serversBySymbol.set(sym, new Set());
      }
      rowsBySymbol.get(sym)!.push(r);
      serversBySymbol.get(sym)!.add(srv);
    }
  }
  return [...rowsBySymbol].map(([sym, parts]) => {
    const r: Row = { ...parts[0] };
    for (const [key] of columns.slice(2))
      r[key] = parts.every((p) => p[key] == null) ? null : total(parts, key);
    r.servers = serversBySymbol.get(sym)!.size;
    r.profitPerMm = Number(r.tradeVolumeUsd)
      ? (Number(r.dayPnlUsd) * 1e6) / Number(r.tradeVolumeUsd)
      : null;
    return r;
  });
}
function exportRows(rows: Row[]) {
  const quote = (v: unknown) =>
    '"' + String(v ?? "").replaceAll('"', '""') + '"';
  const csv = [
    columns.map(([, label]) => quote(t(label))).join(","),
    ...rows.map((r) =>
      columns
        .map(([key]) => quote(key === "category" ? t(String(r[key])) : r[key]))
        .join(","),
    ),
  ];
  const url = URL.createObjectURL(
    new Blob(["\ufeff" + csv.join("\r\n")], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "symbol-risk.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function DealerSymbolRisk(access: ProfileAccess) {
  const data = useResource<Scopes>("/reports/hub-symrisk/dealer-scopes");
  const scopes = data.data ?? {};
  const [server, setServer] = useState(""),
    [category, setCategory] = useState(""),
    [symbol, setSymbol] = useState(""),
    [groups, setGroups] = useState<string[]>([]),
    [book, setBook] = useState("");
  const [sort, setSort] = useState("netNotionalUsd"),
    [desc, setDesc] = useState(true),
    [toolbar, setToolbar] = useState<HTMLDivElement | null>(null);
  const all = scopedRows(scopes, server, groups, book);
  const rows = all
    .filter(
      (r) =>
        (!symbol || r.symbol === symbol) &&
        (!category || r.category === category),
    )
    .sort((a, b) => {
      const aVal = a[sort],
        bVal = b[sort];
      return (
        (desc ? -1 : 1) *
        (typeof aVal === "string"
          ? aVal.localeCompare(String(bVal))
          : Number(aVal) - Number(bVal))
      );
    });
  const top = [...rows]
    .sort(
      (a, b) =>
        Math.abs(Number(b.netNotionalUsd)) - Math.abs(Number(a.netNotionalUsd)),
    )
    .slice(0, 15);
  const keys = Object.keys(scopes).map((k) => k.split("|"));
  const groupOptions = keys
    .filter(([s, g]) => s === server && g)
    .map((k) => k[1])
    .sort();
  const history = useDealerHistory(server, category || symbol ? rows.map(r=>String(r.symbol)) : undefined);
  const sum = (key: string) => total(all, key),
    day = sum("dayPnlUsd"),
    net = sum("netNotionalUsd"),
    realised = sum("realisedUsd"),
    floating = sum("unrealisedUsd");
  const cards = [
    ["品种数", all.length, "当前有持仓的品种", ""],
    ["今日盈亏合计", amount(day), "公司口径 · 正=公司赚", day],
    ["净敞口合计 (USD)", amount(net), "Σ净名义额（多−空）", net],
    [
      "总名义额 gross (USD)",
      amount(sum("longVolumeUsd") + sum("shortVolumeUsd")),
      "Σ(多头+空头)名义额",
      "",
    ],
    [
      "已实现+未实现",
      amount(realised + floating),
      t("已实现") +
        " " +
        amount(realised) +
        " · " +
        t("浮动") +
        " " +
        amount(floating),
      realised + floating,
    ],
    [
      "今日成交额",
      amount(sum("tradeVolumeUsd")),
      "A " + amount(sum("volumeAUsd")) + " · B " + amount(sum("volumeBUsd")),
      "",
    ],
  ];
  const select = (
    title: string,
    placeholder: string,
    value: string,
    items: string[],
    change: (v: string) => void,
  ) => (
    <label>
      {t(title)}
      <select
        aria-label={t(title)}
        value={value}
        onChange={(e) => change(e.target.value)}
      >
        <option value="">{t(placeholder)}</option>
        {items.map((v) => (
          <option key={v} value={v}>
            {t(v)}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="balance-report dealer-risk">
      <div className="balance-heading">
        <h1>{t("品种风险")}</h1>
        <span>{t("按品种的净敞口 / 名义额 / 今日盈亏（跨服务器）")}</span>
      </div>
      <section className="panel balance-filters">
        <p>{t("按品种的净敞口 / 名义额 / 今日盈亏（跨服务器叠加）")}</p>
        <p>
          {t(
            "盈亏类为公司口径（正 = 公司赚）。名义额为净敞口 USD，当前 DPM 为今日区间盈亏（公司）除以百万美元成交额。",
          )}
        </p>
        <div className="balance-filter-line">
          {select(
            "服务器筛选",
            "全部服务器",
            server,
            [...new Set(keys.map((k) => k[0]).filter(Boolean))].sort(),
            (v) => {
              setServer(v);
              setGroups([]);
              setSymbol("");
            },
          )}
          {select(
            "按品种类别筛选",
            "全部类别",
            category,
            ["外汇", "金属", "能源", "指数", "加密", "股票", "其他"],
            (v) => {
              setCategory(v);
              setSymbol("");
            },
          )}
          {select(
            "按产品(品种)筛选",
            "全部产品",
            symbol,
            all
              .filter((r) => !category || r.category === category)
              .map((r) => String(r.symbol))
              .sort(),
            setSymbol,
          )}
          <BalanceGroups
            groups={groupOptions}
            selected={groups}
            change={(v) => {
              setGroups(v);
              setSymbol("");
            }}
            retry={data.reload}
            {...access}
          />
          <BookFilter
            value={book}
            change={(v) => {
              setBook(v);
              setSymbol("");
            }}
          />
          <Button onClick={data.reload}>{t("刷新")}</Button>
          <Button onClick={() => exportRows(rows)} disabled={!data.data}>
            ⬇ {t("导出 CSV")}
          </Button>
          <div ref={setToolbar} />
        </div>
      </section>
      <Failure error={data.error} retry={data.reload} />
      <ReportLayout
        name="demo-hub-symrisk-overview"
        toolbarTarget={toolbar}
        panels={[
          {
            id: "kpi",
            title: "",
            width: 12,
            height: 4,
            fitSummary: true,
            content: (
              <div className="symbol-cards panel-handle">
                {cards.map(([label, value, note, tone]) => (
                  <article
                    key={label}
                    className="balance-metric"
                    data-tone={
                      tone
                        ? Number(tone) > 0
                          ? "positive"
                          : "negative"
                        : undefined
                    }
                    title={t("全部品种，不随类别或产品筛选")}
                  >
                    <h2>{t(String(label))}</h2>
                    <strong>{data.data ? value : "—"}</strong>
                    <small>{t(String(note))}</small>
                  </article>
                ))}
              </div>
            ),
          },
          {
            id: "chart",
            title: t("净 USD 敞口（前 15 品种）"),
            width: 12,
            height: 8,
            content: (
              <FinanceSeries
                title={t("净 USD 敞口（前 15 品种）")}
                labels={top.map((r) => String(r.symbol))}
                series={[
                  {
                    name: "USD",
                    values: top.map((r) => Number(r.netNotionalUsd)),
                    color: "#508bff",
                    signed: true,
                  },
                ]}
              />
            ),
          },
          {
            id: "table",
            title: t("品种风险明细"),
            headerAction: (
              <small>
                {rows.length} {t("个品种")}
              </small>
            ),
            width: 12,
            height: 16,
            content: (
              <div className="symbol-table">
                <table>
                  <thead>
                    <tr>
                      {columns.map(([k, l]) => (
                        <th
                          key={k}
                          aria-sort={
                            sort === k
                              ? desc
                                ? "descending"
                                : "ascending"
                              : undefined
                          }
                        >
                          <button
                            onClick={() => {
                              setSort(k);
                              setDesc(sort === k ? !desc : true);
                            }}
                          >
                            {t(l)}
                            {sort === k ? (desc ? "▼" : "▲") : ""}
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={String(r.symbol)}>
                        {columns.map(([k]) => (
                          <td key={k}>
                            {reportNumber(
                              k === "volumeAUsd" || k === "volumeBUsd"
                                ? "tradeVolumeUsd"
                                : k,
                              r[k],
                            ) ??
                              (r[k] == null
                                ? "—"
                                : k === "category"
                                  ? t(String(r[k]))
                                  : String(r[k]))}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ),
          },
          ...history,
        ]}
      />
    </div>
  );
}
