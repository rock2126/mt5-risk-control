import { language, setLanguage, t } from "../i18n/locale";
import "./language-select.css";

export default function LanguageSelect() {
  return (
    <span className="language-switch">
      <span aria-hidden="true" className="language-globe">
        🌐
      </span>
      <span aria-hidden="true" className="language-chevron" />
      <select
        aria-label={t("切换语言")}
        title={t("切换语言")}
        value={language}
        onChange={(event) =>
          setLanguage(event.currentTarget.value === "en" ? "en" : "zh")
        }
      >
        <option value="zh" lang="zh-CN">
          中文
        </option>
        <option value="en" lang="en">
          English
        </option>
      </select>
    </span>
  );
}
