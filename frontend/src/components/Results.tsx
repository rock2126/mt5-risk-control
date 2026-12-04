import { t } from "../i18n/locale";
import {
  Alert,
  Button,
  Descriptions,
  Drawer,
  Empty,
  Table,
  Checkbox,
  Popover,
} from "antd";
import { useState } from "react";
import type { Row } from "../api/types";
import { label } from "../labels";

export function Failure({
  error,
  retry,
}: {
  error?: string;
  retry?: () => void;
}) {
  return error ? (
    <Alert
      type="error"
      showIcon
      message={error}
      action={retry && <Button onClick={retry}>{t("重试")}</Button>}
    />
  ) : null;
}
export function display(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "number")
    return value.toLocaleString("zh-CN", {
      maximumFractionDigits: 8,
      useGrouping: false,
    });
  if (typeof value === "boolean") return value ? t("是") : t("否");
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}
export function Detail({ row, onClose }: { row?: Row; onClose: () => void }) {
  return (
    <Drawer
      title={t("记录明细")}
      width="min(640px,100vw)"
      open={!!row}
      onClose={onClose}
    >
      <Descriptions
        column={1}
        bordered
        size="small"
        items={Object.entries(row || {}).map(([key, value]) => ({
          key,
          label: label(key),
          children: <span className="value">{display(value)}</span>,
        }))}
      />
    </Drawer>
  );
}
export function ResultTable({
  rows,
  fields,
  preferenceKey,
  pageSize,
  onSort,
  sort,
  loading,
}: {
  pageSize?: number;
  rows: Row[];
  fields: string[];
  preferenceKey?: string;
  onSort?: (key: string, order: "asc" | "desc") => void;
  sort?: { key: string; order: "asc" | "desc" };
  loading: boolean;
}) {
  const [selected, setSelected] = useState<Row>();
  const storageKey = "lex:columns:" + preferenceKey;
  const [hidden, setHidden] = useState<string[]>(() => {
    if (!preferenceKey) return [];
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
      return Array.isArray(stored)
        ? stored.filter((k): k is string => typeof k === "string")
        : [];
    } catch {
      return [];
    }
  });
  const visible = fields.filter((key) => !hidden.includes(key));
  function selectColumns(selected: string[]) {
    if (!selected.length) return;
    const next = fields.filter((key) => !selected.includes(key));
    setHidden(next);
    localStorage.setItem(storageKey, JSON.stringify(next));
  }
  const columns = (visible.length ? visible : fields).map((key) => ({
    title: label(key),
    key,
    dataIndex: key,
    ...(onSort
      ? {
          sorter: true,
          sortOrder:
            sort?.key === key
              ? sort.order === "asc"
                ? ("ascend" as const)
                : ("descend" as const)
              : null,
        }
      : {}),
    ellipsis: true,
    width: 150,
    render: (value: unknown) =>
      typeof value === "object" && value !== null
        ? t("查看明细")
        : display(value),
  }));
  return (
    <>
      {preferenceKey && fields.length > 0 && (
        <div className="column-options">
          <Popover
            trigger="click"
            placement="bottomRight"
            content={
              <div className="column-list">
                <Checkbox.Group
                  value={visible.length ? visible : fields}
                  onChange={selectColumns}
                  options={fields.map((key) => ({
                    value: key,
                    label: label(key),
                  }))}
                />
                <Button size="small" onClick={() => selectColumns(fields)}>
                  {t("恢复全部列")}
                </Button>
              </div>
            }
          >
            <Button size="small">{t("显示列")}</Button>
          </Popover>
        </div>
      )}
      <Table
        size="small"
        loading={loading}
        rowKey="index"
        onChange={(_, __, sorter) => {
          if (!onSort || Array.isArray(sorter)) return;
          onSort(
            sorter.order ? String(sorter.columnKey) : "",
            sorter.order === "descend" ? "desc" : "asc",
          );
        }}
        pagination={
          pageSize
            ? { pageSize, hideOnSinglePage: true, showSizeChanger: false }
            : false
        }
        locale={{ emptyText: <Empty description={t("没有匹配的记录")} /> }}
        scroll={{ x: "max-content" }}
        columns={[
          {
            title: "",
            key: "detail",
            fixed: "left",
            width: 62,
            render: (_, item) => (
              <Button
                type="link"
                size="small"
                onClick={() => setSelected(rows[item.index])}
              >
                {t("明细")}
              </Button>
            ),
          },
          ...columns,
        ]}
        dataSource={rows.map((row, index) => ({ ...row, index }))}
      />
      <Detail row={selected} onClose={() => setSelected(undefined)} />
    </>
  );
}
