import TradingPageTitle from "../components/TradingPageTitle";
import Routing from "./admin/Routing";
import { t } from "../i18n/locale";
import ExposureLimits from "./analytics/ExposureLimits";
import Liquidity from "./Liquidity";
import ReportDetails from "./ReportDetails";

import SectionView from "../components/ReportSection";
import TradeAnalysis from "./TradeAnalysis";
import { Empty, Spin, Tabs, Tag } from "antd";
import { lazy, Suspense, useState } from "react";
import { useResource } from "../api/client";
import type { Section } from "../api/types";
import { Failure } from "../components/Results";
import { sections } from "../catalog";

const ClientLookup = lazy(() => import("./analytics/ClientLookup"));
const BoardsOverview = lazy(() => import("./analytics/BoardsOverview"));
const NopOverview = lazy(() => import("./analytics/NopOverview"));
const SymbolOverview = lazy(() =>
  import("./analytics/ExposureOverview").then((m) => ({
    default: m.SymbolOverview,
  })),
);
const CurrencyOverview = lazy(() =>
  import("./analytics/ExposureOverview").then((m) => ({
    default: m.CurrencyOverview,
  })),
);
const DailyOverview = lazy(() => import("./analytics/DailyOverview"));
const RiskSummary = lazy(() => import("./RiskSummary"));
const EndOfDay = lazy(() =>
  import("./analytics/LedgerReports").then((m) => ({ default: m.EndOfDay })),
);
const overviews: Record<string, () => React.ReactNode> = {
  "hub-risk": () => <RiskSummary />,
  "hub-daily": () => <DailyOverview />,
  "hub-nop": () => <NopOverview />,
  "hub-currency": () => <CurrencyOverview />,
  "hub-clients": () => <BoardsOverview recent={false} />,
  "hub-recent": () => <BoardsOverview recent />,
  "hub-symrisk": () => <SymbolOverview dataset="hub-symrisk" />,
  "hub-sympnl": () => <SymbolOverview dataset="hub-sympnl" />,
  "hub-country": () => <SymbolOverview dataset="hub-country" />,
};

const defaultSection: Record<string, string> = {
  "hub-account": "lookup",
  "hub-risk": "overview",
  "hub-daily": "overview",
  "hub-open": "positions",
  "hub-report": "positions",
  "hub-clients": "topProfit",
};
const analysisDimensions: Record<string, string> = {
  "hub-open": "symbol",
  "hub-report": "day",
  "hub-daily": "day",
  "hub-sympnl": "symbol",
  "hub-country": "country",
  "hub-clients": "account",
  "hub-account": "account",
  "hub-recent": "day",
};
export default function Reports({
  dataset,
  search,
  editLp,
  editLimit,
  editRouting,
}: {
  dataset: string;
  search: string;
  editLp: boolean;
  editLimit: boolean;
  editRouting: boolean;
}) {
  const catalog = useResource<Section[]>("/reports");
  const details = useResource<string[]>(
    "/reports/" + dataset + "/details/sections",
  );
  const list = (catalog.data || []).filter((s) => s.dataset === dataset);
  const [section, setSection] = useState(
    dataset === "hub-abadmin"
      ? "routing"
      : Object.hasOwn(overviews, dataset)
        ? "overview"
        : defaultSection[dataset] || "rows",
  );
  const params = new URLSearchParams(search);
  const initialFilters: Record<string, string> = {};
  if (
    dataset === "hub-account" &&
    /^\d{1,20}$/.test(params.get("login") ?? "")
  ) {
    initialFilters.login = params.get("login")!;
    if (params.get("server")) initialFilters.server = params.get("server")!;
  }
  const analysis = analysisDimensions[dataset];
  const active = list.find((s) => s.name === section) || list[0];
  return (
    <>
      <div className="heading">
        <TradingPageTitle route={dataset} />
        <Tag>{t("Demo 快照")}</Tag>
      </div>
      <Failure error={catalog.error} retry={catalog.reload} />
      {catalog.loading ? (
        <Spin />
      ) : active ? (
        <div className={dataset === "hub-eodpos" ? "eod-workspace" : "panel"}>
          {(dataset !== "hub-eodpos" ||
            list.length > 1 ||
            Boolean(details.data?.length)) && (
            <Tabs
              activeKey={
                [
                  "analysis",
                  "overview",
                  "details",
                  "routing",
                  "lookup",
                ].includes(section)
                  ? section
                  : active.name
              }
              onChange={setSection}
              items={[
                ...(dataset === "hub-account"
                  ? [{ key: "lookup", label: t("客户查询") }]
                  : []),
                ...(dataset === "hub-abadmin"
                  ? [{ key: "routing", label: t("分仓管理") }]
                  : []),
                ...(Object.hasOwn(overviews, dataset)
                  ? [{ key: "overview", label: t("概览") }]
                  : []),
                ...list.map((s) => ({
                  key: s.name,
                  label: sections[s.name] || s.name,
                })),
                ...(details.data?.length
                  ? [{ key: "details", label: t("查询快照与下钻") }]
                  : []),
                ...(analysis
                  ? [{ key: "analysis", label: t("按成交重算") }]
                  : []),
              ]}
            />
          )}
          {section === "lookup" ? (
            <Suspense fallback={<Spin />}>
              <ClientLookup search={search} />
            </Suspense>
          ) : section === "routing" ? (
            <Routing editable={editRouting} />
          ) : section === "overview" && overviews[dataset] ? (
            <Suspense fallback={<Spin />}>
              {dataset === "hub-currency" ? (
                <CurrencyOverview search={search} />
              ) : (
                overviews[dataset]()
              )}
            </Suspense>
          ) : section === "details" && details.data?.length ? (
            <ReportDetails dataset={dataset} sections={details.data} />
          ) : dataset === "hub-risk" && active.name === "lp-breakdown" ? (
            <Liquidity embedded editable={editLp} />
          ) : dataset === "hub-symrisk" &&
            active.name === "symbol-exposure-monitor" ? (
            <ExposureLimits editable={editLimit} />
          ) : dataset === "hub-eodpos" && active.name === "rows" ? (
            <Suspense fallback={<Spin />}>
              <EndOfDay section={active} />
            </Suspense>
          ) : section === "analysis" && analysis ? (
            <TradeAnalysis initial={analysis} open={dataset === "hub-open"} />
          ) : (
            <SectionView
              key={active.name}
              section={active}
              initialFilters={initialFilters}
            />
          )}
        </div>
      ) : (
        <Empty description={t("当前数据库尚未导入此报表")} />
      )}
    </>
  );
}
