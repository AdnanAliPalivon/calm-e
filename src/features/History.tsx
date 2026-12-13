import { useState } from "react";
import { useData } from "@/domain/store";
import { addDays, dayNumber, MONTHS } from "@/domain/model";
import type { DateKey } from "@/engines/types";

/** Finished sessions over a month or a year, as a dial of spokes or a grid of blocks. */
export function History({ today }: { today: DateKey }) {
  const { log } = useData();
  const [range, setRange] = useState<"month" | "year">("month");
  const [view, setView] = useState<"dial" | "blocks">("dial");
  const [y, m] = today.split("-").map(Number);
  const per = new Map<string, number>();
  for (const p of log) per.set(p.date, (per.get(p.date) ?? 0) + 1);
  const monthDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const monthKeys = Array.from({ length: monthDays }, (_, i) => `${y}-${String(m).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}` as DateKey);
  const yearStart = `${y}-01-01` as DateKey, daysInYear = dayNumber(`${y + 1}-01-01` as DateKey) - dayNumber(yearStart);
  const yearKeys = Array.from({ length: daysInYear }, (_, i) => addDays(yearStart, i));
  const monthTotals = Array.from({ length: 12 }, (_, i) => yearKeys.filter((k) => Number(k.slice(5, 7)) === i + 1).reduce((a, k) => a + (per.get(k) ?? 0), 0));
  const keys = range === "month" ? monthKeys : yearKeys;
  const counts = keys.map((k) => per.get(k) ?? 0);
  const total = counts.reduce((a, b) => a + b, 0);
  const days = counts.filter(Boolean).length;
  const best = Math.max(0, ...counts);
  const spokes = range === "month" ? counts : monthTotals;
  const max = Math.max(1, ...spokes);
  const shade = (n: number, mx: number) => (n ? `color-mix(in srgb, var(--accent) ${Math.round(25 + (75 * n) / mx)}%, transparent)` : "var(--fill)");
  return (
    <div style={{ padding: "8px 16px 0" }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <div className="seg" role="group" aria-label="Range">
          <button type="button" aria-pressed={range === "month"} onClick={() => setRange("month")}>{MONTHS[m - 1]}</button>
          <button type="button" aria-pressed={range === "year"} onClick={() => setRange("year")}>{y}</button>
        </div>
        <div className="seg" role="group" aria-label="View">
          <button type="button" aria-pressed={view === "dial"} onClick={() => setView("dial")}>Dial</button>
          <button type="button" aria-pressed={view === "blocks"} onClick={() => setView("blocks")}>Blocks</button>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8, margin: "14px 0" }}>
        {[[total, "sessions"], [`${Math.floor((total * 25) / 60)} h ${(total * 25) % 60} m`, "focused"], [days ? best : 0, "best day"]].map(([v, l]) => (
          <div key={String(l)} className="card" style={{ margin: 0, padding: "10px 12px" }}>
            <div style={{ font: "700 22px var(--title)", fontVariantNumeric: "tabular-nums" }}>{v}</div>
            <div className="small muted">{l}</div>
          </div>
        ))}
      </div>
      {view === "dial" ? (
        <svg role="img" aria-label={`${total} sessions in ${range === "month" ? MONTHS[m - 1] : y}`} viewBox="0 0 300 300" style={{ display: "block", width: "100%", maxWidth: 320, margin: "0 auto" }}>
          <circle cx="150" cy="150" r="140" fill="var(--card)" />
          <circle cx="150" cy="150" r="46" fill="none" stroke="var(--sep)" />
          {spokes.map((n, i) => {
            const a = (i / spokes.length) * Math.PI * 2, r1 = 52, r2 = 52 + (80 * n) / max;
            const label = range === "month" ? (i % 5 === 0 ? String(i + 1) : "") : MONTHS[i][0];
            return (
              <g key={i}>
                <line className="draw" pathLength={1} x1={150 + r1 * Math.sin(a)} y1={150 - r1 * Math.cos(a)} x2={150 + Math.max(r1 + 2, r2) * Math.sin(a)} y2={150 - Math.max(r1 + 2, r2) * Math.cos(a)} stroke={n ? "var(--accent-text)" : "var(--sep)"} strokeWidth={range === "month" ? 5 : 12} strokeLinecap="round" style={{ animationDelay: `${i * 0.015}s` }} />
                {label && <text x={150 + 38 * Math.sin(a)} y={150 - 38 * Math.cos(a)} textAnchor="middle" dominantBaseline="central" fontSize="11" fill="var(--label2)">{label}</text>}
              </g>
            );
          })}
        </svg>
      ) : range === "month" ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0,1fr))", gap: 6 }}>
          {Array.from({ length: new Date(Date.UTC(y, m - 1, 1)).getUTCDay() }, (_, i) => <span key={`b${i}`} />)}
          {monthKeys.map((k, i) => (
            <div key={k} className="pop" title={`${k}: ${counts[i]}`} style={{ aspectRatio: "1", borderRadius: 10, background: shade(counts[i], best || 1), display: "grid", placeItems: "center", fontSize: 13, fontWeight: 600, outline: k === today ? "2px solid var(--label)" : undefined, animationDelay: `${i * 0.01}s` }}>{i + 1}</div>
          ))}
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(27, minmax(0,1fr))", gap: 3 }} aria-label={`${total} sessions this year`} role="img">
          {yearKeys.map((k, i) => <span key={k} style={{ aspectRatio: "1", borderRadius: 3, background: shade(counts[i], best || 1) }} />)}
        </div>
      )}
      {total === 0 && <p className="note" style={{ margin: "12px 4px 0" }}>Finished sessions show up here. Start one by tapping the centre of the dial.</p>}
    </div>
  );
}
