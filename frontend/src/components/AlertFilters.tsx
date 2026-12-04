import { Button, Form, Input, Select } from "antd";
import type { RuleSchema, Source } from "../api/types";
import { priorities, queues } from "../catalog";
import { t } from "../i18n/locale";

export type AlertSearch = Record<string, string>;
const fieldKeys = [
  "source",
  "platform",
  "product",
  "ruleType",
  "ruleName",
  "alertId",
  "login",
  "priority",
  "after",
  "before",
  "symbol",
  "keyword",
];
export function readAlertSearch(search: string): AlertSearch {
  const params = new URLSearchParams(search);
  const initial: AlertSearch = {};
  for (const key of fieldKeys) {
    const value = params.get(key);
    if (value) initial[key] = value;
  }
  for (const [param, key] of [
    ["from", "after"],
    ["to", "before"],
  ]) {
    const value = params.get(param);
    if (!value || initial[key]) continue;
    const date = new Date(value);
    if (!Number.isFinite(date.valueOf())) continue;
    if (key === "before" && value.length === 10)
      date.setUTCDate(date.getUTCDate() + 1);
    initial[key] = date.toISOString().slice(0, value.length === 10 ? 16 : 19);
  }
  return initial;
}
type Props = {
  values: AlertSearch;
  status: string;
  sources: Source[];
  rules: RuleSchema[];
  onSearch: (values: AlertSearch, status: string) => void;
};
export default function AlertFilters({
  values,
  status,
  sources,
  rules,
  onSearch,
}: Props) {
  const [form] = Form.useForm();
  const options = (labels: Record<string, string>) =>
    Object.entries(labels).map(([value, label]) => ({ value, label }));
  return (
    <Form
      form={form}
      layout="vertical"
      initialValues={{ ...values, status }}
      className="alert-filters dashboard-card"
      onFinish={({ status, ...filters }) =>
        onSearch(
          Object.fromEntries(
            Object.entries(filters)
              .filter(([, v]) => v != null && String(v).trim())
              .map(([k, v]) => [k, String(v).trim()]),
          ),
          status ?? "",
        )
      }
    >
      <Form.Item name="product" label={t("产品")}>
        <Select
          allowClear
          options={options({ RG: t("风控中心"), HUB: t("交易中心") })}
        />
      </Form.Item>
      <Form.Item name="source" label={t("数据源")}>
        <Select
          allowClear
          options={sources.map((s) => ({ value: String(s.id), label: s.name }))}
        />
      </Form.Item>
      <Form.Item name="ruleType" label={t("规则类型")}>
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          options={rules.map((r) => ({
            value: String(r.type),
            label: t(r.nameZh),
          }))}
        />
      </Form.Item>
      <Form.Item name="status" label={t("状态")}>
        <Select options={options({ "": t("全部状态"), ...queues })} />
      </Form.Item>
      <Form.Item name="platform" label={t("平台")}>
        <Select
          allowClear
          options={[...new Set(sources.map((s) => s.platform))].map(
            (value) => ({ value, label: value }),
          )}
        />
      </Form.Item>
      <Form.Item name="after" label={t("开始时间（UTC+0）")}>
        <Input type="datetime-local" step="1" />
      </Form.Item>
      <Form.Item name="before" label={t("截止时间（UTC+0）")}>
        <Input type="datetime-local" step="1" />
      </Form.Item>
      <Form.Item name="login" label={t("交易账号")}>
        <Input allowClear />
      </Form.Item>
      <Form.Item name="alertId" label={t("告警 ID")}>
        <Input type="number" min={1} />
      </Form.Item>
      <Form.Item name="ruleName" label={t("规则名称")}>
        <Input allowClear />
      </Form.Item>
      <Form.Item name="priority" label={t("优先级")}>
        <Select allowClear options={options(priorities)} />
      </Form.Item>
      <Form.Item name="symbol" label={t("品种")}>
        <Input allowClear />
      </Form.Item>
      <Form.Item name="keyword" label={t("摘要或账号")}>
        <Input allowClear />
      </Form.Item>
      <div className="alert-filter-actions">
        <Button aria-label={t("重置")} onClick={() => onSearch({}, "pending")}>
          {t("重置")}
        </Button>
        <Button type="primary" htmlType="submit">
          {t("查询")}
        </Button>
      </div>
    </Form>
  );
}
