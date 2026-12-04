import { t } from "../../i18n/locale";
export function Kpis({ items }: { items: [string, string | number][] }) {
  return (
    <div className="dealer-kpis">
      {items.map(([name, value]) => (
        <div key={name}>
          <small>{t(name)}</small>
          <b>{value}</b>
        </div>
      ))}
    </div>
  );
}
export function money(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}
