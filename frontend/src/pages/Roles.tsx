import { t } from "../i18n/locale";
import {
  App,
  Button,
  Checkbox,
  Form,
  Input,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tag,
} from "antd";
import { useState } from "react";
import { useResource, write, messageOf } from "../api/client";
import { Failure } from "../components/Results";

interface Role {
  key: string;
  label: string;
  grants: string[];
  systemRole: boolean;
  revision: number;
}
export default function Roles() {
  const roles = useResource<Role[]>("/roles");
  const permissions =
    useResource<{ key: string; label: string }[]>("/roles/permissions");
  const [editor, setEditor] = useState<Partial<Role>>();
  const [busy, setBusy] = useState(false);
  const { message } = App.useApp();
  const labels = new Map(permissions.data?.map((o) => [o.key, o.label]));
  async function save(input: Role) {
    if (!editor) return;
    setBusy(true);
    try {
      if (editor.key)
        await write("/roles/" + editor.key, "PUT", {
          ...input,
          revision: editor.revision,
        });
      else await write("/roles", "POST", input);
      setEditor(undefined);
      roles.reload();
      message.success(t("角色已保存"));
    } catch (e) {
      message.error(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="heading">
        <h1>{t("角色权限")}</h1>
        <Button type="primary" onClick={() => setEditor({ grants: [] })}>
          {t("新增角色")}
        </Button>
      </div>
      <Failure error={roles.error || permissions.error} />
      <section className="panel">
        <Table
          rowKey="key"
          loading={roles.loading}
          dataSource={roles.data}
          scroll={{ x: 650 }}
          columns={[
            { title: t("名称"), dataIndex: "label" },
            { title: t("角色标识"), dataIndex: "key" },
            {
              title: t("权限"),
              render: (_, r: Role) =>
                r.grants.map((g) => <Tag key={g}>{labels.get(g) ?? g}</Tag>),
            },
            {
              title: t("操作"),
              render: (_, r: Role) =>
                r.systemRole ? (
                  t("系统角色")
                ) : (
                  <Space>
                    <Button onClick={() => setEditor(r)}>{t("编辑")}</Button>
                    <Popconfirm
                      title={t("删除此角色？")}
                      onConfirm={async () => {
                        try {
                          await write(
                            "/roles/" + r.key + "?revision=" + r.revision,
                            "DELETE",
                          );
                          roles.reload();
                        } catch (e) {
                          message.error(messageOf(e));
                        }
                      }}
                    >
                      <Button danger>{t("删除")}</Button>
                    </Popconfirm>
                  </Space>
                ),
            },
          ]}
        />
      </section>
      {editor && (
        <Modal
          open
          title={editor.key ? t("编辑角色") : t("新增角色")}
          footer={null}
          onCancel={() => setEditor(undefined)}
        >
          <Form layout="vertical" initialValues={editor} onFinish={save}>
            <Form.Item
              name="key"
              label={t("角色标识")}
              rules={[
                {
                  required: true,
                  pattern: /^[A-Z][A-Z0-9_]{1,31}$/,
                  message: t("使用 2–32 位大写字母、数字或下划线"),
                },
              ]}
            >
              <Input disabled={!!editor.key} />
            </Form.Item>
            <Form.Item
              name="label"
              label={t("角色名称")}
              rules={[{ required: true, max: 100 }]}
            >
              <Input />
            </Form.Item>
            <Form.Item
              name="grants"
              label={t("允许的操作")}
              extra={t("授予修改或处置权限时，请同时勾选对应的查看权限。")}
            >
              <Checkbox.Group
                options={permissions.data?.map((p) => ({
                  value: p.key,
                  label: p.label,
                }))}
              />
            </Form.Item>
            <Button type="primary" htmlType="submit" loading={busy}>
              {t("保存")}
            </Button>
          </Form>
        </Modal>
      )}
    </>
  );
}
