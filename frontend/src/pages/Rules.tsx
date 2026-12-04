import { language, t } from "../i18n/locale";
import {
  App,
  Button,
  Checkbox,
  Drawer,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
} from "antd";
import { useState } from "react";
import { messageOf, useResource, write } from "../api/client";
import type { Rule, RuleField, RuleSchema, Source } from "../api/types";
import { priorities } from "../catalog";
import { Failure } from "../components/Results";

import RuleHelp from "../components/RuleHelp";
import { ruleMeaning } from "./ruleMeaning";
import RuleCloneDialog from "./RuleCloneDialog";

const scopeFields = {
  scopeGroups: t("账户组"),
  scopeLogins: t("账号"),
  scopeSymbols: t("品种"),
  scopeCurrencies: t("货币"),
};
const options = (values: Record<string, string>) =>
  Object.entries(values).map(([value, label]) => ({ value, label }));

function FieldInput({ field }: { field: RuleField }) {
  const caption = language === "en" ? field.labelEn : field.labelZh;
  const help = language === "en" ? field.helpEn : field.helpZh;
  const base = {
    name: ["params", field.key],
    label: (
      <span className="rule-with-help">
        {caption}
        {help && <RuleHelp name={caption} text={help} />}
      </span>
    ),
  };
  if (field.type === "bool")
    return (
      <Form.Item {...base} valuePropName="checked">
        <Checkbox />
      </Form.Item>
    );
  const required =
    field.required && !["string", "stringList"].includes(field.type);
  const item = { ...base, rules: [{ required }] };
  if (["int", "number"].includes(field.type))
    return (
      <Form.Item {...item}>
        <InputNumber
          min={field.min ?? undefined}
          max={field.max ?? undefined}
          precision={field.type === "int" ? 0 : undefined}
        />
      </Form.Item>
    );
  if (field.type === "enum" || field.type === "enumMulti")
    return (
      <Form.Item {...item}>
        <Select
          mode={field.type === "enumMulti" ? "multiple" : undefined}
          options={field.options?.map((o) => ({
            value: o.value,
            label: t(o.labelZh),
          }))}
        />
      </Form.Item>
    );
  if (field.type === "stringList")
    return (
      <Form.Item {...item}>
        <Select mode="tags" tokenSeparators={[",", "，"]} />
      </Form.Item>
    );
  return (
    <Form.Item {...item}>
      <Input />
    </Form.Item>
  );
}

