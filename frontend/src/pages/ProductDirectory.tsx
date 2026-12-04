import { Button, Empty, Input, Select, Table } from "antd";
import { useMemo, useState } from "react";
import { useResource } from "../api/client";
import { dataMode } from "../api/mode";
import type { Source } from "../api/types";
import { Failure } from "../components/Results";
import { t } from "../i18n/locale";
import "./productDirectory.css";

interface Product {
  symbol: string;
  path: string | null;
  category: string;
  digits: number | null;
  contractSize: number | null;
  currencyProfit: string | null;
}
interface Category {
  path: string;
  title: string;
  depth: number;
  count: number;
}
function countCategories(products: Product[]) {
  const groups = new Map<string, Category>();
  for (const product of products) {
    let path = "";
    (product.category || "")
      .split("\\")
      .filter(Boolean)
      .forEach((title, depth) => {
        path = path ? path + "\\" + title : title;
        const category = groups.get(path) ?? {
          path,
          title,
          depth: depth + 1,
          count: 0,
        };
        category.count++;
        groups.set(path, category);
      });
  }
  return [
    { path: "", title: t("全部品种"), depth: 0, count: products.length },
    ...Array.from(groups.values()).sort((a, b) => a.path.localeCompare(b.path)),
  ];
}

function Catalog({
  source,
  change,
  sources,
}: {
  source: number;
  change: (id: number) => void;
  sources: Source[];
}) {
  const data = useResource<{ products: Product[]; origin: string }>(
    "/reports/products/" + source + "/directory",
  );
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const products = data.data?.products;
  const categories = useMemo(() => countCategories(products || []), [products]);
  const term = search.trim().toLocaleLowerCase();
  const filtered = (products || []).filter(
    (p) =>
      (!category ||
        p.category === category ||
        p.category?.startsWith(category + "\\")) &&
      (!term ||
        p.symbol.toLocaleLowerCase().includes(term) ||
        (p.path ?? "").toLocaleLowerCase().includes(term)),
  );
  return (
    <section className="panel product-directory">
      <div className="product-filters">
        <h2>{t("产品目录")}</h2>
        <label>
          {t("数据源")}{" "}
          <Select
            aria-label={t("数据源")}
            value={source}
            onChange={change}
            options={sources.map((s) => ({
              value: s.id,
              label: s.name + " (" + s.platform + ")",
            }))}
          />
        </label>
        <Input
          allowClear
          aria-label={t("全局搜索产品名称")}
          placeholder={t("全局搜索产品名称")}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setCategory("");
          }}
        />
        <Button onClick={data.reload}>{t("刷新")}</Button>
        <span>
          {t("合计")} {filtered.length}
        </span>
      </div>
      <Failure error={data.error} retry={data.reload} />
      {data.data?.origin === "observed" && (
        <p>{t("此来源显示已收到交易事件的品种。")}</p>
      )}
      <div className="product-directory-body">
        <nav aria-label={t("品种分类")}>
          {categories.map((node) => (
            <button
              key={node.path}
              type="button"
              aria-pressed={node.path === category}
              style={{ paddingInlineStart: 12 + node.depth * 14 }}
              onClick={() => {
                setCategory(node.path);
                setSearch("");
              }}
            >
              {node.title}
              <span>{node.count}</span>
            </button>
          ))}
        </nav>
        <Table<Product>
          rowKey="symbol"
          size="small"
          loading={data.loading}
          dataSource={filtered}
          pagination={
            filtered.length > 50
              ? { pageSize: 50, showSizeChanger: false }
              : false
          }
          scroll={{ x: 600 }}
          columns={[
            { title: t("品种"), dataIndex: "symbol" },
            { title: t("路径"), dataIndex: "path", render: (v) => v ?? "—" },
            {
              title: t("小数位数"),
              dataIndex: "digits",
              render: (v) => v ?? "—",
            },
            {
              title: t("合约规模"),
              dataIndex: "contractSize",
              render: (v: number | null) =>
                v == null
                  ? "—"
                  : v.toLocaleString(undefined, { maximumFractionDigits: 8 }),
            },
            {
              title: t("盈利币种"),
              dataIndex: "currencyProfit",
              render: (v) => v ?? "—",
            },
          ]}
        />
      </div>
    </section>
  );
}
export default function ProductDirectory() {
  const sources = useResource<Source[]>("/sources/options");
  const [chosen, setChosen] = useState<number>();
  const rows = sources.data ?? [];
  const current =
    rows.find((s) => s.id === chosen) ??
    (dataMode() === "live" ? rows.find((s) => s.sourceAsOf) : undefined) ??
    rows[0];
  return (
    <>
      <div className="heading">
        <h1>{t("产品目录")}</h1>
      </div>
      <Failure error={sources.error} retry={sources.reload} />
      {current ? (
        <Catalog
          key={current.id}
          source={current.id}
          change={setChosen}
          sources={rows}
        />
      ) : (
        !sources.loading && <Empty />
      )}
    </>
  );
}
