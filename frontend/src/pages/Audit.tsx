import { t } from "../i18n/locale";
import { Button, Space, Form, Input } from "antd";
import { useState } from "react";
import { useResource } from "../api/client";
import type { Row } from "../api/types";
import { Failure, ResultTable } from "../components/Results";

export default function Audit() {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [form] = Form.useForm();
  const list = useResource<Row[]>(
    "/audit?" + new URLSearchParams({ ...filters, page: String(page) }),
  );
  return (
    <>
      <div className="heading">
        <h1>{t("操作审计")}</h1>
        <Button onClick={list.reload}>{t("刷新")}</Button>
      </div>
      <div className="panel">
        <Form
          form={form}
          layout="inline"
          className="filters"
          onFinish={(values) => {
            setPage(1);
            setFilters(
              Object.fromEntries(
                Object.entries(values)
                  .filter(([, v]) => v)
                  .map(([k, v]) => [k, String(v).trim()]),
              ),
            );
          }}
        >
          {Object.entries({
            actor: t("操作人"),
            action: t("操作包含"),
            entityId: t("对象 ID"),
            from: t("UTC 起始日"),
            to: t("UTC 截止日"),
          }).map(([key, text]) => (
            <Form.Item name={key} key={key} label={text}>
              <Input
                allowClear
                type={key === "from" || key === "to" ? "date" : "text"}
              />
            </Form.Item>
          ))}
          <Button type="primary" htmlType="submit">
            {t("查询")}
          </Button>
          <Button
            onClick={() => {
              form.resetFields();
              setFilters({});
              setPage(1);
            }}
          >
            {t("重置")}
          </Button>
        </Form>
        <Failure error={list.error} />
        <ResultTable
          loading={list.loading}
          rows={list.data || []}
          fields={["createdAt", "actor", "action", "entityId"]}
        />
        <Space className="pager">
          <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>
            {t("上一页")}
          </Button>
          <span>{page}</span>
          <Button
            disabled={list.data?.length !== 100}
            onClick={() => setPage(page + 1)}
          >
            {t("下一页")}
          </Button>
        </Space>
      </div>
    </>
  );
}
