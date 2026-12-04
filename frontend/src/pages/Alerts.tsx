import { t } from "../i18n/locale";
import {
  App,
  Button,
  Drawer,
  Input,
  Segmented,
  Popconfirm,
  Pagination,
  Select,
  Space,
  Table,
  Tag,
} from "antd";
import AlertFilters, { readAlertSearch } from "../components/AlertFilters";
import { CheckOutlined, CloseOutlined, EyeOutlined } from "@ant-design/icons";
import { useEffect, useState } from "react";
import { messageOf, useResource, write } from "../api/client";
import { apiUrl } from "../api/mode";
import type { AlertRow, Page, Row, Source, RuleSchema } from "../api/types";
import { queues, priorities } from "../catalog";
import { Detail, Failure } from "../components/Results";

export default function Alerts({
  editable,
  search,
}: {
  editable: boolean;
  search: string;
}) {
  const [status, setStatus] = useState(() => {
    const value = new URLSearchParams(search).get("status");
    return value === "" || (value && Object.hasOwn(queues, value))
      ? value
      : "pending";
  });
  const [filters, setFilters] = useState(() => readAlertSearch(search));
  const [filterVersion, setFilterVersion] = useState(0);
  const sources = useResource<Source[]>("/sources/options");
  const schemas = useResource<RuleSchema[]>("/rules/schemas");
  const query = new URLSearchParams({ ...filters, status });
  const counts = (value: string) =>
    value
      ? (list.data?.queues[value] ?? 0)
      : Object.values(list.data?.queues ?? {}).reduce((sum, n) => sum + n, 0);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [selected, setSelected] = useState<AlertRow>();
  const [showEvidence, setShowEvidence] = useState(false);
  const [note, setNote] = useState("");
  const [decision, setDecision] = useState("handled");
  const [busy, setBusy] = useState(false);
  const list = useResource<Page<AlertRow> & { queues: Record<string, number> }>(
    "/alerts?" +
      new URLSearchParams({
        status,
        ...filters,
        page: String(page),
        size: String(size),
      }),
  );
  useEffect(() => {
    window.addEventListener("risk-alert-created", list.reload);
    return () => window.removeEventListener("risk-alert-created", list.reload);
  }, [list.reload]);
  const evidence = useResource<Row>(selected ? "/alerts/" + selected.id : null);
  const { message } = App.useApp();
  async function save() {
    if (!selected) return;
    setBusy(true);
    try {
      await write("/alerts/" + selected.id, "PUT", {
        status: decision,
        note,
        revision: selected.revision,
      });
      setSelected(undefined);
      list.reload();
      message.success(t("处置已保存"));
    } catch (e) {
      message.error(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  function apply(filters: Record<string, string>, status: string) {
    setStatus(status);
    setFilters(filters);
    setPage(1);
    setFilterVersion((v) => v + 1);
  }
  function inspect(row: AlertRow, next = row.status) {
    setSelected(row);
    setNote(row.note || "");
    setDecision(next);
  }
  return (
    <div className="console-alerts">
      <div className="console-heading">
        <h1>{t("告警处理")}</h1>
        <span>{t("查看引擎触发的告警及处理状态")}</span>
      </div>
      <AlertFilters
        key={filterVersion}
        values={filters}
        status={status}
        sources={sources.data ?? []}
        rules={schemas.data ?? []}
        onSearch={apply}
      />
      <section className="dashboard-card alert-results">
        <div className="alert-toolbar">
          <Segmented
            aria-label={t("告警状态")}
            value={status}
            onChange={(v) => apply(filters, String(v))}
            options={Object.entries({ ...queues, "": t("全部状态") }).map(
              ([value, label]) => ({
                value,
                label: counts(value).toLocaleString() + " " + label,
              }),
            )}
          />
          <Space wrap>
            <Button size="small" onClick={list.reload}>
              {t("刷新")}
            </Button>
            <Button
              size="small"
              href={apiUrl("/alerts/csv?layout=console&" + query)}
            >
              {t("导出 CSV")}
            </Button>
            {editable && (!status || status === "pending") && (
              <Popconfirm
                title={t("将当前筛选范围内的待处理告警全部标为已读？")}
                onConfirm={async () => {
                  try {
                    const r = await write<{ updated: number }>(
                      "/alerts/mark-viewed?" + query,
                      "POST",
                    );
                    message.success(t("已标记 ") + r.updated + t(" 条"));
                    setPage(1);
                    list.reload();
                  } catch (e) {
                    message.error(messageOf(e));
                  }
                }}
              >
                <Button disabled={!counts("pending")}>
                  {t("全部标为已读")}
                </Button>
              </Popconfirm>
            )}
          </Space>
        </div>
        <Failure error={list.error} />
        <Table<AlertRow>
          loading={list.loading}
          pagination={false}
          size="small"
          rowKey="id"
          dataSource={list.data?.rows}
          scroll={{ x: 2980 }}
          columns={[
            { title: t("告警 ID"), dataIndex: "id", width: 96 },
            {
              title: t("产品"),
              dataIndex: "product",
              width: 86,
              render: (v) => (
                <Tag color={v === "HUB" ? "purple" : "blue"}>{v}</Tag>
              ),
            },
            {
              title: t("数据源"),
              dataIndex: "sourceName",
              width: 145,
              render: (v) => v || "—",
            },
            {
              title: t("优先级"),
              dataIndex: "priority",
              width: 88,
              render: (v) =>
                v ? (
                  <Tag color={v === "medium" ? "gold" : "red"}>
                    {priorities[v] ?? v}
                  </Tag>
                ) : (
                  "—"
                ),
            },
            {
              title: t("规则类型"),
              dataIndex: "ruleTypeName",
              width: 192,
              render: (v, row) =>
                t(
                  schemas.data?.find((r) => r.type === row.ruleType)?.nameZh ??
                    v ??
                    "",
                ) || "—",
            },
            {
              title: t("规则名称"),
              dataIndex: "ruleName",
              width: 180,
              ellipsis: true,
            },
            {
              title: t("平台"),
              dataIndex: "platform",
              width: 85,
              render: (v) => (v ? <Tag>{v}</Tag> : "—"),
            },
            { title: t("交易账号"), dataIndex: "tradeAccount", width: 115 },
            ...(
              [
                ["账户名称", "accountName", 145],
                ["账户组", "groupName", 170],
                ["品种", "symbol", 115],
                ["币种", "currency", 72],
                ["数值", "valueText", 170],
                ["摘要", "summary", 280],
                ["触发时间（UTC+0）", "occurredAt", 176],
                ["服务器时间", "serverTime", 176],
                ["服务器时区", "serverZone", 90],
                ["状态", "status", 80],
                ["经办人", "handledBy", 100],
                ["处理时间", "handledAt", 165],
                ["备注", "note", 150],
              ] as const
            ).map(([title, key, width]) => ({
              title: t(title),
              dataIndex: key,
              width,
              ellipsis: true,
              render: (value: string) =>
                key === "status"
                  ? queues[value]
                  : (["occurredAt", "serverTime", "handledAt"].includes(key)
                      ? value?.replace("T", " ").slice(0, 19)
                      : value) || "—",
            })),
            {
              title: t("操作"),
              fixed: "right",
              width: editable ? 105 : 48,
              render: (_, row) => (
                <Space size={2}>
                  {editable && (
                    <>
                      <Button
                        size="small"
                        aria-label={t("处理")}
                        title={t("处理")}
                        icon={<CheckOutlined />}
                        onClick={() => inspect(row, "handled")}
                      />
                      <Button
                        size="small"
                        aria-label={t("忽略")}
                        title={t("忽略")}
                        icon={<CloseOutlined />}
                        onClick={() => inspect(row, "ignored")}
                      />
                    </>
                  )}
                  <Button
                    size="small"
                    aria-label={t("详情")}
                    title={t("详情")}
                    icon={<EyeOutlined />}
                    onClick={() => inspect(row)}
                  />
                </Space>
              ),
            },
          ]}
        />
        <Pagination
          className="pager"
          current={page}
          pageSize={size}
          total={list.data?.total || 0}
          onChange={(p, s) => {
            setPage(s === size ? p : 1);
            setSize(s);
          }}
          showSizeChanger
        />
      </section>
      <Drawer
        open={!!selected}
        title={t("告警 #") + selected?.id}
        onClose={() => {
          setSelected(undefined);
          setShowEvidence(false);
        }}
      >
        <p>{selected?.summary}</p>
        <Failure error={evidence.error} />
        <Button disabled={!evidence.data} onClick={() => setShowEvidence(true)}>
          {t("查看触发时数据")}
        </Button>
        <h3>{t("处理记录")}</h3>
        <p>
          {queues[selected?.status || ""]} ·{" "}
          {selected?.handledBy || t("尚无处理人")}
        </p>
        {editable ? (
          <Space direction="vertical" style={{ width: "100%" }}>
            <Select
              aria-label={t("处理结果")}
              value={decision}
              onChange={setDecision}
              options={Object.entries(queues).map(([value, label]) => ({
                value,
                label,
              }))}
            />
            <Input.TextArea
              maxLength={2000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("处理备注")}
            />
            <Button type="primary" loading={busy} onClick={save}>
              {t("保存处置")}
            </Button>
          </Space>
        ) : (
          <p>{selected?.note}</p>
        )}
      </Drawer>
      <Detail
        row={showEvidence ? evidence.data : undefined}
        onClose={() => setShowEvidence(false)}
      />
    </div>
  );
}
