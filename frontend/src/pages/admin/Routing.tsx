import { useState } from "react";
import {
  App,
  Button,
  Checkbox,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
} from "antd";
import { get, messageOf, useResource, write } from "../../api/client";
import { Failure, ResultTable } from "../../components/Results";
import type { Row } from "../../api/types";
import { t } from "../../i18n/locale";

interface Rule {
  priority: number;
  server?: string;
  login?: number;
  groupPattern?: string;
  securityPattern?: string;
  symbolPattern?: string;
  fractionA: number;
  profileLabel?: string;
  enabled: boolean;
  note?: string;
}
interface Version {
  id: number;
  revision: number;
  rule: Rule;
  actor: string;
  effectiveAt: string;
  deleted: boolean;
}
const root = "/routing-rules";
const dimensions = [
  ["server", "服务器"],
  ["groupPattern", "账户组掩码"],
  ["securityPattern", "品种类别掩码"],
  ["symbolPattern", "品种掩码"],
] as const;
export default function Routing({
  editable,
  dealer = false,
}: {
  editable: boolean;
  dealer?: boolean;
}) {
  const data = useResource<Version[]>(root);
  const serverOptions = useResource<{ servers: string[] }>(
    "/reports/hub-balance/options",
  );
  const serverField = (
    <Select
      allowClear
      showSearch
      aria-label={t("服务器")}
      placeholder={t("全部服务器")}
      style={{ minWidth: 155 }}
      popupMatchSelectWidth={false}
      options={[
        { value: "", label: t("全部服务器") },
        ...Array.from(
          new Set([
            ...(serverOptions.data?.servers ?? []),
            ...(data.data ?? [])
              .map((v) => v.rule.server)
              .filter((s): s is string => !!s),
          ]),
        )
          .sort()
          .map((value) => ({ value, label: value })),
      ]}
    />
  );
  const [editing, setEditing] = useState<Partial<Version>>(),
    [historyId, setHistoryId] = useState<number>();
  const history = useResource<Version[]>(
    historyId ? root + "/" + historyId + "/history" : null,
  );
  const [match, setMatch] = useState<{
    matchedRuleId: number | null;
    fraction: number;
    viaDefault: boolean;
  }>();
  const [busy, setBusy] = useState(false);
  const { message } = App.useApp();
  async function save(values: Rule) {
    setBusy(true);
    try {
      const id = editing?.id;
      await write(
        id ? root + "/" + id + "?revision=" + editing?.revision : root,
        id ? "PUT" : "POST",
        { ...values, fractionA: values.fractionA / 100 },
      );
      setEditing(undefined);
      data.reload();
      setMatch(undefined);
    } catch (e) {
      message.error(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  async function remove(row: Version) {
    try {
      await write(root + "/" + row.id + "?revision=" + row.revision, "DELETE");
      data.reload();
      setMatch(undefined);
    } catch (e) {
      message.error(messageOf(e));
    }
  }
  async function preview(values: Record<string, string>) {
    try {
      const query = new URLSearchParams(
        Object.entries(values).filter(([, val]) => val != null && val !== ""),
      );
      setMatch(await get(root + "/preview?" + query));
    } catch (e) {
      setMatch(undefined);
      message.error(messageOf(e));
    }
  }
  const ruleForm = (
    <Form
      key={editing?.id ?? "new"}
      className={dealer && !editing ? "routing-create" : undefined}
      layout={dealer && !editing ? "inline" : "vertical"}
      initialValues={
        editing?.rule
          ? { ...editing?.rule, fractionA: editing?.rule.fractionA * 100 }
          : { enabled: true, priority: 10, fractionA: 100 }
      }
      onFinish={save}
    >
      <Form.Item
        name="priority"
        label={t("优先级")}
        rules={[{ required: true }]}
      >
        <InputNumber precision={0} />
      </Form.Item>
      <Form.Item name="profileLabel" label={t("配置名称")}>
        <Input maxLength={160} />
      </Form.Item>
      <Form.Item name="login" label={t("账号")}>
        <InputNumber min={1} precision={0} />
      </Form.Item>
      {dimensions.map(([key, label]) => (
        <Form.Item name={key} label={t(label)} key={key}>
          {key === "server" ? serverField : <Input maxLength={150} />}
        </Form.Item>
      ))}
      <Form.Item name="fractionA" label="A-Book %" rules={[{ required: true }]}>
        <InputNumber min={0} max={100} />
      </Form.Item>
      <Form.Item name="note" label={t("备注")}>
        <Input.TextArea maxLength={1000} />
      </Form.Item>
      <Form.Item name="enabled" valuePropName="checked">
        <Checkbox>{t("启用")}</Checkbox>
      </Form.Item>
      <Button htmlType="submit" type="primary" loading={busy}>
        {t(dealer && !editing ? "新增规则" : "保存")}
      </Button>
    </Form>
  );
  const ruleTable = (
    <>
      <div className="table-toolbar">
        {editable && !dealer && (
          <Button type="primary" onClick={() => setEditing({})}>
            {t(dealer ? "新增规则" : "新增分仓规则")}
          </Button>
        )}
      </div>
      <Table
        rowKey="id"
        loading={data.loading}
        dataSource={data.data ?? []}
        scroll={{ x: 1100 }}
        size="small"
        columns={[
          { title: t("优先级"), dataIndex: ["rule", "priority"] },
          ...(dealer
            ? [
                {
                  title: "Scope",
                  render: (_: unknown, v: Version) =>
                    [
                      v.rule.server,
                      v.rule.login,
                      v.rule.groupPattern,
                      v.rule.securityPattern,
                      v.rule.symbolPattern,
                    ]
                      .filter(Boolean)
                      .join(" · ") || t("全部"),
                },
                {
                  title: "A %",
                  render: (_: unknown, v: Version) =>
                    Number((v.rule.fractionA * 100).toFixed(2)) + "%",
                },
                { title: "Profile", dataIndex: ["rule", "profileLabel"] },
                { title: t("备注"), dataIndex: ["rule", "note"] },
              ]
            : [
                { title: t("配置名称"), dataIndex: ["rule", "profileLabel"] },
                { title: t("账号"), dataIndex: ["rule", "login"] },
                ...dimensions.map(([key, label]) => ({
                  title: t(label),
                  dataIndex: ["rule", key],
                })),
                {
                  title: "A-Book %",
                  render: (_: unknown, r: Version) =>
                    String(r.rule.fractionA * 100) + "%",
                },
                {
                  title: t("启用"),
                  render: (_: unknown, r: Version) =>
                    t(r.rule.enabled ? "是" : "否"),
                },
              ]),
          {
            title: t("操作"),
            render: (_, r) => (
              <Space>
                <Button size="small" onClick={() => setHistoryId(r.id)}>
                  {t("修订历史")}
                </Button>
                {editable && (
                  <>
                    <Button size="small" onClick={() => setEditing(r)}>
                      {t("编辑")}
                    </Button>
                    <Popconfirm
                      title={t("删除此规则？")}
                      onConfirm={() => remove(r)}
                    >
                      <Button size="small" danger>
                        {t("删除")}
                      </Button>
                    </Popconfirm>
                  </>
                )}
              </Space>
            ),
          },
        ]}
      />
    </>
  );
  const previewForm = (
    <>
      <Form
        layout="inline"
        className="filters"
        onFinish={preview}
        onValuesChange={() => setMatch(undefined)}
      >
        {[
          ["server", "服务器"],
          ["login", "账号"],
          ["group", "账户组"],
          ["security", "品种类别"],
          ["symbol", "品种"],
        ].map(([key, label]) => (
          <Form.Item name={key} label={t(label)} key={key}>
            {key === "server" ? (
              serverField
            ) : key === "login" ? (
              <InputNumber min={1} precision={0} />
            ) : (
              <Input />
            )}
          </Form.Item>
        ))}
        <Button htmlType="submit" type="primary">
          {t(dealer ? "试算" : "测试匹配")}
        </Button>
      </Form>
      {match && (
        <Tag>
          {match.viaDefault
            ? t("默认分仓")
            : t("命中规则") + " #" + match.matchedRuleId}{" "}
          · A-Book {match.fraction * 100}%
        </Tag>
      )}
    </>
  );
  return (
    <>
      <Failure error={data.error} retry={data.reload} />
      {dealer ? (
        <>
          {editable && (
            <section className="panel routing-block">
              <h2>{t("新增路由规则")}</h2>
              {!editing && ruleForm}
            </section>
          )}
          <section className="panel routing-block">
            <h2>{t("路由试算器")}</h2>
            {previewForm}
          </section>
          <section className="panel routing-block">
            <h2>{t("STP 路由规则")}</h2>
            {ruleTable}
          </section>
        </>
      ) : (
        <Tabs
          items={[
            { key: "rules", label: t("分仓规则"), children: ruleTable },
            { key: "preview", label: t("规则匹配测试"), children: previewForm },
          ]}
        />
      )}
      {editing && (
        <Modal
          open
          title={t("分仓规则")}
          onCancel={() => setEditing(undefined)}
          footer={null}
        >
          {ruleForm}
        </Modal>
      )}
      <Modal
        open={!!historyId}
        title={t("修订历史")}
        width={780}
        footer={null}
        onCancel={() => setHistoryId(undefined)}
      >
        <Failure error={history.error} />
        <ResultTable
          rows={(history.data ?? []).map((v) => ({ ...v, ...v.rule }) as Row)}
          fields={[
            "revision",
            "effectiveAt",
            "actor",
            "priority",
            "fractionA",
            "enabled",
            "note",
          ]}
          loading={history.loading}
        />
      </Modal>
    </>
  );
}
