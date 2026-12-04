import TradingPageTitle from "../components/TradingPageTitle";
import {
  App,
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Space,
  Table,
} from "antd";
import { useState } from "react";
import { messageOf, useResource, write } from "../api/client";
import { Failure } from "../components/Results";
import { t } from "../i18n/locale";

export interface LiquidityAccount {
  id: number;
  label: string;
  beginning: number;
  netDeposit: number;
  manualCurrent: number | null;
  snapshotEquity: number | null;
  marginUtilPct: number | null;
  builtin: boolean;
  revision: number;
  pnl: number | null;
}
function amount(value: number | null) {
  return value == null
    ? "—"
    : value.toLocaleString(undefined, { maximumFractionDigits: 8 });
}
export default function Liquidity({
  editable,
  embedded = false,
}: {
  editable: boolean;
  embedded?: boolean;
}) {
  const resource = useResource<LiquidityAccount[]>("/liquidity");
  const [editor, setEditor] = useState<Partial<LiquidityAccount>>();
  const [busy, setBusy] = useState(false);
  const { message } = App.useApp();
  async function save(input: Partial<LiquidityAccount>) {
    if (!editor) return;
    setBusy(true);
    try {
      await write(
        editor.id ? "/liquidity/" + editor.id : "/liquidity",
        editor.id ? "PUT" : "POST",
        { ...input, revision: editor.revision ?? 0 },
      );
      setEditor(undefined);
      resource.reload();
      message.success(t("已保存"));
    } catch (e) {
      message.error(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="heading">
        {embedded ? (
          <h2>{t("流动性提供商")}</h2>
        ) : (
          <TradingPageTitle route="liquidity" />
        )}
        <Space>
          <Button onClick={resource.reload}>{t("刷新")}</Button>
          {editable && (
            <Button
              type="primary"
              onClick={() => setEditor({ beginning: 0, netDeposit: 0 })}
            >
              {t("新增")}
            </Button>
          )}
        </Space>
      </div>
      <Failure error={resource.error} retry={resource.reload} />
      <Table
        rowKey="id"
        loading={resource.loading}
        dataSource={resource.data}
        scroll={{ x: 810 }}
        columns={[
          { title: "LP", dataIndex: "label" },
          { title: t("期初净值"), dataIndex: "beginning", render: amount },
          {
            title: t("当前净值"),
            render: (_, r: LiquidityAccount) =>
              amount(r.snapshotEquity ?? r.manualCurrent),
          },
          { title: t("净入金"), dataIndex: "netDeposit", render: amount },
          { title: t("LP 实际盈亏"), dataIndex: "pnl", render: amount },
          {
            title: t("保证金比例（%）"),
            dataIndex: "marginUtilPct",
            render: amount,
          },
          ...(editable
            ? [
                {
                  title: t("操作"),
                  render: (_: unknown, r: LiquidityAccount) => (
                    <Space>
                      <Button onClick={() => setEditor(r)}>{t("编辑")}</Button>
                      {!r.builtin && (
                        <Popconfirm
                          title={t("删除这条配置？")}
                          onConfirm={async () => {
                            try {
                              await write(
                                "/liquidity/" +
                                  r.id +
                                  "?revision=" +
                                  r.revision,
                                "DELETE",
                              );
                              resource.reload();
                            } catch (e) {
                              message.error(messageOf(e));
                            }
                          }}
                        >
                          <Button danger>{t("删除")}</Button>
                        </Popconfirm>
                      )}
                    </Space>
                  ),
                },
              ]
            : []),
        ]}
      />
      {editor && (
        <Modal
          open
          title={t("流动性提供商")}
          footer={null}
          onCancel={() => setEditor(undefined)}
        >
          <Form layout="vertical" initialValues={editor} onFinish={save}>
            <Form.Item
              name="label"
              label="LP"
              rules={[{ required: true, max: 120 }]}
            >
              <Input />
            </Form.Item>
            {(
              [
                ["beginning", "期初净值"],
                ["netDeposit", "净入金"],
                ["manualCurrent", "手工净值"],
              ] as const
            ).map(([k, label]) => (
              <Form.Item
                key={k}
                name={k}
                label={t(label)}
                rules={[{ required: k !== "manualCurrent" }]}
              >
                <InputNumber
                  disabled={
                    k === "manualCurrent" && editor.snapshotEquity != null
                  }
                  stringMode
                  precision={8}
                  style={{ width: "100%" }}
                />
              </Form.Item>
            ))}
            <Button type="primary" htmlType="submit" loading={busy}>
              {t("保存")}
            </Button>
          </Form>
        </Modal>
      )}
    </>
  );
}
