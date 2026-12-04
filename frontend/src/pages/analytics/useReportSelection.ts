import { t } from "../../i18n/locale";
import { useState } from "react";
import { useResource } from "../../api/client";
import type { Row, Page } from "../../api/types";

interface Selection {
  id: number;
  query: Record<string, string>;
  subject: string;
}
export function useReportSelection(
  dataset: string,
  section: string,
  baseSection = "rows",
) {
  const prefix = "/reports/" + dataset;
  const [id, setId] = useState<number>();
  const choices = useResource<Selection[]>(
    prefix + "/details?section=" + section,
  );
  const baseline = useResource<Page<Row>>(
    id ? null : prefix + "/" + baseSection + "?size=2000",
  );
  const capture = useResource<Row | Row[]>(
    id ? prefix + "/details/" + id : null,
  );
  const value = capture.data;
  const rows = id
    ? Array.isArray(value)
      ? value
      : ((value?.rows as Row[] | undefined) ?? [])
    : (baseline.data?.rows ?? []);
  const choice = choices.data?.find((q) => q.id === id);
  return {
    id,
    setId,
    choices: choices.data ?? [],
    choice,
    rows,
    value,
    loading: id ? capture.loading : baseline.loading,
    error: capture.error ?? baseline.error ?? choices.error,
    reload: () => {
      baseline.reload();
      capture.reload();
      choices.reload();
    },
  };
}

export const selectionLabel = (query: Record<string, string>) =>
  Object.entries(query)
    .map(([key, value]) =>
      key === "book" && value.toLowerCase() === "hybrid" ? "Hybrid" : value,
    )
    .filter(Boolean)
    .join(" · ") || t("全部");
