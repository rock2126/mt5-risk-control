import { Tag } from "antd";
import { dataMode } from "../api/mode";
import type { Source } from "../api/types";
import { t } from "../i18n/locale";

export default function SourceStatus({
  source,
}: {
  source: Source & { configured: boolean };
}) {
  if (source.active === false) return <Tag>{t("已停用")}</Tag>;
  if (source.lastError) return <Tag color="red">{t("采集失败")}</Tag>;
  if (source.intake !== "api" && dataMode() === "demo")
    return <Tag>{t("Demo 快照")}</Tag>;
  if (!source.configured) return <Tag>{t("未配置")}</Tag>;
  if (source.lastSuccessAt) return <Tag color="green">{t("已采集")}</Tag>;
  return <Tag color="blue">{t("等待首次采集")}</Tag>;
}
