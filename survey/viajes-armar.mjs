// Arma public/viajes/<id>.json: el trazado de cada viaje de viajes.js por las calles que usa el juego.
//   node survey/viajes-armar.mjs [id ...]
// 1. OSRM (router.project-osrm.org, sobre OpenStreetMap) da por dónde se va, sólo para saber qué teselas mirar.
// 2. El camino se busca de vuelta con camino.js en el grafo de city.js armado con las teselas del juego: respeta manos y no puede pasar
//    por una calle que en el juego no está (los túneles largos, por ejemplo).
// 3. Se simplifica a 4 m y se anota a cuántos metros cae cada parada. Las horas: a 80 km/h de promedio en la ruta (menos en las calles menores), menos en las curvas
//    (0,2 g de costado) y en los pueblos.
import fs from "node:fs";
import { Graph } from "../src/transito/city.js";
import { camino, ubicar } from "../src/transito/camino.js";
import { VIAJES, Trazado, codificar, metros } from "../src/viajes/viajes.js";
import { bajar, coser, fx, fy, Mundo } from "./viajes-red.mjs";

const SAL = process.env.SALIDA || new URL("../public/viajes", import.meta.url).pathname.replace(/^\/(\w:)/, "$1");
fs.mkdirSync(SAL, { recursive: true });
const pide = process.argv.slice(2);
const osrm = async (pts) => {
  const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${pts.map(([a, b]) => b + "," + a).join(";")}?overview=full&geometries=geojson`, { headers: { "User-Agent": "Mozilla/5.0" } }).then((r) => r.json());
  return r.routes[0].geometry.coordinates.map(([a, b]) => [b, a]);
};
function simplifica(p, tol) {
  const keep = new Uint8Array(p.length),
    pila = [[0, p.length - 1]];
  keep[0] = keep[p.length - 1] = 1;
  while (pila.length) {
    const [a, b] = pila.pop(),
      [ax, az] = p[a],
      dx = p[b][0] - ax,
      dz = p[b][1] - az,
      L = dx * dx + dz * dz;
    let peor = 0,
      cual = -1;
    for (let i = a + 1; i < b; i++) {
      const t = L ? Math.max(0, Math.min(1, ((p[i][0] - ax) * dx + (p[i][1] - az) * dz) / L)) : 0,
        d = Math.hypot(p[i][0] - ax - dx * t, p[i][1] - az - dz * t);
      if (d > peor) (peor = d), (cual = i);
    }
    if (peor > tol) (keep[cual] = 1), pila.push([a, cual], [cual, b]);
  }
  return p.filter((_, i) => keep[i]);
}
for (const v of VIAJES) {
  if (pide.length && !pide.includes(v.id)) continue;
  const t0 = Date.now(),
    P = v.paradas.map((s) => [s.lat, s.lon]);
  // Puntos por donde pasar: `pasa` (número de parada o [lat, lon]) o, si no hay, la primera parada y la última.
  const pasa = v.pasa ? v.pasa.map((q) => (typeof q === "number" ? P[q] : q)) : [P[0], P.at(-1)];
  const guia = [];
  for (let i = 1; i < pasa.length; i++) {
    // Un tramo que OSRM no sabe hacer derecho (una obra): la recta, que igual sirve para elegir teselas.
    let r = await osrm([pasa[i - 1], pasa[i]]);
    const largo = r.reduce((s, q, k) => s + (k ? metros(r[k - 1], q) : 0), 0);
    if (v.pasa && largo > 2.2 * metros(pasa[i - 1], pasa[i])) (console.log("  OSRM da un rodeo de", (largo / 1000).toFixed(0), "km en el tramo", i, "- se usa la recta")), (guia.recta = true), (r = Array.from({ length: 60 }, (_, k) => pasa[i - 1].map((q, m) => q + ((pasa[i][m] - q) * k) / 59)));
    guia.push(...r);
    await new Promise((r) => setTimeout(r, 1200));
  }
  // Con un tramo recto, una franja más ancha.
  const claves = new Set(),
    M = guia.recta ? 1 : 0.2;
  for (let i = 1; i < guia.length; i++)
    for (let k = 0; k <= 1; k += 0.1) {
      const u = fx(guia[i - 1][1] + (guia[i][1] - guia[i - 1][1]) * k),
        w = fy(guia[i - 1][0] + (guia[i][0] - guia[i - 1][0]) * k);
      for (const a of [-M, 0, M]) for (const b of [-M, 0, M]) claves.add(Math.floor(u + a) + "-" + Math.floor(w + b));
    }
  await bajar(claves);
  const m = new Mundo(...P[0]),
    g = new Graph();
  m.conTuneles = true; // los que pasa el viaje se listan abajo
  for (const k of claves) m.pon(k);
  g.build([...m.tiles.values()], m.size);
  for (const [n, q] of coser(m, g)) {
    // En dos tramos, por un punto al costado: cutTile descarta los de menos de medio metro. En la tesela de la calle a la que llega,
    // para que la parta en ese lugar.
    const px = (n.x + q.x) / 2 + 1,
      pz = (n.z + q.z) / 2 + 1,
      sigue = [q.x + (q.x - px) * 0.2, q.z + (q.z - pz) * 0.2];
    for (const [x, z, u, v] of [[n.x, n.z, px, pz], [px, pz, q.nudo ? q.x : sigue[0], q.nudo ? q.z : sigue[1]]])
      q.e.tile.roads.push(Object.assign([x, z, u, v, 8, q.e.kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)], { oneway: 0, bridge: 0, lanes: 2, cosido: true }));
  }
  const g2 = new Graph();
  g2.build([...m.tiles.values()], m.size);
  Object.assign(g, g2);
  const puntos = [];
  let ok = true;
  for (let i = 1; i < pasa.length; i++) {
    const a = puntos.length ? puntos.at(-1) : m.xz(...pasa[i - 1]),
      b = m.xz(...pasa[i]),
      antes = puntos.at(-2),
      h = antes ? Math.atan2(a[0] - antes[0], -(a[1] - antes[1])) : undefined,
      c = camino(g, a[0], a[1], h, b[0], b[1], { limite: 5e6, cerca: 400, desde: ubicar(g, a[0], a[1], h, 40) || ubicar(g, a[0], a[1], h, 400) });
    if (!c?.llega) {
      if (process.env.VER) {
        // Hasta dónde se llega: todo lo alcanzable, y lo más cerca de la guía que falta.
        const s = ubicar(g, a[0], a[1], undefined, 400),
          nod = new Set([s.e.a, s.e.b]),
          cola = [...nod];
        while (cola.length) { const n = cola.pop(); for (const e of n.edges) for (const o of e.oneway > 0 ? (e.a === n ? [e.b] : []) : e.oneway < 0 ? (e.b === n ? [e.a] : []) : [e.a, e.b]) if (!nod.has(o)) nod.add(o), cola.push(o); }
        const lista = [...nod];
        for (const [k, q] of guia.entries()) {
          const [x, z] = m.xz(...q);
          if (!lista.some((n) => Math.hypot(n.x - x, n.z - z) < 900)) { console.log("  no se llega a", q.map((v) => v.toFixed(5)).join(), "punto", k, "de", guia.length); break; }
          let d = 1e9; for (const n of lista) d = Math.min(d, Math.hypot(n.x - x, n.z - z));
          if (d < 60) globalThis.ult = q;
        }
        console.log("  último alcanzado", globalThis.ult?.map((v) => v.toFixed(5)).join());
      }
      const fin = c?.puntos.at(-1);
      console.log(v.id, "NO LLEGA en el tramo", i, fin ? "se corta en " + m.ll(...fin).map((q) => q.toFixed(5)) + " (" + (Math.hypot(fin[0] - b[0], fin[1] - b[1]) / 1000).toFixed(1) + " km antes)" : "");
      ok = false;
      break;
    }
    puntos.push(...(puntos.length ? c.puntos.slice(1) : c.puntos));
    (c.tramos || []).forEach((t) => ((t.e.seg.usado = true), (m.usa ??= []).push(t.e)));
  }
  if (!ok) continue;
  const fino = puntos.map((q) => m.ll(...q)),
    s = simplifica(puntos, 4).map((q) => m.ll(...q)),
    linea = codificar(s),
    T = new Trazado({ linea, paradas: [], horas: 0 });
  let desde = 0;
  const paradas = v.paradas.map((q, i) => {
    const r = i === 0 ? { k: 0, d: metros(s[0], P[0]) } : i === v.paradas.length - 1 ? { k: T.largo, d: metros(s.at(-1), P[i]) } : T.busca(q.lat, q.lon, desde);
    desde = r.k;
    return { k: Math.round(r.k), d: Math.round(r.d) };
  });
  // Cuánto se tarda.
  let seg = 0;
  const TOPE = { motorway: 105, trunk: 80, primary: 80, secondary: 65, tertiary: 50, minor: 32, service: 20, track: 25 };
  for (const e of m.usa) {
    const urbano = e.kind === "minor" || !e.rural;
    seg += e.len / ((urbano ? Math.min(40, TOPE[e.kind] || 40) : e.seg.surface === "unpaved" ? 50 : TOPE[e.kind] || 60) / 3.6);
  }
  // Curvas: lo que se pierde por debajo de 80 km/h, con el radio medido cada 60 m.
  const real = new Trazado({ linea: codificar(fino), paradas: [], horas: 0 });
  for (let k = 60; k < real.largo - 60; k += 60) {
    const a = real.en(k - 30).h,
      b = real.en(k + 30).h,
      giro = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
    if (giro > 0.15) seg += Math.max(0, 60 / Math.max(4, Math.sqrt((0.2 * 9.81 * 60) / giro)) - 60 / 22);
  }
  const clases = {};
  for (const e of m.usa) clases[e.kind + (e.seg.surface === "unpaved" ? " (ripio)" : "")] = (clases[e.kind + (e.seg.surface === "unpaved" ? " (ripio)" : "")] || 0) + e.len / 1000;
  const ripio = m.usa.reduce((t, e) => t + (e.seg.surface === "unpaved" ? e.len : 0), 0) / m.usa.reduce((t, e) => t + e.len, 0);
  fs.writeFileSync(`${SAL}/${v.id}.json`, JSON.stringify({ km: Math.round(T.largo / 1000), horas: +(seg / 3600).toFixed(2), ripio: +ripio.toFixed(2), paradas: paradas.map((q) => q.k), linea }));
  console.log(`${v.id}: ${(T.largo / 1000).toFixed(1)} km, ${(seg / 3600).toFixed(2)} h, ${s.length} puntos, ${(linea.length / 1024).toFixed(0)} KB, ${claves.size} teselas, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  const tun = (m.tuneles || []).map((q) => ({ ...q, ...T.busca(...m.ll(q.x, q.z)) })).filter((q) => q.d < 8 && q.l > 1).sort((a, b) => a.k - b.k);
  if (tun.length) console.log("    túneles en el mapa base:", tun.map((q) => `km ${(q.k / 1000).toFixed(2)} ${q.l.toFixed(0)} m`).join(", "));
  const cos = m.usa.filter((e) => e.seg.cosido);
  if (cos.length) console.log("    puntas cosidas:", cos.map((e) => `${e.len.toFixed(1)} m en ${m.ll(e.ax, e.az).map((q) => q.toFixed(5))}`).join(", "));
  console.log("   ", Object.entries(clases).sort((a, b) => b[1] - a[1]).map(([k, q]) => k + " " + q.toFixed(1)).join(", "));
  console.log("   ", v.paradas.map((q, i) => `${q.nombre} km ${(paradas[i].k / 1000).toFixed(1)}${paradas[i].d > 60 ? " (a " + paradas[i].d + " m)" : ""}`).join(" · "));
}
