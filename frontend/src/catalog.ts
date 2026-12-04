import { t } from "./i18n/locale";
export const groups = [
  {
    title: t("风险监控"),
    items: [
      ["dashboard", t("监控中心")],
      ["hub-risk", t("风险总览")],
      ["hub-currency", t("货币敞口")],
      ["hub-symrisk", t("品种风险")],
      ["hub-nop", t("净敞口监控")],
      ["liquidity", t("流动性提供商")],
    ],
  },
  {
    title: t("分析"),
    items: [
      ["hub-daily", t("日度趋势")],
      ["hub-country", t("国家分析")],
      ["hub-clients", t("客户排行")],
      ["hub-account", t("客户查询")],
    ],
  },
  {
    title: t("交易报表"),
    items: [
      ["hub-open", t("持仓报告")],
      ["hub-report", t("平仓报告")],
      ["hub-eodpos", t("日切持仓")],
      ["hub-sympnl", t("品种盈亏")],
      ["hub-recent", t("近期盈亏")],
      ["hub-balance", t("余额变化")],
      ["mt5-orders", t("当前挂单")],
      ["mt5-deals", t("成交明细")],
      ["hub-abadmin", t("A/B 路由记录")],
    ],
  },
  {
    title: t("风控中心"),
    items: [
      ["rules", t("风控规则")],
      ["alerts", t("告警处理")],
      ["accounts", t("交易账户")],
      ["products", t("产品目录")],
      ["category", t("品种分类")],
    ],
  },
  {
    title: t("管理"),
    items: [
      ["sources", t("实时数据源")],
      ["engine", t("引擎状态")],
      ["profile", t("个人资料")],
      ["support", t("使用帮助")],
      ["audit", t("操作审计")],
      ["users", t("用户管理")],
      ["roles", t("角色权限")],
      ["company", t("公司管理")],
      ["email", t("邮件服务")],
      ["settings", t("全局设置")],
    ],
  },
];
export const titles: Record<string, string> = {
  ...Object.fromEntries(groups.flatMap((g) => g.items)),
  "group-profiles": t("账户组筛选方案"),
};
export const queues: Record<string, string> = {
  pending: t("待处理"),
  viewed: t("已查看"),
  handled: t("已处理"),
  ignored: t("已忽略"),
};
export const priorities: Record<string, string> = {
  low: t("低"),
  medium: t("中"),
  high: t("高"),
  critical: t("紧急"),
};
export const sections: Record<string, string> = {
  rows: t("明细"),
  totals: t("汇总"),
  summary: t("汇总"),
  servers: t("服务器"),
  exposure: t("品种敞口"),
  positions: t("持仓明细"),
  bySymbol: t("按品种"),
  byAccount: t("按账户"),
  accounts: t("账户明细"),
  topProfit: t("盈利排行"),
  topLoss: t("亏损排行"),
  "1": "MT5 Demo",
  "2": "DEMO MT5",
};

Object.assign(sections, {
  history: t("历史趋势"),
  "risk-exceptions": t("风险异常"),
  "risk-status": t("处理状态"),
  "lp-breakdown": t("流动性提供商"),
  "ab-rules": t("路由规则"),
  "symbol-exposure-monitor": t("限额使用"),
  "exposure-scoped": t("分组品种敞口"),
  "totals-scoped": t("按服务器与组汇总"),
  "history-scoped": t("分组历史"),
  "currency-scoped": t("分组货币敞口"),
  "daily-scoped": t("分组日度趋势"),
});
