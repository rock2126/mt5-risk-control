import { QuestionCircleOutlined } from "@ant-design/icons";
import { Tooltip } from "antd";
import { useEffect, useId, useRef, useState } from "react";
import { t } from "../i18n/locale";

export default function RuleHelp({
  name,
  text,
}: {
  name: string;
  text: string;
}) {
  const [preview, setPreview] = useState(false);
  const [pinned, setPinned] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const open = preview || pinned;
  useEffect(() => {
    if (!open) return;
    function dismiss(event: Event) {
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Escape") return;
        // Escape dismisses help before the surrounding drawer.
        event.stopPropagation();
      }
      if (
        event instanceof PointerEvent &&
        (button.current?.contains(event.target as Node) ||
          document.getElementById(id)?.contains(event.target as Node))
      )
        return;
      setPreview(false);
      setPinned(false);
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", dismiss, true);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", dismiss, true);
    };
  }, [id, open]);
  return (
    <Tooltip
      open={open}
      trigger={["hover", "focus"]}
      onOpenChange={setPreview}
      title={<span id={id}>{text}</span>}
      placement="top"
      overlayStyle={{ maxWidth: "min(400px, calc(100vw - 32px))" }}
    >
      <button
        ref={button}
        type="button"
        className="rule-help"
        aria-label={name + " · " + t("说明")}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setPreview(false);
          setPinned(!pinned);
        }}
      >
        <QuestionCircleOutlined />
      </button>
    </Tooltip>
  );
}
