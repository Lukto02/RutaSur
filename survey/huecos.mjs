// Huecos del terreno: dónde la altura no es un número y qué lo rodea.  PUERTO=5245 node survey/huecos.mjs lat lon
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), [la, lo] = process.argv.slice(2);
const p = await b.newPage({ viewport: { width: 240, height: 140 } });
await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); v.compileAsync = async (o) => o; } }); });
p.on("console", (m) => /mal[ao]/.test(m.text()) && console.log(m.text().slice(0, 700)));
await p.goto(`http://localhost:${process.env.PUERTO || 5245}/?lat=${la}&lon=${lo}&calidad=alta&hora=14&policia=0`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && __world.tile(__car.x, __car.z)?.cover, undefined, { timeout: 110000 });
await p.waitForTimeout(5000);
console.log(JSON.stringify(await p.evaluate(() => __world && [...__world.tiles].map(([k, t]) => {
  const X = t.X, Z = t.Z, S = __world.size; let n = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let x = X + 2; x < X + S; x += 5) for (let z = Z + 2; z < Z + S; z += 5) if (!Number.isFinite(t.height(x, z))) { n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  if (!n) return k + " ok";
  const T = t.terrain, campos = {};
  for (const [q, v] of Object.entries(T || {})) if (v?.length && typeof v[0] === "number") { let m = 0; for (const e of v) if (!Number.isFinite(e)) m++; if (m) campos[q] = m + "/" + v.length; }
  const mal = []; for (let x = X + 2; x < X + S && mal.length < 3; x += 25) for (let z = Z + 2; z < Z + S && mal.length < 3; z += 25) if (!Number.isFinite(t.height(x, z))) mal.push([x, z]);
  const prueba = mal.map(([x, z]) => { const o = { en: __world.ll(x, z) }; for (const f of ["raw", "base", "ref", "shiftAt", "at", "ground"]) try { const v = typeof T[f] === "function" ? T[f](x, z) : null; o[f] = String(v?.length ? [...v] : v); } catch (e) { o[f] = "E " + e.message; } o.lista = T.candidates(x, z)?.length; return o; });
  const nudos = JSON.stringify(T.climbs)?.slice(0, 600), raros = []; for (const s of T.segs || []) for (const [q, v] of Object.entries(s)) if (typeof v === "number" && !Number.isFinite(v)) raros.push(q);
  return { prueba, nudos, raros: raros.slice(0, 20), nr: raros.length, seg: JSON.stringify((T.segs || []).find((s) => Object.values(s).some((v) => Number.isNaN(v))))?.slice(0, 500), n, caja: [x0 - X, x1 - X, z0 - Z, z1 - Z].map(Math.round), centro: __world.ll((x0 + x1) / 2, (z0 + z1) / 2), campos, claves: Object.keys(T || {}).join(), calles: t.roads.filter((r) => [r.start, r.end, r.kA, r.kB, r.base?.[0]].some((v) => v !== undefined && !Number.isFinite(v))).slice(0, 4).map((r) => [r[5], r.name, r.start, r.end, r.kA, r.kB, r.lengthM, r.bridge]) };
})), null, 1));
await b.close();
