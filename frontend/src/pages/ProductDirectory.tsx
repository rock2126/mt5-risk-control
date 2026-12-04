import { t } from "../i18n/locale";
import { Tree } from "antd";
import { useState } from "react";
import { useResource } from "../api/client";
import type { Section } from "../api/types";
import ReportSection from "../components/ReportSection";
import { Failure } from "../components/Results";

interface Category {
  path: string;
  symbols: number;
}
interface Branch {
  key: string;
  title: string;
  count: number;
  children: Branch[];
}
function productTree(categories: Category[]) {
  const root: Branch = {
    key: "",
    title: t("全部品种"),
    count: 0,
    children: [],
  };
  for (const { path, symbols } of categories) {
    root.count += symbols;
    let parent = root;
    for (const part of path.split("\\")) {
      const key = parent.key ? parent.key + "\\" + part : part;
      let next = parent.children.find((child) => child.key === key);
      if (!next) {
        next = { key, title: part, count: 0, children: [] };
        parent.children.push(next);
      }
      next.count += symbols;
      parent = next;
    }
  }
  return [root];
}
export default function ProductDirectory({ section }: { section: Section }) {
  const categories = useResource<Category[]>(
    "/reports/products/" + section.name + "/categories",
  );
  const [selected, setSelected] = useState("");
  return (
    <>
      <Failure error={categories.error} retry={categories.reload} />
      <div className="product-browser">
        <div>
          {categories.data && (
            <Tree
              defaultExpandAll
              selectedKeys={[selected]}
              treeData={productTree(categories.data)}
              titleRender={(node) => node.title + " (" + node.count + ")"}
              onSelect={(keys) => setSelected(String(keys[0] ?? ""))}
            />
          )}
        </div>
        <div>
          <ReportSection key={selected} section={section} category={selected} />
        </div>
      </div>
    </>
  );
}