function RuleEditor({
  rule,
  schema,
  sources,
  done,
  close,
}: {
  rule: Rule;
  schema: RuleSchema;
  sources: Source[];
  done: () => void;
  close: () => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form] = Form.useForm<Rule>();
  const source = Form.useWatch("dataSourceId", form) ?? rule.dataSourceId;
  const params = Form.useWatch("params", form) ?? rule.params;
  const scopeSymbols = Form.useWatch("scopeSymbols", form) ?? rule.scopeSymbols;
  const requirements = useResource<Record<string, string>>(
    source ? "/rules/source-requirements?source=" + source : null,
  );
  const requirement = requirements.data?.[String(schema.type)];
  async function save(input: Rule) {
    setBusy(true);
    setError("");
    try {
      await write(
        rule.id ? `/rules/${rule.id}?revision=${rule.revision}` : "/rules",
        rule.id ? "PUT" : "POST",
        { ...input, type: schema.type },
      );
      done();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Drawer
      open
      width="min(640px,100vw)"
      title={
        <span className="rule-with-help">
          {t(schema.nameZh)}
          <RuleHelp
            name={t(schema.nameZh)}
            text={ruleMeaning(schema, { params, scopeSymbols })}
          />
        </span>
      }
      onClose={close}
      extra={
        <Button type="primary" loading={busy} onClick={() => form.submit()}>
          {t("保存规则")}
        </Button>
      }
    >
      <Failure error={error} />
      <Form form={form} layout="vertical" initialValues={rule} onFinish={save}>
        <Form.Item
          name="name"
          label={t("规则名称")}
          rules={[{ required: true, max: 200 }]}
        >
          <Input />
        </Form.Item>
        <div className="form-grid">
          <Form.Item
            name="dataSourceId"
            label={t("数据源")}
            rules={[{ required: true }]}
          >
            <Select
              options={sources.map((s) => ({ label: s.name, value: s.id }))}
            />
          </Form.Item>
          <Form.Item name="priority" label={t("优先级")}>
            <Select options={options(priorities)} />
          </Form.Item>
        </div>
        <h3>{t("触发条件")}</h3>
        {schema.fields.map((field) => (
          <FieldInput key={field.key} field={field} />
        ))}
        <h3>{t("适用范围")}</h3>
        <div className="form-grid">
          {Object.entries(scopeFields).map(([key, label]) => (
            <Form.Item key={key} name={key} label={label}>
              <Select
                mode="tags"
                tokenSeparators={[",", "，"]}
                placeholder={t("全部")}
              />
            </Form.Item>
          ))}
        </div>
        <div className="form-grid">
          <Form.Item name="reportIntervalSec" label={t("提醒间隔（秒）")}>
            <InputNumber min={0} precision={0} />
          </Form.Item>
          <Form.Item
            name="maxRemindCount"
            label={t("最大提醒次数（0 表示不限）")}
          >
            <InputNumber min={0} precision={0} />
          </Form.Item>
        </div>
        <Form.Item name="resetOnValueChange" valuePropName="checked">
          <Checkbox>{t("指标变化时重置提醒计数")}</Checkbox>
        </Form.Item>
        <Form.Item name="enabled" valuePropName="checked">
          <Checkbox disabled={Boolean(requirement)}>{t("启用规则")}</Checkbox>
        </Form.Item>
        {requirement && <p>{t(requirement)}</p>}
      </Form>
    </Drawer>
  );
}
export default function Rules({
  editable,
  requestedType,
  showAlerts,
}: {
  editable: boolean;
  requestedType: number;
  showAlerts: boolean;
}) {
  const schemas = useResource<RuleSchema[]>("/rules/schemas");
  const sourceList = useResource<Source[]>("/sources/options");
  const type =
    schemas.data && !schemas.data.some((s) => s.type === requestedType)
      ? (schemas.data[0]?.type ?? 1)
      : requestedType;
  const [editor, setEditor] = useState<Rule>();
  const [clone, setClone] = useState<{ rule?: Rule }>();
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<number>();
  const list = useResource<Rule[]>("/rules?type=" + type);
  const schema = schemas.data?.find((item) => item.type === type);
  const { message } = App.useApp();
  const sources = sourceList.data || [];
  function create() {
    if (!schema) return;
    setEditor({
      type,
      dataSourceId:
        sources.find((source) => source.id === 103)?.id ?? sources[0]?.id,
      enabled: false,
      name: "",
      priority: "medium",
      scopeGroups: [],
      scopeSymbols: [],
      scopeCurrencies: [],
      scopeLogins: [],
      params: Object.fromEntries(schema.fields.map((f) => [f.key, f.default])),
      ...schema.throttle,
    });
  }
  async function change(row: Rule, remove = false) {
    try {
      await write(
        `/rules/${row.id}?revision=${row.revision}`,
        remove ? "DELETE" : "PUT",
        remove ? undefined : { ...row, enabled: !row.enabled },
      );
      list.reload();
    } catch (e) {
      message.error(messageOf(e));
    }
  }
  return (
    <>
      <div className="heading">
        <h1>{t("风控规则")}</h1>
        {editable && (
          <Space>
            <Button onClick={() => setClone({})}>{t("批量复制规则")}</Button>
            <Button type="primary" onClick={create} disabled={!schema}>
              {t("新建规则")}
            </Button>
          </Space>
        )}
      </div>
      <Failure error={schemas.error || sourceList.error || list.error} />
      <div className="panel">
        <div className="table-toolbar">
          <span className="rule-with-help">
            <Select
              aria-label={t("规则类型")}
              showSearch
              optionFilterProp="label"
              value={type}
              onChange={(id) => {
                location.hash = "/rules?type=" + id;
              }}
              style={{ minWidth: 240 }}
              options={schemas.data?.map((s) => ({
                value: s.type,
                label: t(s.nameZh),
              }))}
            />
            {schema && (
              <RuleHelp name={t(schema.nameZh)} text={ruleMeaning(schema)} />
            )}
          </span>
          <Input
            allowClear
            placeholder={t("规则名称")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 180 }}
          />
          <Select
            allowClear
            placeholder={t("数据源")}
            value={sourceFilter}
            onChange={setSourceFilter}
            options={sources.map((s) => ({ value: s.id, label: s.name }))}
            style={{ minWidth: 140 }}
          />
          <Button onClick={list.reload}>{t("刷新")}</Button>
          {showAlerts && (
            <Button
              href={
                "#/alerts?status=&ruleType=" +
                type +
                (sourceFilter ? "&source=" + sourceFilter : "")
              }
            >
              {t("最近告警")}
            </Button>
          )}
        </div>
        <Table<Rule>
          rowKey="id"
          loading={list.loading}
          dataSource={list.data?.filter(
            (r) =>
              (!sourceFilter || r.dataSourceId === sourceFilter) &&
              r.name
                .toLocaleLowerCase()
                .includes(search.trim().toLocaleLowerCase()),
          )}
          size="small"
          scroll={{ x: 780 }}
          columns={[
            {
              title: t("规则名称"),
              dataIndex: "name",
              render: (name: string, row) => (
                <span className="rule-with-help">
                  {name}
                  {schema && (
                    <RuleHelp name={name} text={ruleMeaning(schema, row)} />
                  )}
                </span>
              ),
            },
            {
              title: t("数据源"),
              dataIndex: "dataSourceId",
              render: (id) => sources.find((s) => s.id === id)?.name,
            },
            {
              title: t("优先级"),
              dataIndex: "priority",
              render: (p) => priorities[p],
            },
            {
              title: t("状态"),
              dataIndex: "enabled",
              render: (b) => (
                <Tag color={b ? "green" : undefined}>
                  {b ? t("已启用") : t("已停用")}
                </Tag>
              ),
            },
            {
              title: t("操作"),
              render: (_, row) =>
                editable ? (
                  <Space wrap>
                    <Button size="small" onClick={() => setEditor(row)}>
                      {t("编辑")}
                    </Button>
                    <Button
                      size="small"
                      onClick={() => setClone({ rule: row })}
                    >
                      {t("复制")}
                    </Button>
                    <Button size="small" onClick={() => change(row)}>
                      {row.enabled ? t("停用") : t("启用")}
                    </Button>
                    <Popconfirm
                      title={t("删除这条规则？")}
                      onConfirm={() => change(row, true)}
                    >
                      <Button size="small" danger>
                        {t("删除")}
                      </Button>
                    </Popconfirm>
                  </Space>
                ) : (
                  t("只读")
                ),
            },
          ]}
        />
      </div>
      {clone && (
        <RuleCloneDialog
          rule={clone.rule}
          sources={sources}
          close={() => setClone(undefined)}
          saved={() => {
            setClone(undefined);
            list.reload();
            message.success(t("已保存"));
          }}
        />
      )}
      {editor && schema && (
        <RuleEditor
          rule={editor}
          schema={schema}
          sources={sources}
          close={() => setEditor(undefined)}
          done={() => {
            setEditor(undefined);
            list.reload();
            message.success(t("已保存"));
          }}
        />
      )}
    </>
  );
}
