import { t } from "../i18n/locale";

interface ProductCategory {
  path: string;
  title: string;
  depth: number;
  count: number;
}

export function countCategories(
  products: { category: string | null }[],
): ProductCategory[] {
  const groups = new Map<string, ProductCategory>();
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
