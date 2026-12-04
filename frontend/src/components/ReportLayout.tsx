import { t } from "../i18n/locale";
import { Button, Space } from "antd";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { GridStack, type GridStackWidget } from "gridstack";
import "gridstack/dist/gridstack.min.css";

export interface ReportPanel {
  id: string;
  title: string;
  width: number;
  height: number;
  content: ReactNode;
}

function savedPositions(key: string, ids: Set<string>): GridStackWidget[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (p) =>
          p &&
          ids.has(p.id) &&
          [p.x, p.y, p.w, p.h].every(
            (n) => Number.isSafeInteger(n) && n >= 0,
          ) &&
          p.w > 0 &&
          p.h > 0 &&
          p.x + p.w <= 12 &&
          p.y + p.h <= 500,
      )
      .map(({ id, x, y, w, h }) => ({ id, x, y, w, h }));
  } catch {
    return [];
  }
}

export default function ReportLayout({
  name,
  panels,
}: {
  name: string;
  panels: ReportPanel[];
}) {
  const container = useRef<HTMLDivElement>(null);
  const grid = useRef<GridStack>();
  const [editing, setEditing] = useState(false);
  const [revision, setRevision] = useState(0);
  const layoutKey = "lex:layout:v1:" + name;
  const identity = JSON.stringify(
    panels.map(({ id, width, height }) => [id, width, height]),
  );
  useLayoutEffect(() => {
    if (!container.current) return;
    const instance = GridStack.init(
      {
        column: 12,
        cellHeight: 32,
        margin: 5,
        staticGrid: true,
        handle: ".panel-handle",
        columnOpts: { breakpoints: [{ w: 720, c: 1 }] },
      },
      container.current,
    );
    grid.current = instance;
    const ids = new Set(
      instance.getGridItems().map((el) => el.getAttribute("gs-id") ?? ""),
    );
    const saved = savedPositions(layoutKey, ids);
    if (saved.length) instance.load(saved, false);
    instance.on("change", () => {
      if (instance.opts.staticGrid || instance.getColumn() !== 12) return;
      const positions = instance.getGridItems().map(({ gridstackNode: n }) => ({
        id: n?.id,
        x: n?.x,
        y: n?.y,
        w: n?.w,
        h: n?.h,
      }));
      localStorage.setItem(layoutKey, JSON.stringify(positions));
    });
    return () => {
      instance.destroy(false);
      grid.current = undefined;
    };
  }, [layoutKey, revision, identity]);
  useLayoutEffect(() => {
    grid.current?.setStatic(!editing);
  }, [editing, revision, identity]);
  return (
    <>
      <Space className="layout-toolbar">
        <Button onClick={() => setEditing((v) => !v)} aria-pressed={editing}>
          {editing ? t("锁定布局") : t("编辑布局")}
        </Button>
        <Button
          onClick={() => {
            localStorage.removeItem(layoutKey);
            setEditing(false);
            setRevision((v) => v + 1);
          }}
        >
          {t("重置布局")}
        </Button>
      </Space>
      <div
        className={"grid-stack report-layout" + (editing ? " is-editing" : "")}
        ref={container}
        key={revision}
      >
        {panels.map((p) => (
          <div
            className="grid-stack-item"
            key={p.id}
            gs-id={p.id}
            gs-w={p.width}
            gs-h={p.height}
            gs-min-h="3"
          >
            <section className="grid-stack-item-content">
              <h2 className="panel-handle">{p.title}</h2>
              {p.content}
            </section>
          </div>
        ))}
      </div>
    </>
  );
}
