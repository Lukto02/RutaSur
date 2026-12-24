// Plano visto de arriba (sin dibujar en 3D): calzadas, vereda, casas (celeste OSM, naranja relleno, verde villa, gris el resto; borde grueso si se encima), rejas rojas, lotes violetas.
//   PUERTO=5210 node survey/edificios-plano.mjs carpeta nombre,lat,lon[,radio=80] ...
import { chromium } from "playwright"; import { mkdirSync, writeFileSync } from "node:fs";
const [dir, ...L] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const uno = async (l) => {
  const [n, lat, lon, R = 80] = l.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&policia=0&trafico=0${process.env.EXTRA || ""}`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world && !__world.pending.size, undefined, { timeout: 90000 }).catch(() => console.log(n, "sin terminar")); await p.waitForTimeout(4000);
  const u = await p.evaluate(([la, lo, R]) => {
    const W = __world, m = Math.cos((la * Math.PI) / 180) * 111320, c = document.createElement("canvas"), k = 1000 / (2 * R); c.width = c.height = 1000; const g = c.getContext("2d"); g.fillStyle = "#e9e4d4"; g.fillRect(0, 0, 1000, 1000);
    let cx = 0, cz = 0; for (let i = 0; i < 6; i++) { const [a, o] = W.ll(cx, cz); cz += (a - la) * 111320; cx += (lo - o) * m; }
    const X = (x) => (x - cx + R) * k, Z = (z) => (z - cz + R) * k, T = [...W.tiles.values()].filter((t) => t.roads);
    for (const [ex, col] of [[6, "#d5cfc2"], [0, "#8b8b8b"]]) for (const t of T) for (const r of t.roads) { g.strokeStyle = r[5] === "service" ? "#aaa" : col; g.lineCap = "round"; g.lineWidth = (r[4] + (r[5] === "service" ? 0 : ex)) * k; g.beginPath(); g.moveTo(X(r[0]), Z(r[1])); g.lineTo(X(r[2]), Z(r[3])); g.stroke(); }
    const pol = (v) => { g.beginPath(); v.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.closePath(); };
    for (const t of T) for (const c of t.neighborhood?.cells.values() || []) { for (const h of c.houses) { if (Math.abs(h.x - cx) > R + 60 || Math.abs(h.z - cz) > R + 60) continue; pol(h.vertices); g.fillStyle = h.villa ? "#7fbf7f99" : h.relleno ? "#f0a35099" : h.osm ? "#7fb5e699" : "#9a9a9a99"; g.fill(); g.strokeStyle = "#222"; g.lineWidth = 1; g.stroke(); g.fillStyle = "#000"; g.font = "11px sans-serif"; g.fillText(h.h.toFixed(0), X(h.x) - 5, Z(h.z) + 4); }
      for (const l of c.lotes || []) { pol(l.p); g.fillStyle = "#a060d055"; g.fill(); } }
    for (const t of T) for (const c of t.barrio?.cells.values() || []) for (const e of c.edges || []) if (e[4] >= 0.09 && e[4] <= 0.13 && !e[5]) { g.strokeStyle = "#e00000"; g.lineWidth = 3; g.beginPath(); g.moveTo(X(e[0]), Z(e[1])); g.lineTo(X(e[2]), Z(e[3])); g.stroke(); }
    return c.toDataURL("image/png");
  }, [+lat, +lon, +R]);
  writeFileSync(`${dir}/plano-${n}.png`, Buffer.from(u.split(",")[1], "base64")); console.log(n); await p.close();
};
for (let i = 0; i < L.length; i += 2) await Promise.all(L.slice(i, i + 2).map(uno));
await b.close(); process.exit();
