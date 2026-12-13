import { useState } from "react";
import { update, useData } from "@/domain/store";
import { actColour, addDays, beadsOn, dayNumber, FOCUS, hm, MONTHS, niceDate, setBeadDone, type ThemeId } from "@/domain/model";
import type { DateKey } from "@/engines/types";

/** Your planned play beads over a month or a year, how many got done, and a day's beads to tick off. */
export function History({ today, theme }: { today: DateKey; theme: ThemeId }) {
  const d = useData();
  const [range, setRange] = useState<"month" | "year">("month");
  const [view, setView] = useState<"dial" | "blocks">("dial");
  const [day, setDay] = useState<DateKey>(today);
  const [y, m] = today.split("-").map(Number);
  const monthDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const monthKeys = Array.from({ length: monthDays }, (_, i) => `${y}-${String(m).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}` as DateKey);
  const yearStart = `${y}-01-01` as DateKey, daysInYear = dayNumber(`${y + 1}-01-01` as DateKey) - dayNumber(yearStart);
  const yearKeys = Array.from({ length: daysInYear }, (_, i) => addDays(yearStart, i));
  const stat = (k: DateKey) => {
    if (k > today) return { planned: 0, done: 0 };
    const b = beadsOn(d, k, today);
    return { planned: b.length, done: b.filter((x) => x.done).length };
  };
  const yearStats = yearKeys.map(stat);
  const stats = range === "month" ? monthKeys.map(stat) : yearStats;
  const planned = stats.reduce((a, s) => a + s.planned, 0), done = stats.reduce((a, s) => a + s.done, 0);
  const kept = stats.filter((s) => s.planned && s.done === s.planned).length;
  const monthStats = Array.from({ length: 12 }, (_, i) => {
    const st = yearStats.filter((_, j) => Number(yearKeys[j].slice(5, 7)) === i + 1);
    return { planned: st.reduce((a, s) => a + s.planned, 0), done: st.reduce((a, s) => a + s.done, 0) };
  });
  const spokes = range === "month" ? stats : monthStats;
  const max = Math.max(1, ...spokes.map((s) => s.planned));
  const fill = (s: { planned: number; done: number }) =>
    !s.planned ? "var(--fill)" : `color-mix(in srgb, var(--accent) ${Math.round(18 + (82 * s.done) / s.planned)}%, var(--card))`;
  const actOf = (id: string) => d.acts.find((a) => a.id === id) ?? FOCUS;
  const beads = beadsOn(d, day, today);
  const canTick = day <= today;
  const say = (s: { planned: number; done: number }) => (s.planned ? `${s.done} of ${s.planned} done` : "nothing planned");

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
        {[[planned, "beads planned"], [done, "done"], [kept, kept === 1 ? "day fully kept" : "days fully kept"]].map(([v, l]) => (
          <div key={String(l)} className="card" style={{ margin: 0, padding: "10px 12px" }}>
            <div style={{ font: "700 22px var(--title)", fontVariantNumeric: "tabular-nums" }}>{v}</div>
            <div className="small muted">{l}</div>
          </div>
        ))}
      </div>

      {view === "dial" ? (
        <svg role="group" aria-label={`Planned beads in ${range === "month" ? MONTHS[m - 1] : y}: ${done} of ${planned} done`} viewBox="0 0 300 300" style={{ display: "block", width: "100%", maxWidth: 320, margin: "0 auto" }}>
          <circle cx="150" cy="150" r="149" fill="var(--card)" />
          <circle cx="150" cy="150" r="46" fill="none" stroke="var(--sep)" />
          <text x="150" y="146" textAnchor="middle" style={{ font: "700 22px var(--title)" }} fill="var(--label)">{done}</text>
          <text x="150" y="163" textAnchor="middle" fontSize="11" fill="var(--label2)">{`of ${planned} done`}</text>
          {spokes.map((s, i) => {
            const a = (i / spokes.length) * Math.PI * 2, r1 = 52;
            const at = (r: number) => ({ x: 150 + r * Math.sin(a), y: 150 - r * Math.cos(a) });
            const p1 = at(r1), pp = at(Math.max(r1 + 2, 52 + (78 * s.planned) / max)), pd = at(Math.max(r1 + 2, 52 + (78 * s.done) / max));
            const label = range === "month" ? (i % 5 === 0 ? String(i + 1) : "") : MONTHS[i][0];
            const lp = at(142), w = range === "month" ? 5 : 12;
            const k = range === "month" ? monthKeys[i] : null;
            return (
              <g key={i} onClick={() => k && setDay(k)} style={{ cursor: k ? "pointer" : undefined }} role={k ? "button" : "img"} aria-label={k ? `${niceDate(k)}: ${say(s)}` : `${MONTHS[i]}: ${say(s)}`}>
                {k && <line x1={p1.x} y1={p1.y} x2={at(148).x} y2={at(148).y} stroke="transparent" strokeWidth="12" />}
                <line className="draw" pathLength={1} x1={p1.x} y1={p1.y} x2={pp.x} y2={pp.y} stroke={s.planned ? "color-mix(in srgb, var(--accent) 30%, transparent)" : "var(--sep)"} strokeWidth={w} strokeLinecap="round" style={{ animationDelay: `${i * 0.015}s` }} />
                {s.done > 0 && <line className="draw" pathLength={1} x1={p1.x} y1={p1.y} x2={pd.x} y2={pd.y} stroke="var(--accent-text)" strokeWidth={w} strokeLinecap="round" style={{ animationDelay: `${0.3 + i * 0.015}s` }} />}
                {k === day && <circle cx={at(48).x} cy={at(48).y} r="3" fill="var(--label)" />}
                {label && <text x={lp.x} y={lp.y} textAnchor="middle" dominantBaseline="central" fontSize="10" fill="var(--label2)">{label}</text>}
              </g>
            );
          })}
        </svg>
      ) : range === "month" ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0,1fr))", gap: 6 }}>
          {Array.from({ length: new Date(Date.UTC(y, m - 1, 1)).getUTCDay() }, (_, i) => <span key={`b${i}`} />)}
          {monthKeys.map((k, i) => (
            <button key={k} type="button" className="pop press" aria-pressed={k === day} aria-label={`${niceDate(k)}: ${say(stats[i])}`} onClick={() => setDay(k)}
              style={{ aspectRatio: "1", padding: 0, border: 0, borderRadius: 10, background: fill(stats[i]), display: "grid", placeItems: "center", alignContent: "center", fontSize: 13, fontWeight: 600, outline: k === day ? "2px solid var(--label)" : k === today ? "1px dashed var(--label2)" : undefined, outlineOffset: 1, animationDelay: `${i * 0.01}s` }}>
              <span>{i + 1}</span>
              {stats[i].planned > 0 && <span style={{ fontSize: 10, opacity: 0.75, fontVariantNumeric: "tabular-nums" }}>{stats[i].done}/{stats[i].planned}</span>}
            </button>
          ))}
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(27, minmax(0,1fr))", gap: 3 }} aria-label={`${done} of ${planned} beads done this year`} role="img">
          {yearKeys.map((k, i) => <span key={k} title={`${niceDate(k)}: ${say(yearStats[i])}`} style={{ aspectRatio: "1", borderRadius: 3, background: fill(yearStats[i]), outline: k === today ? "1px solid var(--label)" : undefined }} />)}
        </div>
      )}

      {range === "month" && (
        <section aria-label={`Beads on ${niceDate(day)}`} style={{ marginTop: 18 }}>
          <h3 className="section-label" style={{ margin: "0 4px 6px" }}>{day === today ? "Today" : niceDate(day)} · {beads.filter((b) => b.done).length} of {beads.length} done</h3>
          <div className="card" style={{ margin: 0 }}>
            {beads.length === 0 && <p className="row muted" style={{ margin: 0, fontSize: 15 }}>{day > today ? "This day hasn’t come yet." : "No beads were planned this day."}</p>}
            {beads.map((b) => {
              const a = actOf(b.act), c = actColour(theme, a.k);
              return (
                <div key={b.m} className="row">
                  <span aria-hidden="true" style={{ width: 14, height: 14, borderRadius: 7, background: b.done ? c : "transparent", border: `2px solid ${c}`, flex: "none" }} />
                  <span style={{ flex: 1, minWidth: 0 }}>{a.name}<span className="small muted" style={{ display: "block" }}>{hm(b.m)}–{hm(b.m + 25)}</span></span>
                  <button type="button" role="checkbox" className="check press" aria-checked={b.done} disabled={!canTick} aria-label={`${a.name} at ${hm(b.m)} done`}
                    onClick={() => update((x) => setBeadDone(x, day, b.m, b.act, !b.done))} style={{ width: 30, height: 30, borderRadius: 15 }}>
                    {b.done && <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8.5l3.2 3L13 4.5" /></svg>}
                  </button>
                </div>
              );
            })}
          </div>
          <p className="note" style={{ margin: "8px 4px 0" }}>A bead fills in when its 25-minute timer finishes, or when you tick it here.</p>
        </section>
      )}
    </div>
  );
}
