import { useEffect, useRef, useState } from "react";
import { parsePlaces, placeLabel, searchPlaces, type Place } from "@/engines/places";
import type { Location } from "@/domain/model";

let cache: Promise<Place[]> | null = null;
function loadPlaces() {
  cache ??= fetch(`${import.meta.env.BASE_URL}cities.tsv`).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.text();
  }).then(parsePlaces).catch((e) => {
    cache = null;
    throw e;
  });
  return cache;
}

function nearest(places: Place[], lat: number, lon: number): Place | null {
  let best: Place | null = null, bd = Infinity;
  const k = Math.cos((lat * Math.PI) / 180);
  for (const p of places) {
    const d = (p.lat - lat) ** 2 + ((p.lon - lon) * k) ** 2;
    if (d < bd) { bd = d; best = p; }
  }
  return best && bd < 1 ? best : null;
}

/** City search over a bundled list (works offline), plus "use my location". Nothing is sent anywhere. */
export function PlaceSearch({ value, onPick }: { value: Location | null; onPick: (l: Location) => void }) {
  const [q, setQ] = useState("");
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [msg, setMsg] = useState("");
  const asked = useRef(false);
  const ensure = () => {
    if (asked.current) return;
    asked.current = true;
    loadPlaces().then(setPlaces).catch(() => { asked.current = false; setMsg("Couldn’t load the city list. Check your connection and try again, or use your location."); });
  };
  useEffect(() => { if (q) ensure(); }, [q]);
  const hits = places && q.trim() ? searchPlaces(places, q, 6) : [];
  const here = () => {
    if (!("geolocation" in navigator)) { setMsg("This browser can’t share your location. Search for a city instead."); return; }
    setMsg("Finding you…");
    ensure();
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Math.round(pos.coords.latitude * 1e4) / 1e4, lon = Math.round(pos.coords.longitude * 1e4) / 1e4;
        let list: Place[] = [];
        try { list = await loadPlaces(); } catch { /* name falls back below */ }
        const n = nearest(list, lat, lon);
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || n?.tz || "UTC";
        onPick({ name: n ? `Near ${n.name}${n.region ? `, ${n.region}` : ""}` : "My location", lat, lon, tz });
        setMsg("Got it. Your location stays on this device.");
        setQ("");
      },
      (err) => setMsg(err.code === 1 ? "Location is turned off for this site. Allow it in Settings, or search for a city." : "Couldn’t find your location. Search for a city instead."),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
    );
  };
  return (
    <div>
      <div style={{ display: "flex", gap: 8 }}>
        <input className="field" value={q} onChange={(e) => setQ(e.target.value)} onFocus={ensure} placeholder="Search a city" aria-label="Search a city" autoComplete="off" enterKeyHint="search" />
        <button type="button" className="pill soft press" onClick={here} style={{ padding: "0 14px", display: "flex", alignItems: "center", gap: 6, fontSize: 15 }}>
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><path d="M13 1L1 6.2l5 1.6L7.8 13z" /></svg>Here
        </button>
      </div>
      <p aria-live="polite" className="small muted" style={{ margin: "6px 2px 0", minHeight: 18 }}>{msg}</p>
      {hits.length > 0 && (
        <div className="card" style={{ margin: "4px 0 0" }} role="listbox" aria-label="Cities">
          {hits.map((p) => (
            <button key={`${p.name}${p.lat}${p.lon}`} type="button" role="option" aria-selected={value?.lat === p.lat && value?.lon === p.lon} className="row" style={{ width: "100%", border: 0, background: "none", textAlign: "left" }}
              onClick={() => { onPick({ name: placeLabel(p), lat: p.lat, lon: p.lon, tz: p.tz }); setQ(""); setMsg(""); }}>
              <span style={{ flex: 1 }}>{placeLabel(p)}</span>
            </button>
          ))}
        </div>
      )}
      <p className="small muted" style={{ margin: "8px 2px 0" }}>City data: GeoNames (CC BY 4.0)</p>
    </div>
  );
}
