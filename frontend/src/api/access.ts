import type { Session } from "../pages/Login";
const permissions: Record<string, string> = {
  dashboard: "DASHBOARD_READ",
  rules: "RULE_READ",
  alerts: "ALERT_READ",
  audit: "AUDIT_READ",
  engine: "SOURCE_READ",
  sources: "SOURCE_READ",
  "group-profiles": "SETTING_READ",
  category: "SETTING_READ",
};
export function canOpen(session: Session, route: string) {
  if (["users", "roles", "company", "email", "settings"].includes(route))
    return session.editable;
  if (route === "profile" || route === "support") return true;
  return session.permissions.includes(permissions[route] ?? "REPORT_READ");
}
