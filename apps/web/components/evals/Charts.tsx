/**
 * Small inline SVG charts, drawn here rather than with a library. Each one is a picture of numbers
 * that are also in the suite's table, which is their text alternative; every mark carries a
 * <title>, so hovering shows the exact value.
 */
import type { MetricDef } from "@gen/evals/record";
import { formatValue } from "../../lib/evals/format";
import { autoScale, linearScale, placeLabels } from "../../lib/evals/chart";
import styles from "./evals.module.css";

const INK = { grid: "rgba(255,255,255,0.08)", axis: "rgba(255,255,255,0.28)", text: "#c2b9a5", faint: "#8f8a7f", strong: "#f1e8d4", mark: "#d8b169", ring: "#111b30", judged: "#b5d1a0" };
const FONT = "var(--font-body)";

export interface ScatterPoint {
  id: string;
  label: string;
  x: number;
  y: number;
  nx: number;
  ny: number;
}

export function Scatter({ points, xMetric, yMetric, title }: { points: ScatterPoint[]; xMetric: MetricDef; yMetric: MetricDef; title: string }) {
  // A narrow viewBox keeps text near its real size on a phone; on wide screens the SVG is capped.
  const W = 340, H = 260, L = 46, R = 14, T = 12, B = 40;
  const x = autoScale(points.map((p) => p.x), L, W - R);
  const yMax = yMetric.unit === "share" ? 1 : yMetric.kind === "judged" ? 5 : Math.max(...points.map((p) => p.y), 0) * 1.08 || 1;
  const yMin = yMetric.kind === "judged" ? 1 : 0;
  const y = linearScale(yMin, yMax, H - B, T, 4);
  const pts = points.map((p) => ({ ...p, px: x(p.x), py: y(p.y) }));
  // Dots carry a number, not a name: names collide when models sit close; the key below names them.
  const labels = placeLabels(pts.map((p, i) => ({ x: p.px, y: p.py, text: String(i + 1) })), { right: W - R, charWidth: 7, lineHeight: 12, top: T + 8, bottom: H - B - 4 });
  const fill = yMetric.kind === "judged" ? INK.judged : INK.mark;
  const id = `sc-${xMetric.id}-${yMetric.id}`.replace(/[^a-z0-9-]/gi, "_");
  return (
    <figure className={styles.chart} style={{ margin: 0 }}>
      <figcaption className={styles.panelHead}>
        <h3 id={id}>{title}</h3>
        <span className={styles.chartCaption}>
          Each dot is one model: {xMetric.label.toLowerCase()} across, {yMetric.label.toLowerCase()} up{x.log ? " (dollars on a log scale)" : ""}. The same numbers are in the table above.
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={id} style={{ maxWidth: 560 }}>
        {y.ticks.map((t) => (
          <g key={`y${t}`}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={INK.grid} />
            <text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize={10.5} fill={INK.faint} fontFamily={FONT}>
              {formatValue(t, yMetric.unit)}
            </text>
          </g>
        ))}
        {x.ticks.map((t) => (
          <g key={`x${t}`}>
            <line x1={x(t)} x2={x(t)} y1={T} y2={H - B} stroke={INK.grid} />
            <text x={x(t)} y={H - B + 14} textAnchor="middle" fontSize={10.5} fill={INK.faint} fontFamily={FONT}>
              {formatValue(t, xMetric.unit)}
            </text>
          </g>
        ))}
        <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke={INK.axis} />
        <text x={(L + W - R) / 2} y={H - 6} textAnchor="middle" fontSize={11} fill={INK.text} fontFamily={FONT}>
          {xMetric.label} ({xMetric.better === "lower" ? "left is better" : "right is better"})
        </text>
        {pts.map((p, i) => (
          <g key={p.id}>
            <circle cx={p.px} cy={p.py} r={5} fill={fill} stroke={INK.ring} strokeWidth={2}>
              <title>
                {`${p.label}: ${formatValue(p.x, xMetric.unit)} (n = ${p.nx}), ${yMetric.label} ${formatValue(p.y, yMetric.unit)} (n = ${p.ny})`}
              </title>
            </circle>
            <text x={labels[i]!.x} y={labels[i]!.y} textAnchor={labels[i]!.anchor} fontSize={11} fontWeight={600} fill={INK.strong} fontFamily={FONT}>
              {i + 1}
            </text>
          </g>
        ))}
      </svg>
      <ol className={styles.key}>
        {pts.map((p) => (
          <li key={p.id}>
            {p.label}: {formatValue(p.x, xMetric.unit)}, {formatValue(p.y, yMetric.unit)}
          </li>
        ))}
      </ol>
    </figure>
  );
}

export interface BarRow {
  id: string;
  label: string;
  mean: number;
  min: number;
  max: number;
  n: number;
}

/** Horizontal bars of a mean with a thin min-to-max range, label above each bar so long names fit on a phone. */
export function RangeBars({ rows, metric, title }: { rows: BarRow[]; metric: MetricDef; title: string }) {
  const W = 340, L = 4, R = 60, rowH = 34, T = 4;
  const sorted = [...rows].sort((a, b) => (metric.better === "higher" ? b.mean - a.mean : a.mean - b.mean));
  const H = T + sorted.length * rowH + 4;
  const x = linearScale(0, Math.max(...sorted.map((r) => r.max), 0) || 1, L, W - R, 4);
  const id = `rb-${metric.id}`.replace(/[^a-z0-9-]/gi, "_");
  return (
    <figure className={styles.chart} style={{ margin: 0 }}>
      <figcaption className={styles.panelHead}>
        <h3 id={id}>{title}</h3>
        <span className={styles.chartCaption}>Bar: mean per item. Thin line: fastest to slowest item. The same numbers are in the table above.</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={id} style={{ maxWidth: 560 }}>
        {sorted.map((r, i) => {
          const top = T + i * rowH;
          const barY = top + 16;
          return (
            <g key={r.id}>
              <title>{`${r.label}: mean ${formatValue(r.mean, metric.unit)}, from ${formatValue(r.min, metric.unit)} to ${formatValue(r.max, metric.unit)}, n = ${r.n}`}</title>
              <text x={L} y={top + 11} fontSize={11} fill={INK.text} fontFamily={FONT}>
                {r.label}
              </text>
              <rect x={L} y={barY} width={Math.max(1, x(r.mean) - L)} height={10} rx={3} fill={INK.mark} />
              <line x1={x(r.min)} x2={x(r.max)} y1={barY + 5} y2={barY + 5} stroke={INK.strong} strokeWidth={1.5} />
              <line x1={x(r.max)} x2={x(r.max)} y1={barY + 1} y2={barY + 9} stroke={INK.strong} strokeWidth={1.5} />
              <text x={Math.max(x(r.max), x(r.mean)) + 6} y={barY + 9} fontSize={11} fill={INK.strong} fontFamily={FONT} style={{ fontVariantNumeric: "tabular-nums" }}>
                {formatValue(r.mean, metric.unit)}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
