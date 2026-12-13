/**
 * Offline city search over the bundled GeoNames list (public/cities.tsv, copied from
 * Polivon, built from GeoNames, CC BY 4.0). Pure: parsing,
 * folding, matching and ranking. Loading the file lives in src/ui/PlaceSearch.tsx.
 */

export interface Place {
  name: string;
  /** First-level region (state, province, municipality); may be empty. */
  region: string;
  country: string;
  /** ISO 3166-1 alpha-2 */
  countryCode: string;
  lat: number;
  lon: number;
  /** IANA time zone */
  tz: string;
  population: number;
  /** Folded search keys: name, ASCII name and any alias. */
  keys: string[];
}

/** What a picked place hands to a form. */
export interface PlacePick {
  name: string;
  lat: number;
  lon: number;
  tz: string;
  countryCode: string;
}

/** Letters that Unicode does not decompose into a base letter plus a mark. */
const LETTERS: Record<string, string> = { ß: "ss", ı: "i", đ: "d", ð: "d", ł: "l", ø: "o", æ: "ae", œ: "oe", þ: "th", ħ: "h", ŧ: "t", ŋ: "n" };

/** Case- and accent-insensitive form used for matching: "Škofja Loka" → "skofja loka", "Ta’if" → "taif". */
export function fold(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[ßıđðłøæœþħŧŋ]/g, (c) => LETTERS[c])
    .replace(/['’‘`ʼʻ.]/g, "")
    .replace(/[-‐–—_/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const B36 = /^-?[0-9a-z]+$/;
const deg = (s: string) => parseInt(s, 36) / 1e4;

/** Parses the version-2 layout written by scripts/build-places.mjs. Malformed lines are skipped. */
export function parsePlaces(text: string): Place[] {
  const countries = new Map<string, string>();
  const zones: string[] = [];
  const out: Place[] = [];
  let cc = "",
    region = "",
    regionTz = "";
  for (const line of text.split("\n")) {
    if (!line) continue;
    const f = line.split("\t");
    if (line.startsWith("#")) {
      if (f[0] === "#C") countries.set(f[1], f[2]);
      else if (f[0] === "#Z") zones.push(f[1]);
      else if (f[0] === "#R") {
        cc = f[1];
        region = f[2] ?? "";
        regionTz = zones[parseInt(f[3], 36)] ?? "";
      }
      continue;
    }
    if (f.length < 6 || f.length > 7) continue;
    const [name, ascii, la, lo, z, pop, aliases] = f;
    if (!B36.test(la) || !B36.test(lo) || !/^[0-9a-z]*$/.test(z) || !/^[0-9a-z]+$/.test(pop)) continue;
    const lat = deg(la),
      lon = deg(lo);
    const tz = z ? zones[parseInt(z, 36)] : regionTz;
    if (!name || !cc || !tz || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    const keys = [...new Set([name, ascii, ...(aliases ? aliases.split("|") : [])].filter(Boolean).map(fold))];
    out.push({ name, region, country: countries.get(cc) ?? cc, countryCode: cc, lat, lon, tz, population: parseInt(pop, 36) || 0, keys });
  }
  return out;
}

/** "Skopje, Skopje, North Macedonia" reads oddly; the region is left out when it repeats the name. */
export function placeLabel(p: Pick<Place, "name" | "region" | "country">): string {
  const parts = [p.name];
  if (p.region && fold(p.region) !== fold(p.name)) parts.push(p.region);
  parts.push(p.country);
  return parts.join(", ");
}

/**
 * Prefix search on the name, ASCII name or alias. Input after a comma narrows
 * by region or country ("London, Canada", "Paris, FR"). Exact name matches come
 * first, then larger places.
 */
export function searchPlaces(places: readonly Place[], query: string, limit = 8): Place[] {
  const [head, ...rest] = query.split(",");
  const q = fold(head ?? "");
  if (!q) return [];
  const quals = rest.map(fold).filter(Boolean);
  const hits: { p: Place; exact: boolean }[] = [];
  for (const p of places) {
    let match = false,
      exact = false;
    for (const k of p.keys) {
      if (k.startsWith(q)) {
        match = true;
        if (k === q) exact = true;
      }
    }
    if (!match) continue;
    if (quals.length) {
      const r = fold(p.region),
        c = fold(p.country),
        code = p.countryCode.toLowerCase();
      if (!quals.every((x) => x === code || r.startsWith(x) || c.startsWith(x))) continue;
    }
    hits.push({ p, exact });
  }
  hits.sort((a, b) => Number(b.exact) - Number(a.exact) || b.p.population - a.p.population || a.p.name.localeCompare(b.p.name));
  return hits.slice(0, limit).map((h) => h.p);
}
