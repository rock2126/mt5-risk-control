import { language } from "../i18n/locale";

// Page-level purpose is independent of the thresholds configured on an individual rule.
const purpose: Record<string, [string, string]> = {
  "large-trade-lots": [
    "监控单笔开仓手数超过设定阈值的交易。",
    "Monitor opening trades that exceed the configured lot threshold.",
  ],
  "large-trade-usd": [
    "监控美元名义金额超过设定阈值的交易。",
    "Monitor trades whose USD notional exceeds the configured threshold.",
  ],
  "liquidity-trade": [
    "在设定的时间窗口内，按品种或分类汇总同向订单。订单数和累计手数都达到阈值时，触发流动性冲击告警。",
    "Group same-side orders by symbol or category within the configured time window. An alert fires when both the order count and total lots reach their thresholds.",
  ],
  scalping: [
    "识别开仓后数秒内即平仓的短线交易。",
    "Detect positions opened and closed within seconds.",
  ],
  "exposure-alert": [
    "监控各币种净敞口是否突破限额。",
    "Check each currency’s net exposure against its limit.",
  ],
  pricing: [
    "监控报价更新中断的品种。",
    "Detect instruments whose price feed stops updating.",
  ],
  "nop-limit": [
    "监控净持仓是否超过设定限额。",
    "Check net open positions against the configured limit.",
  ],
  "watch-list": [
    "跟踪重点账户的交易活动。",
    "Track trading activity on designated high-priority accounts.",
  ],
  "reverse-positions": [
    "识别账户平仓后迅速反向开仓的情况。",
    "Detect accounts that reverse direction shortly after closing a position.",
  ],
  "deposit-withdrawal": [
    "监控超过设定金额的大额入金和出金。",
    "Identify deposits and withdrawals that exceed the configured amount.",
  ],
  volatility: [
    "识别指定观察期内的异常价格波动。",
    "Detect unusually large price movements over the observation period.",
  ],
  "dsl-limit": [
    "监控当日结算盈亏是否触及限额。",
    "Check settled daily profit and loss against its limit.",
  ],
  "negative-balance": [
    "监控余额跌至零以下的账户。",
    "Identify accounts with a negative balance.",
  ],
  "martingale-grid": [
    "识别亏损后继续同向加仓并逐步放大仓位的账户。",
    "Detect accounts that increase same-side position sizes following losses.",
  ],
  "margin-concentration": [
    "识别保证金集中在单一品种上的账户。",
    "Detect accounts whose margin usage is concentrated in one symbol.",
  ],
  "equity-drawdown": [
    "监控账户自身净值在短时间内的大幅回撤。",
    "Detect sharp drawdowns in an account’s own equity.",
  ],
  "client-cluster": [
    "识别多个客户在短时间内对同一品种同向开仓的情况。",
    "Detect clusters of clients opening the same symbol in the same direction within minutes.",
  ],
  "margin-maxed": [
    "识别可用保证金持续接近耗尽的账户。",
    "Identify accounts with very little free margin for a sustained period.",
  ],
  "scalping-profile": [
    "在滚动观察期内识别以短线剥头皮为主的账户。",
    "Identify accounts dominated by scalping trades over a rolling window.",
  ],
  "thin-symbol-scalping": [
    "跟踪在指定低流动性品种上频繁交易且盈利因子较高的账户。",
    "Identify accounts trading selected thinly traded symbols frequently with a high profit factor.",
  ],
  "linked-account-hedge": [
    "识别通过邮箱或证件号关联、持有相反方向且净头寸接近零的账户。",
    "Detect accounts linked by email or ID whose opposing positions nearly offset.",
  ],
  "swap-farming": [
    "识别主要依靠长期持仓隔夜利息获利的账户。",
    "Identify accounts earning most of their profits from swap on long-held positions.",
  ],
  "abnormal-performance": [
    "检查账户的夏普比率、胜率及盈利因子，识别统计表现异常突出的账户。",
    "Identify unusual performance from an account’s Sharpe ratio or its win rate and profit factor.",
  ],
  "linked-bonus-hedge": [
    "识别通过邮箱或证件号关联、使用赠金并持有相反头寸的账户。",
    "Detect linked bonus-funded accounts that hold opposing positions.",
  ],
  "stop-out-frequency": [
    "识别观察期内反复触发强制平仓的账户。",
    "Identify accounts repeatedly stopped out during the observation period.",
  ],
  "sl-tp-precision": [
    "识别止损或止盈成交价异常频繁地精确等于设定价的账户。",
    "Identify accounts whose stops or take-profits fill exactly at the requested level unusually often.",
  ],
  "pnl-spike": [
    "比较当日已实现盈亏与账户历史日盈亏范围，识别异常变化。",
    "Compare today’s realised P&L with the account’s historical daily range.",
  ],
  "win-streak": [
    "识别连续盈利笔数异常高或观察期内没有亏损交易的账户。",
    "Identify unusually long winning streaks or accounts with no losing trades in the window.",
  ],
  "dormant-reactivation": [
    "识别长期未交易后突然大额开仓的账户。",
    "Identify dormant accounts that resume trading with large positions.",
  ],
  "session-volume-surge": [
    "按 UTC 交易时段比较品种成交量与历史水平，识别成交量激增。",
    "Compare a symbol’s volume within a UTC session with its usual level to detect surges.",
  ],
  "asia-session-concentration": [
    "检查账户的成交是否集中在指定 UTC 时段，且该时段的胜率偏高。",
    "Identify accounts concentrating trades and wins in a specified UTC session.",
  ],
  "synthetic-arbitrage": [
    "识别在关联品种上近乎同时反向下单、整体头寸接近平衡且经常获利的交易组合。",
    "Detect near-simultaneous opposing trades in correlated symbols that largely offset and repeatedly earn profits.",
  ],
  "deposit-churn": [
    "识别反复入金后又出金、期间几乎没有交易的账户。",
    "Identify repeated deposit and withdrawal cycles with little intervening trading.",
  ],
  "slippage-asymmetry": [
    "比较账户与同组账户的成交滑点，识别持续获得较优成交价的 MT5 账户。",
    "Compare slippage with the account group to identify MT5 accounts consistently receiving better fills.",
  ],
};
export function rulePurpose(slug: string) {
  return purpose[slug]?.[language === "en" ? 1 : 0];
}
