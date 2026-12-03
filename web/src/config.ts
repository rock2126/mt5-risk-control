import rawSchemas from './data/rule-schemas.json';
export type RuleField={key:string;type:string;min:number|null;max:number|null;default:any;required:boolean;labelEn:string;labelZh:string;helpEn:string|null;helpZh:string|null;options:{value:string;labelEn:string;labelZh:string}[]|null;placeholderEn:string|null;placeholderZh:string|null};
export type RuleSchema={type:number;slug:string;nameEn:string;nameZh:string;fields:RuleField[];scopeDimensions:string[];throttle:{reportIntervalSec:number;maxRemindCount:number;resetOnValueChange:boolean};meaningTemplateEn:string;meaningTemplateZh:string};
export const schemas=rawSchemas as RuleSchema[];
export const hubGroups=[
 {zh:'实时风险监控',en:'Real-time Risk',items:[['hub-risk','📈','风险总览','Risk Overview'],['hub-currency','💱','货币敞口','Currency Exposure'],['hub-symrisk','🎯','品种风险','Symbol Risk'],['hub-nop','⚖️','NOP 监控','NOP Monitor']]},
 {zh:'分析',en:'Analysis',items:[['hub-daily','📅','日度趋势','Daily Trends'],['hub-country','🌍','国家分析','Country Analysis'],['hub-clients','👥','客户总览','Client Overview'],['hub-account','🔎','客户查询','Client Lookup']]},
 {zh:'报表',en:'Reports',items:[['hub-open','📁','在仓报告','Open Positions'],['hub-report','📋','平仓报告','Closed Positions'],['hub-eodpos','📦','EOD 日切持仓','EOD Positions'],['hub-sympnl','💹','品种盈亏','Symbol P&L'],['hub-recent','🧮','近期盈亏','Recent P&L'],['hub-balance','💰','余额变化','Balance Changes']]},
 {zh:'HUB 管理',en:'HUB Administration',items:[['hub-abadmin','🔀','A/B 路由管理','A/B Routing']]},
];
export const rgItems=[['dashboard','📊','仪表板','Dashboard'],['products','📦','产品列表','Product List'],['symcat','🏷️','品种分类','Symbol Categories'],['alerts','🔔','告警','Alerts'],['account','👥','交易账户','Trade Account']];
export const pageTitle=(route:string,lang:'zh'|'en')=>{const item=[...hubGroups.flatMap(g=>g.items),...rgItems,['profile','','个人资料','Profile'],['support','','帮助与支持','Help & Support']].find(x=>x[0]===route);return item?.[lang==='zh'?2:3]||'Finctra';};
export function navigate(route:string){location.hash='/'+route;}
