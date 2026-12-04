import { useState } from "react";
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
  Switch,
  Table,
} from "antd";
import { useResource, write, messageOf } from "../../api/client";
import { Failure } from "../../components/Results";
import { t } from "../../i18n/locale";
import type { Company } from "./Companies";

interface Service {
  id?: number;
  name: string;
  host: string;
  port: number;
  useTls: boolean;
  user: string;
  hasPassword?: boolean;
  verifiedSenders: string[];
  assignedCompanyIds: number[];
  revision: number;
}
const blank: Service = {
  name: "",
  host: "",
  port: 587,
  useTls: true,
  user: "",
  verifiedSenders: [],
  assignedCompanyIds: [],
  revision: 0,
};
const path = "/admin/mail-services";
export default function MailServices() {
  const services = useResource<Service[]>(path),
    companies = useResource<Company[]>("/admin/companies");
  const [editing, setEditing] = useState<Service>();
  const [busy, setBusy] = useState(false);
  const { message } = App.useApp();
  async function action(work: () => Promise<unknown>, success: string) {
    setBusy(true);
    try {
      await work();
      services.reload();
      message.success(t(success));
    } catch (e) {
      message.error(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="console-heading">
        <h1>{t("邮件服务")}</h1>
      </div>
      <section className="panel">
        <div className="table-toolbar">
          <h2>SMTP</h2>
          <Button type="primary" onClick={() => setEditing(blank)}>
            {t("新增邮件服务")}
          </Button>
        </div>
        <Failure
          error={services.error ?? companies.error}
          retry={() => {
            services.reload();
            companies.reload();
          }}
        />
        <Table
          rowKey="id"
          size="small"
          scroll={{ x: 900 }}
          loading={services.loading}
          dataSource={services.data}
          columns={[
            { title: t("名称"), dataIndex: "name" },
            { title: t("主机"), dataIndex: "host" },
            { title: t("端口"), dataIndex: "port" },
            { title: "TLS", render: (_, s) => t(s.useTls ? "启用" : "停用") },
            { title: t("用户名"), dataIndex: "user" },
            {
              title: t("允许的发件人"),
              render: (_, s) => s.verifiedSenders.join(", ") || "—",
            },
            {
              title: t("分配公司"),
              render: (_, s) =>
                s.assignedCompanyIds.length
                  ? s.assignedCompanyIds
                      .map(
                        (id) =>
                          companies.data?.find((c) => c.id === id)?.name ?? id,
                      )
                      .join(", ")
                  : t("全部公司"),
            },
            {
              title: t("操作"),
              render: (_, s) => (
                <Space size="small">
                  <Button size="small" onClick={() => setEditing(s)}>
                    {t("编辑")}
                  </Button>
                  <Button
                    size="small"
                    disabled={busy}
                    onClick={() =>
                      action(
                        () => write(path + "/" + s.id + "/test", "POST"),
                        "SMTP 连接成功",
                      )
                    }
                  >
                    {t("测试连接")}
                  </Button>
                  <Popconfirm
                    title={t("删除邮件服务？")}
                    onConfirm={() =>
                      action(
                        () =>
                          write(
                            path + "/" + s.id + "?revision=" + s.revision,
                            "DELETE",
                          ),
                        "已删除",
                      )
                    }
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
      </section>
      {editing && (
        <Modal
          open
          title={t(editing.id ? "编辑邮件服务" : "新增邮件服务")}
          onCancel={() => setEditing(undefined)}
          footer={null}
        >
          <Form
            layout="vertical"
            initialValues={editing}
            onFinish={(v) =>
              action(async () => {
                await write(
                  editing.id ? path + "/" + editing.id : path,
                  editing.id ? "PUT" : "POST",
                  { ...editing, ...v },
                );
                setEditing(undefined);
              }, "已保存")
            }
          >
            <Form.Item
              name="name"
              label={t("名称")}
              rules={[{ required: true }]}
            >
              <Input maxLength={150} />
            </Form.Item>
            <div className="form-grid">
              <Form.Item
                name="host"
                label={t("主机")}
                rules={[{ required: true }]}
              >
                <Input maxLength={253} />
              </Form.Item>
              <Form.Item
                name="port"
                label={t("端口")}
                rules={[{ required: true }]}
              >
                <InputNumber min={1} max={65535} precision={0} />
              </Form.Item>
            </div>
            <Form.Item
              name="useTls"
              label="TLS / STARTTLS"
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>
            <Form.Item name="user" label={t("用户名")}>
              <Input autoComplete="off" />
            </Form.Item>
            <Form.Item name="password" label={t("密码")}>
              <Input.Password
                autoComplete="new-password"
                placeholder={
                  editing.hasPassword ? t("留空保留现有密码") : undefined
                }
              />
            </Form.Item>
            {editing.hasPassword && (
              <Form.Item
                name="clearPassword"
                label={t("清除已有密码")}
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
            )}
            <Form.Item name="verifiedSenders" label={t("允许的发件人")}>
              <Select mode="tags" tokenSeparators={[",", ";", " "]} />
            </Form.Item>
            <Form.Item name="assignedCompanyIds" label={t("分配公司")}>
              <Select
                mode="multiple"
                placeholder={t("全部公司")}
                options={companies.data?.map((c) => ({
                  label: c.name,
                  value: c.id,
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
