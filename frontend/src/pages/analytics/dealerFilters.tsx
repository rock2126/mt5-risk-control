import { t } from "../../i18n/locale";
export type ProfileAccess = { readProfiles: boolean; writeProfiles: boolean };
export function groupBook(group: string) {
  const suffix = group.split("\\").at(-1);
  if (suffix === "A") return "a";
  if (suffix === "VIP" || suffix === "H") return "hybrid";
  return "b";
}
export function BookFilter({
  value,
  change,
}: {
  value: string;
  change: (v: string) => void;
}) {
  return (
    <label>
      A/B Book
      <select value={value} onChange={(e) => change(e.target.value)}>
        <option value="">{t("全部")}</option>
        <option value="a">A Book - 100%</option>
        <option value="b">B Book - 0%</option>
        <option value="hybrid">Hybrid</option>
      </select>
    </label>
  );
}
