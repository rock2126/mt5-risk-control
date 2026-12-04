import { t } from "../i18n/locale";
import { Collapse } from "antd";
import { dataMode } from "../api/mode";
const topics = [
  [
    t("如何查看 MT5 或 VTS 账户的风险？"),
    t(
      "选择 Live，打开交易账户或持仓报告，再选择平台。引擎状态显示最近一次成功采集和最近一笔源数据的时间。",
    ),
  ],
  [
    t("Demo 报表怎样筛选和导出？"),
    t(
      "在报表选定分区，填写筛选条件并点击查询。导出 CSV 包含当前条件匹配的全部记录。账户组掩码支持 * 和 ?，多个账号或币种可使用逗号分隔。",
    ),
  ],
  [
    t("总览里的盈亏是什么口径？"),
    t(
      "风险总览中的今日已平仓盈亏、浮盈变化和 B 仓盈亏采用公司口径。持仓和平仓明细采用客户口径。风险总览里的 LP 实际盈亏为全部 LP 的当前净值减期初净值和净入金。",
    ),
  ],
  [
    t("如何处理告警？"),
    t(
      "进入告警处理，按来源、规则或交易账户筛选。打开详情查看触发证据。管理员可以记录处置备注，也可以将当前筛选范围内的待处理告警批量标为已读。",
    ),
  ],
  [
    t("页面布局和提示在哪里修改？"),
    t(
      "风险总览支持拖动卡片标题、拖动边缘调整大小并重置布局。表格列和布局保存在当前浏览器。告警弹窗和提示音可在个人资料中设置。",
    ),
  ],
];
export default function Support() {
  return (
    <>
      <div className="heading">
        <h1>{t("使用帮助")}</h1>
      </div>
      <section className="panel">
        <h2>{t("快速入口")}</h2>
        <div className="table-toolbar">
          <a href="#/engine">{t("引擎状态")}</a>
          <a href="#/alerts">{t("告警处理")}</a>
          <a href="#/me">{t("个人资料")}</a>
          <a href={dataMode() === "live" ? "#/accounts" : "#/hub-risk"}>
            {dataMode() === "live" ? t("交易账户") : t("风险总览")}
          </a>
        </div>
        <Collapse
          items={topics.map(([label, children]) => ({
            key: label,
            label,
            children,
          }))}
        />
      </section>
    </>
  );
}
