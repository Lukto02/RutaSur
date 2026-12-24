// Las manos del juego contra OpenStreetMap, y el GPS sobre esas calles: 300 viajes al azar por zona, ninguno de contramano ni con un giro prohibido
// (survey/osm-giros.py). Los giros se controlan contra los puntos de OSM y no con las reglas ya puestas en el grafo.
//    python -P survey/osm-manos.py survey/cache/osm/argentina-latest.osm.pbf survey/cache/osm-manos.json   (una vez)
//    node survey/manos.mjs [zonas]        (SIN=n: detalle de n viajes sin camino; GIROS=n: de n giros prohibidos; CAMINO=archivo:
//    otra versión de camino.js, para comparar)
import { readFileSync } from "node:fs";
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
import { Graph } from "../src/transito/city.js";
import { WIDTHS, carriageway } from "../src/calles/carriageway.js";
import { girosDe, lector } from "../src/calles/giros.js";
// Los pasos bajo nivel, como el juego (RAIZ: otra copia del proyecto, para probar antes de volcar).
const raiz = process.env.RAIZ ? `file:///${process.env.RAIZ}/` : new URL("../", import.meta.url).href, disco = process.env.RAIZ || ".";
const { admitidos, partir, marcar } = await import(raiz + "src/calles/bajonivel.js"), { osmDetails } = await import(raiz + "src/mapa/osm-details.js");
const red = globalThis.fetch;
globalThis.fetch = (u, o) => typeof u === "string" && u.startsWith("/osm/") ? Promise.resolve({ ok: true, json: async () => leer(`${disco}/public${u}`) }) : red(u, o);
const { camino } = await import(process.env.CAMINO ? new URL(process.env.CAMINO, `file:///${process.cwd()}/`).href : "../src/transito/camino.js");
const leer = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return null; } };
lector.leer = (key) => leer(`public/osm-giros/${key}.json`);
const osm = JSON.parse(readFileSync("survey/cache/osm-manos.json", "utf8")), N = 16384;
const plantilla = (await (await fetch("https://tiles.openfreemap.org/planet")).json()).tiles[0];
const elegidas = process.argv.slice(2);
for (const [zona, vias] of Object.entries(osm)) {
  if (elegidas.length && !elegidas.includes(zona)) continue;
  const lat0 = vias.reduce((s, w) => s + w.p[0][0], 0) / vias.length, lon0 = vias.reduce((s, w) => s + w.p[0][1], 0) / vias.length;
  const wx = (lon) => ((lon + 180) / 360) * N, wz = (lat) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N,
    S = (40075016.686 * Math.cos((lat0 * Math.PI) / 180)) / N, x0 = wx(lon0), z0 = wz(lat0), ci = Math.floor(x0), cj = Math.floor(z0);
  const tiles = [];
  await Promise.all([-1, 0, 1].flatMap((a) => [-1, 0, 1].map(async (b) => {
    const buf = await (await fetch(plantilla.replace("{z}", 14).replace("{x}", ci + a).replace("{y}", cj + b))).arrayBuffer(),
      l = new VectorTile(new Pbf(new Uint8Array(buf))).layers.transportation, roads = [];
    const { bajos } = await osmDetails(ci + a, cj + b, (fi, fj) => [(fi - x0) * S, (fj - z0) * S]);
    for (let n = 0; n < (l?.length || 0); n++) {
      const f = l.feature(n), p = f.properties;
      if (!WIDTHS[p.class] || f.type !== 2) continue;
      let caminos = f.loadGeometry().map((path) => path.map((v) => [(ci + a + v.x / l.extent - x0) * S, (cj + b + v.y / l.extent - z0) * S]));
      if (p.brunnel === "tunnel") caminos = caminos.flatMap((q) => admitidos(q, bajos));
      if (p.brunnel !== "bridge") caminos = caminos.map((q) => partir(q, bajos));
      for (const path of caminos) for (let k = 1; k < path.length; k++) {
        const q = path[k - 1], r = path[k];
        if (Math.hypot(r[0] - q[0], r[1] - q[1]) < 0.1) continue;
        const o = Object.assign([...q, ...r, 0, p.class, Math.min(q[0], r[0]), Math.max(q[0], r[0]), Math.min(q[1], r[1]), Math.max(q[1], r[1])], { ramp: !!p.ramp, oneway: p.oneway === 1 ? 1 : p.oneway === -1 ? -1 : 0, bridge: p.brunnel === "bridge" ? 1 : 0 });
        o[4] = carriageway(p.class, o.oneway, o.ramp, 0).width;
        roads.push(o);
      }
    }
    for (const r of roads) r.lengthM = Math.hypot(r[2] - r[0], r[3] - r[1]);
    marcar(roads, bajos);
    // Semáforos, como los reparte signals.js.
    const d = leer(`public/osm/${(ci + a) >> 3}-${(cj + b) >> 3}.json`)?.s || [], signals = [];
    for (let n = 0; n < d.length; n += 2) {
      const px = (((ci + a) >> 3) * 8 + (d[n] * 8) / 65536 - x0) * S, pz = (((cj + b) >> 3) * 8 + (d[n + 1] * 8) / 65536 - z0) * S, approaches = [];
      for (const s of roads) {
        if (s[5] === "motorway" || s.bridge || Math.hypot(s[2] - s[0], s[3] - s[1]) < 4) continue;
        for (const [ex, ez, va] of [[s[2], s[3], s.oneway !== -1], [s[0], s[1], s.oneway !== 1]]) if (va && Math.hypot(ex - px, ez - pz) < 14) approaches.push({ ex, ez, road: s, group: 0, back: 5 });
      }
      if (approaches.length) signals.push({ x: px, z: pz, offset: 0, approaches });
    }
    tiles.push({ key: ci + a + "," + (cj + b), signals, roads, mx: (ci + a + 0.5 - x0) * S, mz: (cj + b + 0.5 - z0) * S, X: (ci + a - x0) * S, Z: (cj + b - z0) * S });
  })));
  tiles.sort((p, q) => (p.key < q.key ? -1 : 1)); // llegan en cualquier orden y los viajes salían distintos cada vez
  // Cada tramo de OSM contra el del juego que tiene encima.
  const todas = tiles.flatMap((t) => t.roads), c = { bien: 0, "falta la mano": 0, "mano de más": 0, "al revés": 0, "sin calle": 0 }, malas = [];
  for (const w of vias) for (let k = 1; k < w.p.length; k++) {
    const [a, b] = [w.p[k - 1], w.p[k]].map(([la, lo]) => [(wx(lo) - x0) * S, (wz(la) - z0) * S]), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 15) continue;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    let best = null, bd = 2.5;
    for (const r of todas) {
      if (mx < r[6] - 3 || mx > r[7] + 3 || mz < r[8] - 3 || mz > r[9] + 3) continue;
      const dx = r[2] - r[0], dz = r[3] - r[1], l = Math.hypot(dx, dz), t = Math.max(0, Math.min(1, ((mx - r[0]) * dx + (mz - r[1]) * dz) / l / l)), d = Math.hypot(r[0] + dx * t - mx, r[1] + dz * t - mz), s = (dx * ux + dz * uz) / l;
      if (Math.abs(s) > 0.95 && d < bd) [best, bd] = [{ r, s: Math.sign(s) }, d];
    }
    const que = !best ? "sin calle" : (() => { const j = best.r.oneway * best.s; return j === w.o ? "bien" : !j ? "falta la mano" : !w.o ? "mano de más" : "al revés"; })();
    c[que]++;
    if (que !== "bien" && que !== "sin calle") malas.push(`${que}: ${w.n || w.k} ${((w.p[k - 1][0] + w.p[k][0]) / 2).toFixed(5)},${((w.p[k - 1][1] + w.p[k][1]) / 2).toFixed(5)}`);
  }
  // El GPS.
  const g = new Graph(); g.build(tiles, S);
  const veda = [];
  for (const t of tiles) {
    const [i, j] = t.key.split(",").map(Number), r = await girosDe(i, j, (fi, fj) => [(fi - x0) * S, (fj - z0) * S]);
    g.giros.poner(t, r);
    veda.push(...r.filter((q) => q.clave === "g"));
  }
  g.giros.paso();
  // ¿El camino hace este giro? Con el camino cada 3 m: pasa por el punto de antes y al rato por el de después, yendo para ese lado.
  const viola = (r) => {
    const s = [];
    for (const { e, dir } of r.tramos) for (let t = 1.5; t < e.len; t += 3) { const k = dir > 0 ? t : e.len - t; s.push([e.ax + e.ux * k, e.az + e.uz * k, e.ux * dir, e.uz * dir, s.length ? s.at(-1)[4] + 3 : 0]); }
    const pasa = (p, q, ux, uz, d = 2.5) => Math.hypot(p[0] - q[0], p[1] - q[1]) < d && p[2] * ux + p[3] * uz > 0.86, llega = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 3;
    return veda.filter(({ que, p }) => {
      const [a, n, z] = [p[0], p[1], p.at(-1)], m = p.at(-2), u = (f, t) => { const l = Math.hypot(t[0] - f[0], t[1] - f[1]) || 1; return [(t[0] - f[0]) / l, (t[1] - f[1]) / l]; }, ua = u(a, n), uz = u(m, z), L = 45 + p.slice(1).reduce((x, q, k) => x + Math.hypot(q[0] - p[k][0], q[1] - p[k][1]), 0);
      if (Math.hypot(a[0], a[1]) > S * 3) return false;
      for (let i = 0; i < s.length; i++) if (pasa(s[i], a, ...ua)) {
        // Derecho hasta la esquina (el que se fue antes por un atajo no la dobla), y de ahí.
        const directo = Math.hypot(a[0] - n[0], a[1] - n[1]) * 1.2 + 5, c = s.findIndex((q, k) => k > i && s[k][4] - s[i][4] < directo && llega(q, n));
        if (c < 0) continue;
        const luego = []; for (let k = c; k < s.length && s[k][4] - s[i][4] < L; k++) luego.push(s[k]);
        const fue = luego.some((q) => pasa(q, z, ...uz, que === 1 ? 2.5 : 5)) && p.slice(1, -1).every((v) => luego.some((q) => Math.hypot(q[0] - v[0], q[1] - v[1]) < 5));
        if (que === 1 && fue) return true;
        // Obligado por un nudo: salió de la esquina por otro lado (en las que pasan por una calle, se puede no entrar en ella).
        if (que === 2 && p.length === 3 && !fue && luego.length * 3 > 30) return true;
      }
      return false;
    });
  };
  const arcos = [...g.edges.values()].filter((e) => e.kind !== "service" && Math.hypot(e.ax, e.az) < S * 1.2);
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  let giros = 0, obliga = 0, izq = 0, sin = 0, contra = 0, u = 0, ms = 0, peor = 0, largo = 0, recto = 0;
  for (let k = 0; k < 300; k++) {
    const e = arcos[Math.floor(rnd() * arcos.length)], o = arcos[Math.floor(rnd() * arcos.length)], d = e.oneway || (rnd() < 0.5 ? 1 : -1), t0 = performance.now();
    const r = camino(g, (e.ax + e.bx) / 2, (e.az + e.bz) / 2, Math.atan2(e.ux * d, -e.uz * d), (o.ax + o.bx) / 2, (o.az + o.bz) / 2), t = performance.now() - t0;
    ms += t; peor = Math.max(peor, t);
    if (!r) { sin++; if (process.env.SIN && sin <= +process.env.SIN) { const n = (c, f) => { const v = new Set([c]), q = [c]; while (q.length && v.size < 400) { const e = q.pop(); for (const d of [1, -1]) { if (e.oneway && e.oneway !== d) continue; const m = (d > 0) === f ? e.b : e.a; for (const w of m.edges) if (!v.has(w) && (!w.oneway || (w.oneway > 0 ? w.a : w.b) === (f ? m : (w.oneway > 0 ? w.a : null)) || (!f && (w.oneway > 0 ? w.b : w.a) === m))) { v.add(w); q.push(w); } } } return v.size; }; const ll = (e) => [lat0 - ((e.az + e.bz) / 2 / S) * (360 / N) * Math.cos((lat0 * Math.PI) / 180), lon0 + ((e.ax + e.bx) / 2 / S) * (360 / N)].map((v) => v.toFixed(5)).join(); console.log("   sin camino", e.kind, ll(e), "sale a", n(e, true), "->", o.kind, ll(o), "llegan", n(o, false)); } continue; }
    obliga += r.prohibidos > 0; izq += r.reglas > 0;
    const v = viola(r);
    giros += v.length > 0;
    if (v.length && giros <= +process.env.GIROS) console.log("   giro", v.map((q) => `${q.que} ${q.p.map((c) => c.map((x) => x.toFixed(0))).join(" ; ")} puesto ${!!q.sacar}`).join(" | "), "no pudo evitar", r.prohibidos);
    contra += r.tramos.some((q) => q.e.oneway && q.e.oneway !== q.dir);
    u += r.tramos.some((q, i) => i && q.e === r.tramos[i - 1].e);
    for (let i = 1; i < r.puntos.length; i++) largo += Math.hypot(r.puntos[i][0] - r.puntos[i - 1][0], r.puntos[i][1] - r.puntos[i - 1][1]);
    recto += Math.hypot(e.ax - o.ax, e.az - o.az);
  }
  console.log(zona.padEnd(13), JSON.stringify(c), `GPS: contramano ${contra}, giros prohibidos ${giros} (sin otra forma ${obliga}), izquierda en semáforo sin otra forma ${izq}, sin camino ${sin}, vueltas en U ${u}, ${(largo / recto).toFixed(2)}x la recta, ${(ms / 300).toFixed(1)} ms (peor ${peor.toFixed(0)}), arcos ${g.edges.size}, giros ubicados ${g.giros.cuenta.g}, flechas ${g.giros.cuenta.c}, carteles ${g.giros.cuenta.s}`);
  if (malas.length) console.log("   " + malas.slice(0, 5).join("\n   "));
}
