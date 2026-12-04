import { language } from "../i18n/locale";
import "./brand.css";

export default function Brand() {
  return (
    <div
      className="lex-brand"
      role="img"
      aria-label={
        language === "zh" ? "LEX Risk Console · 风控控制台" : "LEX Risk Console"
      }
    >
      <img src="/brand/lex-mark.svg" alt="" />
      <span className="lex-brand-copy">
        <strong>
          LEX <span>Risk Console</span>
        </strong>
        {language === "zh" && <small>风控控制台</small>}
      </span>
    </div>
  );
}
