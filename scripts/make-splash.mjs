// Draws the home-screen launch images (apple-touch-startup-image), one per iPhone size.
// Run once after changing the icon: node scripts/make-splash.mjs
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";

// [css width, css height, pixel ratio]
export const SIZES = [[320, 568, 2], [375, 667, 2], [414, 736, 3], [375, 812, 3], [414, 896, 2], [414, 896, 3], [360, 780, 3], [390, 844, 3], [428, 926, 3], [393, 852, 3], [430, 932, 3], [402, 874, 3], [440, 956, 3]];
const icon = readFileSync("public/icon.svg", "utf8");
const b = await chromium.launch();
const links = [];
for (const [w, h, r] of SIZES) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: r });
  await p.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:#faf3e1;font:700 34px ui-serif,Georgia,serif;color:#2a2112"><div style="display:grid;justify-items:center;gap:18px"><div style="width:112px;height:112px;border-radius:26px;overflow:hidden;box-shadow:0 12px 32px -14px rgba(90,60,0,.45)">${icon.replace("<svg", '<svg width="112" height="112"')}</div>Calm-e</div></body>`);
  const name = `splash/${w * r}x${h * r}.png`;
  await p.screenshot({ path: `public/${name}` });
  links.push(`    <link rel="apple-touch-startup-image" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)" href="./${name}" />`);
  await p.close();
}
await b.close();
const html = readFileSync("index.html", "utf8").replace(/\n    <link rel="apple-touch-startup-image"[^\n]*/g, "");
writeFileSync("index.html", html.replace('    <title>Calm-e</title>', links.join("\n") + "\n    <title>Calm-e</title>"));
console.log(`${SIZES.length} launch images`);
