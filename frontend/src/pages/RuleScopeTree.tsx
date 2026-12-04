import { Tree } from "antd";
import { useMemo } from "react";

interface Branch {
  key: string;
  title: string;
  children?: Branch[];
  values: string[];
}

function branches(choices: string[], categories: Record<string, string>) {
  const roots: Branch[] = [];
  for (const value of choices) {
    const parts = (categories[value] ?? "").split("\\").filter(Boolean);
    let children = roots;
    let path = "";
    for (const part of parts) {
      path += "\\" + part;
      const key = "category:" + path;
      let branch = children.find((item) => item.key === key);
      if (!branch) {
        branch = { key, title: part, children: [], values: [] };
        children.push(branch);
      }
      branch.values.push(value);
      children = branch.children!;
    }
    children.push({ key: "value:" + value, title: value, values: [value] });
  }
  return roots;
}

export default function RuleScopeTree({
  choices,
  categories,
  selected,
  toggle,
}: {
  choices: string[];
  categories: Record<string, string>;
  selected: string[];
  toggle: (items: string[], checked: boolean) => void;
}) {
  const tree = useMemo(
    () => branches(choices, categories),
    [choices, categories],
  );
  return (
    <Tree<Branch>
      checkable
      selectable={false}
      height={180}
      treeData={tree}
      checkedKeys={selected.map((s) => "value:" + s.replace(/^!/, ""))}
      onCheck={(_, info) => toggle(info.node.values, info.checked)}
    />
  );
}
