import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 240, height: 140 } });
await p.goto("http://localhost:5197/?lat=-32.26977&lon=-61.90061&calidad=baja&policia=0&trafico=0", { waitUntil: "commit" });
await p.waitForFunction(() => !!(globalThis.__world && !__world.pending.size && document.querySelector("#coords")?.textContent), undefined, { timeout: 90000 }).catch(() => {});
console.log(await p.evaluate(() => { const o = []; for (const t of __world.tiles.values()) for (const s of t.roads || []) { const d = Math.min(Math.hypot(s[0] - __car.x, s[1] - __car.z), Math.hypot(s[2] - __car.x, s[3] - __car.z)); if (d < 45) o.push([d.toFixed(0), s[5], s.name, "ancho " + s[4].toFixed(1), "tierra " + !!s.dirt, "mano " + (s.oneway || 0), s.surface, s.slice(0, 4).map((v) => v.toFixed(0)).join(",")].join(" ")); } return o.join("\n"); }));
await b.close();
