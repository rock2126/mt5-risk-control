import { t } from "../i18n/locale";

const areas = [
  { key: "hub", label: t("交易中心") },
  { key: "rg", label: t("风控中心") },
  { key: "admin", label: t("平台管理") },
] as const;
type Area = (typeof areas)[number]["key"];
const administration = new Set([
  "sources",
  "engine",
  "profile",
  "support",
  "audit",
  "users",
  "roles",
  "company",
  "email",
  "settings",
]);
export function areaFor(route: string): Area {
  if (
    route.startsWith("hub-") ||
    route.startsWith("mt5-") ||
    route === "liquidity"
  )
    return "hub";
  return administration.has(route) ? "admin" : "rg";
}

export function WorkspaceNavigation({
  route,
  routes,
}: {
  route: string;
  routes: string[];
}) {
  return (
    <nav className="workspace-tabs" aria-label={t("工作区")}>
      {areas.map((area) => {
        const first = routes.find((key) => areaFor(key) === area.key);
        if (!first) return null;
        return (
          <a
            key={area.key}
            href={"#/" + first}
            aria-current={
              route !== "support" && areaFor(route) === area.key
                ? "page"
                : undefined
            }
          >
            {area.label}
          </a>
        );
      })}
      <a
        href="#/support"
        aria-current={route === "support" ? "page" : undefined}
      >
        {t("使用帮助")}
      </a>
    </nav>
  );
}
