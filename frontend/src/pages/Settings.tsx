import { t } from "../i18n/locale";
import {
  App,
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
} from "antd";
import { useState } from "react";
import { messageOf, useResource, write } from "../api/client";
import { titles } from "../catalog";
import { Failure } from "../components/Results";

interface Setting {
  id?: number;
  revision?: number;
  pattern?: string;
  category?: string;
  priority?: number;
  name?: string;
  groups?: string[];
}
export default function Settings({
  kind,
  editable,
}: {
  kind: string;
  editable: boolean;
}) {
  const base = "/settings/" + (kind==="group-profiles"?"profile":kind);
  const list = useResource<Setting[]>(base);
  const category = kind === "category";
  const [edit, setEdit] = useState<Setting>();
  const [saving, setSaving] = useState(false);
  const [symbol, setSymbol] = useState("");
  const match = useResource<{
    symbol: string;
    category: string | null;
    mappingId: number | null;
  }>(
    category && symbol
      ? "/settings/category/resolve?symbol=" + encodeURIComponent(symbol)
      : null,
  );
  const { message } = App.useApp();
  async function save(value: Setting) {
    setSaving(true);
    try {
      await write(
        edit?.id ? `${base}/${edit.id}?revision=${edit.revision}` : base,
        edit?.id ? "PUT" : "POST",
        value,
      );
      setEdit(undefined);
      list.reload();
      match.reload();
    } catch (e) {
      message.error(messageOf(e));
    } finally {
      setSaving(false);
    }
  }
  async function remove(value: Setting) {
    try {
      await write(`${base}/${value.id}?revision=${value.revision}`, "DELETE");
      list.reload();
      match.reload();
    } catch (e) {
      message.error(messageOf(e));
    }
  }
  return (
    <>
      <div className="heading">
        <h1>{titles[kind]}</h1>
        {editable && (
          <Button
            type="primary"
            onClick={() => setEdit({ priority: 100, groups: [] })}
          >
            {t("新增")}
          </Button>
        )}
      </div>
      {category && (
        <div className="panel">
          <Input.Search
            style={{ maxWidth: 360 }}
            aria-label={t("测试品种")}
            placeholder={t("例如 XAUUSD.b")}
            enterButton={t("测试品种")}
            allowClear
            onSearch={(s) => {
              setSymbol(s.trim());
              match.reload();
            }}
          />
          {match.data && (
            <p>
              {match.data.symbol} ·{" "}
              {match.data.category
                ? match.data.category +
                  t("（映射 ") +
                  match.data.mappingId +
                  "）"
                : t("没有匹配的映射")}
            </p>
          )}
          <Failure error={match.error} retry={match.reload} />
        </div>
      )}
      <Failure error={list.error} />
      <Table<Setting>
        size="small"
        rowKey="id"
        loading={list.loading}
        dataSource={list.data}
        columns={[
          ...(category
            ? [
                { title: t("匹配模式"), dataIndex: "pattern" },
                { title: t("分类"), dataIndex: "category" },
                { title: t("优先级"), dataIndex: "priority" },
              ]
            : [
                { title: t("名称"), dataIndex: "name" },
                {
                  title: t("账户组"),
                  dataIndex: "groups",
                  render: (v: string[]) => v.join(", "),
                },
              ]),
          {
            title: t("操作"),
            render: (_, row) =>
              editable && (
                <Space>
                  <Button size="small" onClick={() => setEdit(row)}>
                    {t("编辑")}
                  </Button>
                  <Popconfirm
                    title={t("删除这条配置？")}
                    onConfirm={() => remove(row)}
                  >
                    <Button size="small" danger>
                      {t("删除")}
                    </Button>
                  </Popconfirm>
                </Space>
              ),
          },
        ]}
      />
      {edit && (
        <Modal
          open
          title={titles[kind]}
          onCancel={() => setEdit(undefined)}
          footer={null}
        >
          <Form layout="vertical" initialValues={edit} onFinish={save}>
            {category ? (
              <>
                <Form.Item
                  name="pattern"
                  label={t("品种匹配模式")}
                  rules={[{ required: true, max: 64 }]}
                >
                  <Input />
                </Form.Item>
                <Form.Item
                  name="category"
                  label={t("分类")}
                  rules={[{ required: true, max: 64 }]}
                >
                  <Input />
                </Form.Item>
                <Form.Item
                  name="priority"
                  label={t("优先级")}
                  rules={[{ required: true }]}
                >
                  <InputNumber precision={0} />
                </Form.Item>
              </>
            ) : (
              <>
                <Form.Item
                  name="name"
                  label={t("方案名称")}
                  rules={[{ required: true, max: 64 }]}
                >
                  <Input />
                </Form.Item>
                <Form.Item name="groups" label={t("账户组")}>
                  <Select mode="tags" />
                </Form.Item>
              </>
            )}
            <Button type="primary" htmlType="submit" loading={saving}>
              {t("保存")}
            </Button>
          </Form>
        </Modal>
      )}
    </>
  );
}
