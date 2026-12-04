import {
  App,
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
} from "antd";
import { useState } from "react";
import { messageOf, useResource, write } from "../api/client";
import { Failure } from "../components/Results";
import { t } from "../i18n/locale";

interface Mapping {
  id: number;
  revision: number;
  pattern: string;
  category: string | null;
  priority: number;
  updatedAt: string | null;
}
type Draft = { pattern: string; category: string; priority: number };
interface Match {
  symbol: string;
  mappingId: number | null;
  pattern: string | null;
  category: string | null;
  priority: number | null;
}
const base = "/settings/category";
export default function SymbolCategories({ editable }: { editable: boolean }) {
  const { message, modal } = App.useApp();
  const list = useResource<Mapping[]>(base);
  const [draft, setDraft] = useState<Mapping | "new">();
  const categories = useResource<string[]>(draft ? base + "/options" : null);
  const [saving, setSaving] = useState(false);
  const [input, setInput] = useState("");
  const [tested, setTested] = useState("");
  const result = useResource<Match>(
    tested ? base + "/resolve?symbol=" + encodeURIComponent(tested) : null
  );
  const match = result.data;
  const editing = draft && draft !== "new" ? draft : undefined;

  function refresh() {
    list.reload();
    result.reload();
  }
  async function save(values: Draft) {
    setSaving(true);
    try {
      await write(
        editing
          ? base + "/" + editing.id + "?revision=" + editing.revision
          : base,
        editing ? "PUT" : "POST",
        values
      );
      setDraft(undefined);
      refresh();
    } catch (error) {
      message.error(messageOf(error));
    } finally {
      setSaving(false);
    }
  }
  function remove(row: Mapping) {
    modal.confirm({
      title: t("删除映射"),
      content: (
        <>
          {row.pattern} → {row.category ?? t("待选择目录分类")}
          <p>{t("删除后，引擎会重新匹配其余映射；无匹配时按品种路径归类。")}</p>
        </>
      ),
      okText: t("删除"),
      cancelText: t("取消"),
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await write(
            base + "/" + row.id + "?revision=" + row.revision,
            "DELETE"
          );
          refresh();
        } catch (error) {
          message.error(messageOf(error));
          throw error;
        }
      },
    });
  }
  return (
    <div className="symbol-categories">
      <div className="console-heading">
        <div className="page-introduction">
          <h1>{t("品种分类")}</h1>
          <p>
            {t(
              "将品种映射到产品目录中的分类，供「流动性冲击」规则按分类汇总订单。"
            )}
          </p>
        </div>
      </div>
      <section className="panel">
        <h2>{t("测试品种")}</h2>
        <p>{t("查看哪条映射会匹配此品种名称")}</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const name = input.trim();
            if (name === tested) result.reload();
            else setTested(name);
          }}
        >
          <Space.Compact style={{ maxWidth: "100%" }}>
            <Input
              aria-label={t("测试品种")}
              placeholder={t("例如 XAUUSD.b")}
              value={input}
              maxLength={128}
              onChange={(e) => {
                setInput(e.target.value);
                if (e.target.value.trim() !== tested) setTested("");
              }}
              allowClear
            />
            <Button htmlType="submit" disabled={!input.trim()}>
              {t("测试")}
            </Button>
          </Space.Compact>
        </form>
        <Failure error={result.error} retry={result.reload} />
        {match && match.symbol === tested && (
          <p role="status">
            {match.symbol}{" "}
            {match.mappingId !== null ? (
              <>
                <b>→ {match.category}</b> · {t("匹配模式")} {match.pattern}（
                {t("优先级")} {match.priority}，ID {match.mappingId}）
              </>
            ) : match.category ? (
              <>
                <b>→ {match.category}</b> · {t("来自产品目录")}
              </>
            ) : (
              t("未命中映射，产品目录中也没有可确定的分类。")
            )}
          </p>
        )}
      </section>
      <div className="table-toolbar">
        <span>
          {t("合计")} {list.data?.length ?? "—"}
        </span>
        <Space>
          <Button onClick={refresh}>{t("刷新")}</Button>
          {editable && (
            <Button type="primary" onClick={() => setDraft("new")}>
              {t("新增映射")}
            </Button>
          )}
        </Space>
      </div>
      <Failure error={list.error} retry={list.reload} />
      <Table<Mapping>
        rowKey="id"
        size="small"
        loading={list.loading}
        dataSource={list.data}
        pagination={false}
        scroll={{ x: 680 }}
        columns={[
          { title: "ID", dataIndex: "id" },
          { title: t("优先级"), dataIndex: "priority" },
          { title: t("匹配模式"), dataIndex: "pattern" },
          {
            title: t("分类"),
            dataIndex: "category",
            render: (category: string | null) =>
              category ?? t("待选择目录分类"),
          },
          {
            title: t("更新时间"),
            dataIndex: "updatedAt",
            render: (date?: string) =>
              date?.replace("T", " ").slice(0, 19) || "—",
          },
          ...(editable
            ? [
                {
                  title: t("操作"),
                  render: (_: unknown, row: Mapping) => (
                    <Space>
                      <Button size="small" onClick={() => setDraft(row)}>
                        {t("编辑")}
                      </Button>
                      <Button size="small" danger onClick={() => remove(row)}>
                        {t("删除")}
                      </Button>
                    </Space>
                  ),
                },
              ]
            : []),
        ]}
      />
      {draft && (
        <Modal
          open
          title={editing ? t("编辑映射") : t("新增映射")}
          onCancel={() => setDraft(undefined)}
          footer={null}
        >
          <Failure error={categories.error} retry={categories.reload} />
          <Form<Draft>
            layout="vertical"
            initialValues={editing ?? { priority: 100 }}
            onFinish={save}
          >
            <Form.Item
              name="pattern"
              label={t("品种匹配模式")}
              extra={t(
                "按品种名称匹配，忽略大小写。例如 XAU* 匹配前缀，*.b 匹配后缀。"
              )}
              rules={[{ required: true, whitespace: true, max: 64 }]}
            >
              <Input maxLength={64} placeholder="XAUUSD*" />
            </Form.Item>
            <Form.Item
              name="category"
              label={t("分类")}
              extra={
                categories.data?.length === 0
                  ? t("当前产品目录暂无可选分类。")
                  : undefined
              }
              rules={[
                {
                  required: true,
                  type: "enum",
                  enum: categories.data ?? [],
                  message: t("请选择产品目录中的分类"),
                },
              ]}
            >
              <Select
                showSearch
                popupMatchSelectWidth={false}
                classNames={{ popup: { root: "full-label-popup" } }}
                loading={categories.loading}
                disabled={!categories.data?.length}
                placeholder={t("请选择产品目录中的分类")}
                options={categories.data?.map((value) => ({
                  value,
                  label: value,
                }))}
                optionFilterProp="label"
              />
            </Form.Item>
            <Form.Item
              name="priority"
              label={t("优先级")}
              extra={t("数字越小越先匹配。优先级相同时，ID 较小的映射生效。")}
              rules={[{ required: true, type: "integer", min: 0, max: 100000 }]}
            >
              <InputNumber min={0} max={100000} precision={0} />
            </Form.Item>
            <Space>
              <Button onClick={() => setDraft(undefined)}>{t("取消")}</Button>
              <Button
                type="primary"
                htmlType="submit"
                loading={saving}
                disabled={!categories.data?.length}
              >
                {t("保存")}
              </Button>
            </Space>
          </Form>
        </Modal>
      )}
    </div>
  );
}
