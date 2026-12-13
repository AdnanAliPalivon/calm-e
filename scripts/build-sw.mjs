// Writes dist/sw.js: precaches every built file so Calm-e opens offline.
import { readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { createHash } from "node:crypto";

const dist = "dist";
const files = [];
const walk = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(relative(dist, p)); });
walk(dist);
const list = files.filter((f) => f !== "sw.js" && !f.endsWith(".map") && !f.startsWith("splash/")).sort();
const hash = createHash("sha256").update(list.join("|") + list.map((f) => statSync(join(dist, f)).size).join(",")).digest("hex").slice(0, 12);
const sw = `const CACHE = "calme-${hash}";
const FILES = ${JSON.stringify(["./", ...list.map((f) => "./" + f)])};
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request).catch(() => caches.match("./"))));
});
`;
writeFileSync(join(dist, "sw.js"), sw);
console.log(`sw.js: ${list.length} files, cache ${hash}`);
