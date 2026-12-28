"use client";

import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  RadialLinearScale,
  Tooltip,
  type ChartOptions,
} from "chart.js";
import { Bar, Doughnut, Line, Radar } from "react-chartjs-2";

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  RadialLinearScale,
  Tooltip,
);

export const CHART_COLORS = {
  brand: "#7c6cff",
  accent: "#35d8e6",
  success: "#34d399",
  warn: "#fbbf24",
  danger: "#fb7185",
  grid: "rgba(148, 163, 184, 0.18)",
  tick: "rgba(148, 163, 184, 0.9)",
  legend: "rgba(148, 163, 184, 0.95)",
};

const baseLegend = {
  labels: {
    color: CHART_COLORS.legend,
    boxWidth: 10,
    boxHeight: 10,
    usePointStyle: true,
    font: { size: 11 },
  },
} as const;

const tooltipStyle = {
  backgroundColor: "rgba(8, 11, 26, 0.94)",
  borderColor: "rgba(124, 108, 255, 0.4)",
  borderWidth: 1,
  padding: 10,
  titleColor: "#f8fafc",
  bodyColor: "#e2e8f0",
  displayColors: true,
} as const;

export function TrendLine({
  labels,
  values,
  label = "Score %",
  max = 100,
}: {
  labels: string[];
  values: number[];
  label?: string;
  max?: number;
}) {
  const options: ChartOptions<"line"> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    plugins: { legend: baseLegend, tooltip: tooltipStyle },
    scales: {
      x: { grid: { color: CHART_COLORS.grid }, ticks: { color: CHART_COLORS.tick, font: { size: 10 } } },
      y: {
        min: 0,
        max,
        grid: { color: CHART_COLORS.grid },
        ticks: { color: CHART_COLORS.tick, font: { size: 10 } },
      },
    },
    elements: { point: { radius: 4, hoverRadius: 6 } },
  };
  return (
    <div className="h-64">
      <Line
        options={options}
        data={{
          labels,
          datasets: [
            {
              label,
              data: values,
              borderColor: CHART_COLORS.brand,
              backgroundColor: "rgba(124, 108, 255, 0.22)",
              fill: true,
              tension: 0.4,
              borderWidth: 2.5,
              pointBackgroundColor: CHART_COLORS.accent,
            },
          ],
        }}
      />
    </div>
  );
}

export function ComparisonBars({
  labels,
  series,
  max,
}: {
  labels: string[];
  series: Array<{ label: string; data: number[]; color: string }>;
  max?: number;
}) {
  const options: ChartOptions<"bar"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: baseLegend, tooltip: tooltipStyle },
    scales: {
      x: { grid: { display: false }, ticks: { color: CHART_COLORS.tick, font: { size: 10 } } },
      y: {
        beginAtZero: true,
        max,
        grid: { color: CHART_COLORS.grid },
        ticks: { color: CHART_COLORS.tick, font: { size: 10 } },
      },
    },
  };
  return (
    <div className="h-64">
      <Bar
        options={options}
        data={{
          labels,
          datasets: series.map((entry) => ({
            label: entry.label,
            data: entry.data,
            backgroundColor: entry.color,
            borderRadius: 6,
            borderSkipped: false,
            maxBarThickness: 26,
          })),
        }}
      />
    </div>
  );
}

export function StatusDoughnut({
  passed,
  failed,
  pending,
}: {
  passed: number;
  failed: number;
  pending: number;
}) {
  const options: ChartOptions<"doughnut"> = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: "68%",
    plugins: { legend: { ...baseLegend, position: "bottom" }, tooltip: tooltipStyle },
  };
  return (
    <div className="h-64">
      <Doughnut
        options={options}
        data={{
          labels: ["Passed", "Failed", "Awaiting grading"],
          datasets: [
            {
              data: [passed, failed, pending],
              backgroundColor: [CHART_COLORS.success, CHART_COLORS.danger, CHART_COLORS.warn],
              borderWidth: 0,
              hoverOffset: 8,
            },
          ],
        }}
      />
    </div>
  );
}

export function SkillRadar({ labels, values }: { labels: string[]; values: number[] }) {
  const options: ChartOptions<"radar"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { ...baseLegend, position: "bottom" }, tooltip: tooltipStyle },
    scales: {
      r: {
        min: 0,
        max: 100,
        angleLines: { color: CHART_COLORS.grid },
        grid: { color: CHART_COLORS.grid },
        pointLabels: { color: CHART_COLORS.tick, font: { size: 10 } },
        ticks: { display: false, stepSize: 25 },
      },
    },
  };
  return (
    <div className="h-64">
      <Radar
        options={options}
        data={{
          labels,
          datasets: [
            {
              label: "Accuracy %",
              data: values,
              borderColor: CHART_COLORS.accent,
              backgroundColor: "rgba(53, 216, 230, 0.22)",
              borderWidth: 2,
              pointBackgroundColor: CHART_COLORS.brand,
            },
          ],
        }}
      />
    </div>
  );
}
