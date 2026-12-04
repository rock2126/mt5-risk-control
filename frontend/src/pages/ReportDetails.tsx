import { t } from "../i18n/locale";
import {
  Button,
  Collapse,
  Descriptions,
  Empty,
  Input,
  Pagination,
  Select,
  Space,
  Spin,
} from "antd";
import { useState } from "react";
import { useResource } from "../api/client";
import { display, Failure, ResultTable } from "../components/Results";
import { label } from "../labels";
import type { Row } from "../api/types";

const names: Record<string, string> = {
  "stp-rules": t("STP 路由规则"),
  "ab-events": t("结转事件"),
  "ab-daily": t("每日 A/B 盈亏"),
  "ab-recon": t("对账"),
  "ab-snapshots": t("A/B 快照"),
  "ab-snapshot-positions": t("快照持仓"),
  "nop-detail": t("对冲仓位"),
  "nop-history": t("差额历史"),
  "lp-accounts": t("LP 账户"),
  "lp-map-status": t("品种映射"),
  "country-daily": t("国家日度统计"),
  "country-symbol-pnl": t("国家品种盈亏"),
  "ab-pnl-history": t("A/B 盈亏历史"),
  "server-pnl-history": t("服务器盈亏历史"),
  "client-risk": t("账户风险画像"),
  "client-alerts": t("账户告警"),
  "client-ab-snapshots": t("账户分仓快照"),
  stats: t("交易统计"),
  toxic: t("风险评分"),
  holdingDist: t("持仓时长分布"),
  symbols: t("品种明细"),
  daily: t("按日统计"),
  markout: "Markout",
  routing: t("路由建议"),
  rows: t("明细"),
  data: t("数据"),
  from: t("起始日"),
  to: t("截止日"),
  logins: t("账号"),
  core: t("核心品种"),
};
interface Selection {
  id: number;
  subject: string;
  query: Record<string, string>;
}
function name(key: string) {
  return names[key] ?? label(key);
}
function isObject(value: unknown): value is Row {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function DetailRows({ values }: { values: unknown[] }) {
  const [page, setPage] = useState(1);
  const pageSize = 50;
  const rows = values
    .slice((page - 1) * pageSize, page * pageSize)
    .map((v) => (isObject(v) ? v : { value: v }));
  return (
    <>
      <ResultTable
        rows={rows}
        fields={[...new Set(rows.flatMap(Object.keys))]}
        loading={false}
      />
      {values.length > pageSize && (
        <Pagination
          current={page}
          pageSize={pageSize}
          total={values.length}
          onChange={setPage}
          showSizeChanger={false}
        />
      )}
    </>
  );
}
export function Payload({ value }: { value: unknown }) {
  if (Array.isArray(value)) {
    if (!value.length) return <Empty description={t("该次查询没有记录")} />;
    return <DetailRows values={value} />;
  }
  if (!isObject(value)) return <span>{display(value)}</span>;
  const entries = Object.entries(value);
  const summary = entries.filter(([, v]) => !isObject(v) && !Array.isArray(v));
  const groups = entries.filter(([, v]) => isObject(v) || Array.isArray(v));
  return (
    <>
      {summary.length > 0 && (
        <Descriptions
          bordered
          size="small"
          column={{ xs: 1, sm: 2, md: 3 }}
          items={summary.map(([key, v]) => ({
            key,
            label: name(key),
            children: display(v),
          }))}
        />
      )}
      {groups.length > 0 && (
        <Collapse
          defaultActiveKey={[groups[0][0]]}
          items={groups.map(([key, v]) => ({
            key,
            label: name(key),
            children: <Payload value={v} />,
          }))}
        />
      )}
    </>
  );
}
export default function ReportDetails({
  dataset,
  sections,
}: {
  dataset: string;
  sections: string[];
}) {
  const [section, setSection] = useState(
    sections.includes("client-risk") ? "client-risk" : sections[0],
  );
  const [subject, setSubject] = useState("");
  const [page, setPage] = useState(1);
  const [id, setId] = useState<number>();
  const base = "/reports/" + dataset + "/details";
  const choices = useResource<Selection[]>(
    base + "?" + new URLSearchParams({ section, subject, page: String(page) }),
  );
  const options = choices.data?.slice(0, 50) ?? [];
  const selected = options.find((o) => o.id === id) ?? options[0];
  const result = useResource<unknown>(
    selected ? base + "/" + selected.id : null,
  );
  const describe = (o: Selection) =>
    Object.entries(o.query)
      .map(([k, v]) => name(k) + " " + v)
      .join(" · ") || t("默认查询");
  return (
    <>
      <Space wrap className="table-toolbar">
        <Select
          aria-label={t("明细类型")}
          popupMatchSelectWidth={false}
          classNames={{ popup: { root: "full-label-popup" } }}
          value={section}
          options={sections.map((value) => ({ value, label: name(value) }))}
          onChange={(s) => {
            setSection(s);
            setId(undefined);
            setPage(1);
          }}
        />
        <Input.Search
          placeholder={t("按账号、品种或服务器查找")}
          allowClear
          onSearch={(v) => {
            setSubject(v.trim());
            setId(undefined);
            setPage(1);
          }}
        />
        <Select
          aria-label={t("已采集查询条件")}
          popupMatchSelectWidth={false}
          classNames={{ popup: { root: "full-label-popup" } }}
          style={{ minWidth: 185, maxWidth: "100%" }}
          value={selected?.id}
          loading={choices.loading}
          options={options.map((o) => ({ value: o.id, label: describe(o) }))}
          onChange={setId}
        />
        <Button
          disabled={page === 1}
          onClick={() => {
            setId(undefined);
            setPage(page - 1);
          }}
        >
          {t("上一页")}
        </Button>
        <Button
          disabled={(choices.data?.length ?? 0) <= 50}
          onClick={() => {
            setId(undefined);
            setPage(page + 1);
          }}
        >
          {t("下一页")}
        </Button>
      </Space>
      <Failure error={choices.error || result.error} />
      {choices.loading || result.loading ? (
        <Spin />
      ) : result.data !== undefined ? (
        <Payload key={selected?.id} value={result.data} />
      ) : (
        <Empty description={t("此条件下没有已采集的快照")} />
      )}
    </>
  );
}
