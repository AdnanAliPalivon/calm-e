// Renders public/icon.svg to the PNG sizes iOS and Android need.
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
const svg = readFileSync("public/icon.svg", "utf8");
const b = await chromium.launch();
const p = await b.newPage();
for (const [name, size, pad] of [["apple-touch-icon.png", 180, 0], ["icon-192.png", 192, 0], ["icon-512.png", 512, 0], ["icon-512-maskable.png", 512, 0.1]]) {
  await p.setViewportSize({ width: size, height: size });
  const inner = size * (1 - pad * 2);
  await p.setContent(`<body style="margin:0;background:#e3ebe4;display:grid;place-items:center;width:${size}px;height:${size}px">${svg.replace("<svg ", `<svg width="${inner}" height="${inner}" `).replace(pad ? 'rx="112"' : "§", 'rx="0"')}</body>`);
  await p.screenshot({ path: `public/${name}`, omitBackground: false });
}
await b.close();
console.log("icons ok");
