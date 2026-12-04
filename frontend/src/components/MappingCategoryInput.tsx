import { AutoComplete, Input } from "antd";
import { useEffect, useState } from "react";
import { get, messageOf } from "../api/client";
import { countCategories } from "../api/productCategories";
import type { Source } from "../api/types";
import { t } from "../i18n/locale";

interface Props {
  existing: string[];
  id?: string;
  value?: string;
  onChange?: (category: string) => void;
}

export default function MappingCategoryInput({ existing, ...field }: Props) {
  const [paths, setPaths] = useState<string[]>([]);
  const [warning, setWarning] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      const sources = await get<Source[]>("/sources/options", signal);
      const results = await Promise.allSettled(
        sources.map((s) =>
          get<{ products: { category: string | null }[] }>(
            "/reports/products/" + s.id + "/directory",
            signal,
          ),
        ),
      );
      if (signal.aborted) return;
      const products = results.flatMap((result) =>
        result.status === "fulfilled" ? result.value.products : [],
      );
      setPaths(
        countCategories(products)
          .map((c) => c.path)
          .filter((p) => p && p.length <= 64),
      );
      const unavailable = sources.filter(
        (_, i) => results[i].status === "rejected",
      );
      if (unavailable.length)
        setWarning(
          t("产品目录暂不可用") +
            " · " +
            unavailable.map((s) => s.name).join(", "),
        );
    }
    load().catch((error) => {
      if (!signal.aborted) setWarning(messageOf(error));
    });
    return () => controller.abort();
  }, []);
  const categories = new Map<string, string>();
  // Directory spelling takes precedence over the uppercase stored by the rule engine.
  for (const category of [...existing, ...paths])
    categories.set(category.toUpperCase(), category);
  const options = [...categories.values()]
    .sort((a, b) => a.localeCompare(b))
    .map((value) => ({ value }));
  return (
    <>
      <AutoComplete
        {...field}
        options={options}
        style={{ width: "100%" }}
        placeholder={t("选择产品目录分类，或输入自定义分类")}
        filterOption={(query, option) =>
          Boolean(
            option?.value.toUpperCase().includes(query.trim().toUpperCase()),
          )
        }
      >
        <Input maxLength={64} />
      </AutoComplete>
      {warning && <small role="status">{warning}</small>}
    </>
  );
}
