import { useState } from "react";
import { App, Button, Form, InputNumber, Modal, Table, Tag } from "antd";
import { messageOf, useResource, write } from "../../api/client";
import { Failure, ResultTable } from "../../components/Results";
import type { Row } from "../../api/types";
import { t } from "../../i18n/locale";
interface Limit {
  core: string;
  netUsd: number;
  netLots: number;
  absUsd: number;
  limitUsd: number;
  limitSource: string;
  utilisationPct: number;
  status: string;
  revision: number;
  variants: Row[];
}
export default function ExposureLimits({ editable }: { editable: boolean }) {
  const data = useResource<Limit[]>("/exposure-limits");
  const [editing, setEditing] = useState<Limit>();
  const [busy, setBusy] = useState(false);
  const { message } = App.useApp();
  async function save({ amount }: { amount?: number }) {
    if (!editing) return;
    setBusy(true);
    try {
      await write(
        "/exposure-limits/" + encodeURIComponent(editing.core),
        "PUT",
        { revision: editing.revision, limitUsd: amount ?? null },
      );
      setEditing(undefined);
      data.reload();
      message.success(t("已保存"));
    } catch (e) {
      message.error(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Failure error={data.error} retry={data.reload} />
      <Table<Limit>
        rowKey="core"
        size="small"
        scroll={{ x: 800 }}
        loading={data.loading}
        dataSource={data.data}
        expandable={{
          expandedRowRender: (r) => (
            <ResultTable
              fields={["symbol", "netUsd", "netLots", "logins", "servers"]}
              rows={r.variants}
              loading={false}
            />
          ),
        }}
        columns={[
          { title: t("核心品种"), dataIndex: "core" },
          {
            title: t("净敞口（USD）"),
            dataIndex: "netUsd",
            render: (n) => n.toLocaleString(),
          },
          { title: t("净手数"), dataIndex: "netLots" },
          {
            title: t("限额（USD）"),
            dataIndex: "limitUsd",
            render: (n) => n.toLocaleString(),
          },
          {
            title: t("使用率"),
            dataIndex: "utilisationPct",
            sorter: (a, b) => a.utilisationPct - b.utilisationPct,
            render: (n) => n + "%",
          },
          {
            title: t("状态"),
            dataIndex: "status",
            render: (s) => (
              <Tag
                color={s === "breach" ? "red" : s === "warn" ? "gold" : "green"}
              >
                {t(s === "breach" ? "已超限" : s === "warn" ? "预警" : "正常")}
              </Tag>
            ),
          },
          ...(editable
            ? [
                {
                  title: t("操作"),
                  render: (_: unknown, r: Limit) => (
                    <Button size="small" onClick={() => setEditing(r)}>
                      {t("编辑限额")}
                    </Button>
                  ),
                },
              ]
            : []),
        ]}
      />
      {editing && (
        <Modal
          open
          title={editing.core + " · " + t("编辑限额")}
          onCancel={() => setEditing(undefined)}
          footer={null}
        >
          <Form
            layout="vertical"
            onFinish={save}
            initialValues={{
              amount: editing.limitSource === "sym" ? editing.limitUsd : null,
            }}
          >
            <Form.Item
              name="amount"
              label={t("限额（USD）")}
              extra={t("留空恢复默认限额")}
            >
              <InputNumber
                min={0.000001}
                precision={6}
                style={{ width: "100%" }}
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
