import CompanyAccess from "./admin/CompanyAccess";
import { t } from "../i18n/locale";
import {
  App,
  Button,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Switch,
  Table,
  Tag,
} from "antd";
import { useState } from "react";
import { write, useResource, messageOf } from "../api/client";
import { Failure } from "../components/Results";

type Role = string;
interface Account {
  id: number;
  username: string;
  role: Role;
  enabled: boolean;
  revision: number;
}
const passwordRules = [
  { required: true, message: t("请输入密码") },
  { min: 12, message: t("密码至少 12 个字符") },
];

export function ChangePassword({
  close,
  done,
}: {
  close: () => void;
  done: () => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Modal open onCancel={close} title={t("修改密码")} footer={null}>
      <Failure error={error} />
      <Form
        layout="vertical"
        onFinish={async (data) => {
          setBusy(true);
          try {
            await write("/session/password", "PUT", {
              currentPassword: data.currentPassword,
              newPassword: data.newPassword,
            });
            done();
          } catch (e) {
            setError(messageOf(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <Form.Item
          label={t("当前密码")}
          name="currentPassword"
          rules={[{ required: true }]}
        >
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        <Form.Item label={t("新密码")} name="newPassword" rules={passwordRules}>
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          name="confirm"
          label={t("再次输入新密码")}
          dependencies={["newPassword"]}
          rules={[
            { required: true },
            ({ getFieldValue }) => ({
              validator(_, value) {
                return value === getFieldValue("newPassword")
                  ? Promise.resolve()
                  : Promise.reject(new Error(t("两次密码不一致")));
              },
            }),
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Button htmlType="submit" type="primary" loading={busy}>
          {t("保存并重新登录")}
        </Button>
      </Form>
    </Modal>
  );
}
type Editor =
  { kind: "create" } | { kind: "access" | "reset"; account: Account };
export default function Users({ username }: { username: string }) {
  const list = useResource<Account[]>("/users");
  const roleList = useResource<{ key: string; label: string }[]>("/roles");
  const roles = (roleList.data ?? []).map((r) => ({
    value: r.key,
    label: r.label,
  }));
  const { message } = App.useApp();
  const [search, setSearch] = useState("");
  const [scopeId, setScopeId] = useState<number>();
  const [editor, setEditor] = useState<Editor>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function edit(e: Editor) {
    setError("");
    setEditor(e);
  }
  async function save(values: {
    username?: string;
    role?: Role;
    enabled?: boolean;
    password?: string;
  }) {
    if (!editor) return;
    setBusy(true);
    try {
      if (editor.kind === "create") await write("/users", "POST", values);
      else
        await write(
          "/users/" +
            editor.account.id +
            "/" +
            (editor.kind === "access" ? "access" : "password"),
          "PUT",
          { ...values, revision: editor.account.revision },
        );
      setEditor(undefined);
      list.reload();
      message.success(t("已保存"));
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="heading">
        <h1>{t("用户管理")}</h1>
        <Button type="primary" onClick={() => edit({ kind: "create" })}>
          {t("新增用户")}
        </Button>
      </div>
      <div className="panel">
        <Failure error={list.error || roleList.error} />
        <div className="table-toolbar">
          <Input.Search
            allowClear
            style={{ maxWidth: 300 }}
            placeholder={t("用户名")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Button
            onClick={() => {
              list.reload();
              roleList.reload();
            }}
          >
            {t("刷新")}
          </Button>
        </div>
        <Table<Account>
          rowKey="id"
          loading={list.loading}
          dataSource={list.data?.filter((user) =>
            user.username.toLowerCase().includes(search.trim().toLowerCase()),
          )}
          scroll={{ x: 520 }}
          columns={[
            { title: t("用户名"), dataIndex: "username" },
            {
              title: t("角色"),
              dataIndex: "role",
              render: (r: Role) => roles.find((v) => v.value === r)?.label ?? r,
            },
            {
              title: t("状态"),
              dataIndex: "enabled",
              render: (enabled: boolean) => (
                <Tag color={enabled ? "green" : undefined}>
                  {enabled ? t("启用") : t("停用")}
                </Tag>
              ),
            },
            {
              title: t("操作"),
              render: (_, a) =>
                a.username === username ? (
                  t("当前用户")
                ) : (
                  <Space>
                    {a.role === "COMPANY_READER" && (
                      <Button onClick={() => setScopeId(a.id)}>
                        {t("公司数据权限")}
                      </Button>
                    )}
                    <Button
                      onClick={() => edit({ kind: "access", account: a })}
                    >
                      {t("编辑权限")}
                    </Button>
                    <Button onClick={() => edit({ kind: "reset", account: a })}>
                      {t("重置密码")}
                    </Button>
                  </Space>
                ),
            },
          ]}
        />
      </div>
      {scopeId !== undefined && (
        <CompanyAccess
          id={scopeId}
          close={() => setScopeId(undefined)}
          saved={() => {
            setScopeId(undefined);
            list.reload();
          }}
        />
      )}
      {editor && (
        <Modal
          open
          onCancel={() => setEditor(undefined)}
          footer={null}
          title={
            editor.kind === "create" ? t("新增用户") : editor.account.username
          }
        >
          <Failure error={error} />
          <Form
            layout="vertical"
            initialValues={
              editor.kind === "access"
                ? { role: editor.account.role, enabled: editor.account.enabled }
                : { role: "VIEWER" }
            }
            onFinish={save}
          >
            {editor.kind === "create" && (
              <Form.Item
                name="username"
                label={t("用户名")}
                rules={[{ required: true, max: 120 }]}
              >
                <Input autoComplete="off" />
              </Form.Item>
            )}
            {editor.kind !== "reset" && (
              <Form.Item
                name="role"
                label={t("角色")}
                rules={[{ required: true }]}
              >
                <Select options={roles} />
              </Form.Item>
            )}
            {editor.kind === "access" ? (
              <Form.Item
                name="enabled"
                label={t("启用账号")}
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
            ) : (
              <Form.Item
                name="password"
                label={t("新密码")}
                rules={passwordRules}
              >
                <Input.Password autoComplete="new-password" />
              </Form.Item>
            )}
            <Button type="primary" htmlType="submit" loading={busy}>
              {t("保存")}
            </Button>
          </Form>
        </Modal>
      )}
    </>
  );
}
