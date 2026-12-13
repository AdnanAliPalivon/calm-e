/**
 * Follow the iPhone's Text Size setting (Settings › Display & Brightness ›
 * Text Size). Safari exposes it through the -apple-system-body font, whose
 * default is 17px. Pages and sheets are scaled to match, up to 130%.
 * Elsewhere the font is unknown and nothing changes.
 */
export function textScale(probe: (font: string) => number): number {
  const px = probe("-apple-system-body");
  if (!px || !Number.isFinite(px)) return 1;
  return Math.round(Math.min(1.3, Math.max(1, px / 17)) * 100) / 100;
}

export function followTextSize() {
  const probe = (font: string) => {
    const el = document.createElement("span");
    el.style.font = font;
    if (!el.style.font) return 0; // not an Apple browser
    document.body.appendChild(el);
    const px = parseFloat(getComputedStyle(el).fontSize);
    el.remove();
    return px;
  };
  const apply = () => document.documentElement.style.setProperty("--ts", String(textScale(probe)));
  apply();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) apply(); });
}
