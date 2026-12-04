import { useEffect, useRef } from "react";
import { init, use, type EChartsCoreOption } from "echarts/core";
import { BarChart, PieChart } from "echarts/charts";
import {
  GridComponent,
  LegendComponent,
  TooltipComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import { t } from "../i18n/locale";

use([
  BarChart,
  PieChart,
  CanvasRenderer,
  GridComponent,
  LegendComponent,
  TooltipComponent,
]);

export interface ChartPoint {
  label: string;
  total: number;
  href?: string;
}
const palette = [
  "#1677ff",
  "#22c55e",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
  "#ec4899",
  "#84cc16",
];

export default function DashboardChart({
  kind,
  points,
}: {
  kind: "trend" | "distribution";
  points: ChartPoint[];
}) {
  const container = useRef<HTMLDivElement>(null);
  const title = t(kind === "trend" ? "告警趋势" : "规则触发分布");
  useEffect(() => {
    if (!container.current) return;
    const element = container.current;
    const chart = init(element);
    function render() {
      const style = getComputedStyle(element);
      const muted = style.getPropertyValue("--muted").trim();
      const border = style.getPropertyValue("--line").trim();
      const option: EChartsCoreOption = {
        animation: false,
        color: palette,
        tooltip: {
          trigger: kind === "trend" ? "axis" : "item",
          renderMode: "richText",
          confine: true,
        },
      };
      if (kind === "trend") {
        Object.assign(option, {
          grid: { top: 18, left: 52, right: 14, bottom: 32 },
          xAxis: {
            type: "category",
            data: points.map((p) => p.label.slice(5)),
            axisTick: { show: false },
            axisLabel: { color: muted },
            axisLine: { lineStyle: { color: border } },
          },
          yAxis: {
            type: "value",
            minInterval: 1,
            axisLabel: { color: muted },
            splitLine: { lineStyle: { color: border } },
          },
          series: [
            {
              type: "bar",
              barMaxWidth: 34,
              itemStyle: { color: "#508bff", borderRadius: [4, 4, 0, 0] },
              data: points.map((p) => p.total),
            },
          ],
        });
      } else {
        Object.assign(option, {
          legend: {
            type: "scroll",
            bottom: 0,
            left: 0,
            right: 0,
            textStyle: { color: muted },
            pageTextStyle: { color: muted },
            itemWidth: 22,
            itemHeight: 12,
            pageIconColor: muted,
          },
          series: [
            {
              type: "pie",
              center: ["50%", "44%"],
              radius: ["43%", "66%"],
              label: { show: false },
              itemStyle: {
                borderColor: style.getPropertyValue("--panel").trim(),
                borderWidth: 2,
              },
              data: points.map((p) => ({ name: p.label, value: p.total })),
            },
          ],
        });
      }
      chart.setOption(option, true);
    }
    render();
    chart.on("click", (event) => {
      if (event.componentType !== "series") return;
      const href = points[event.dataIndex]?.href;
      if (href) location.hash = href;
    });
    const resize = new ResizeObserver(() => chart.resize());
    resize.observe(element);
    const theme = new MutationObserver(render);
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => {
      theme.disconnect();
      resize.disconnect();
      chart.dispose();
    };
  }, [kind, points]);
  return (
    <>
      <div
        ref={container}
        className="dashboard-chart"
        role="img"
        aria-label={title}
      />
      <details className="chart-data">
        <summary>{t("查看图表数据")}</summary>
        <ul>
          {points.map((p) => (
            <li key={p.href || p.label}>
              {p.href ? <a href={p.href}>{p.label}</a> : p.label}
              <span>{p.total.toLocaleString()}</span>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}
