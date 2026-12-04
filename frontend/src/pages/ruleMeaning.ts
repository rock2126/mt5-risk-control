import type { Rule, RuleField, RuleSchema, ScopeDimension } from "../api/types";
import { language, t } from "../i18n/locale";

type RuleValues = Pick<Rule, "params" | "scopeSymbols">;

export function fieldValue(field: RuleField, value: unknown): string {
  if (Array.isArray(value))
    return value.length
      ? value.map((item) => fieldValue(field, item)).join(", ")
      : t("未设置");
  if (value == null || value === "") return t("未设置");
  if (typeof value === "boolean") return value ? t("是") : t("否");
  const option = field.options?.find((o) => o.value === value);
  return option
    ? language === "en"
      ? option.labelEn
      : option.labelZh
    : String(value);
}

export function ruleMeaning(schema: RuleSchema, rule?: RuleValues) {
  const en = language === "en";
  const standard = en ? schema.meaningTemplateEn : schema.meaningTemplateZh;
  const range = en
    ? schema.meaningTemplateRangeEn
    : schema.meaningTemplateRangeZh;
  const template = Number(rule?.params.lotMax) > 0 && range ? range : standard;
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    if (key === "symbols")
      return rule
        ? rule.scopeSymbols?.join(", ") || t("全部品种")
        : t("适用品种");
    const field = schema.fields.find((f) => f.key === key);
    if (!field) return t("未设置");
    return rule
      ? fieldValue(field, rule.params[key])
      : en
        ? field.labelEn
        : field.labelZh;
  });
}

export const scopeFields = {
  groups: { name: "scopeGroups", label: t("账户组") },
  symbols: { name: "scopeSymbols", label: t("品种") },
  logins: { name: "scopeLogins", label: t("账号") },
  currencies: { name: "scopeCurrencies", label: t("货币") },
} as const;

export function visibleScopes(schema: RuleSchema, rule: Rule) {
  // Older configurations may still contain a filter outside today's schema.
  return (Object.keys(scopeFields) as ScopeDimension[]).filter(
    (dimension) =>
      schema.scopeDimensions.includes(dimension) ||
      rule[scopeFields[dimension].name]?.length,
  );
}

export function fieldUnit(field: RuleField) {
  return field.unit === "lots" ? t("手") : field.unit || "";
}
