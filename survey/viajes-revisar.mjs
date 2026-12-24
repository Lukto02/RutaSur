// Recorre los viajes en node, sin navegador: el auto va por el trazado con el GPS de siempre (gps.js) y la guía de viajes.js, y con las
// calles que tendría cargadas el juego alrededor. Se fija que el trazado vaya por calles (hasta 12 m del eje), a favor de la mano, que
// el GPS mande por el mismo lado y nunca de contramano, y que cada parada se anuncie una vez y en orden.
//   node survey/viajes-revisar.mjs [id ...]
import fs from "node:fs";
import { Graph } from "../src/transito/city.js";
import { Gps } from "../src/viajes/gps.js";
import { VIAJES, Viajes } from "../src/viajes/viajes.js";
import { bajar, Mundo } from "./viajes-red.mjs";
const DIR = process.env.SALIDA || new URL("../public/viajes", import.meta.url).pathname.replace(/^\/(\w:)/, "$1"),
  PASO = 15,
  pide = process.argv.slice(2);
let mal = 0;
for (const v of VIAJES) {
  if (pide.length && !pide.includes(v.id)) continue;
  const V = new Viajes({ leer: async (id) => JSON.parse(fs.readFileSync(`${DIR}/${id}.json`, "utf8")) }),
    gps = new Gps(),
    inicio = await V.empezar(v.id),
    T = V.T,
    vistas = [],
    malos = { sinCalle: [], contra: [], gpsContra: [], gpsLejos: [], sinGps: [], u: [] };
  let m = null,
    g = null,
    en = null,
    cx = 0,
    cz = 0,
    ms = 0,
    prestado = 0,
    n = 0,
    fuera = 0;
  for (let k = V.k; k <= T.largo + PASO; k += PASO) {
    const q = T.en(k);
    // Como el juego: un origen y las teselas de alrededor; cada tanto se corre.
    if (!m || Math.hypot(...m.xz(q.lat, q.lon)) > 9000) {
      m = new Mundo(q.lat, q.lon);
      g = new Graph();
      en = null;
      gps.clear();
      V.meta = null;
    }
    const [x, z] = m.xz(q.lat, q.lon),
      c = m.clave(x, z);
    if (c !== en) {
      en = c;
      const [i, j] = c.split("-").map(Number),
        ks = [];
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) ks.push(i + a + "-" + (j + b));
      await bajar(ks);
      for (const w of ks) m.pon(w);
      const t0 = [...m.tiles.keys()].filter((w) => !ks.includes(w));
      for (const w of t0) m.tiles.delete(w);
      g.sync(m, 1e9);
      g.sync(m, 1e9);
    }
    n++;
    // ¿Hay calle, y va para este lado?
    let mejor = null;
    for (const e of g.near(x, z, 14)) {
      const t = Math.max(0, Math.min(e.len, (x - e.ax) * e.ux + (z - e.az) * e.uz)),
        d = Math.hypot(e.ax + e.ux * t - x, e.az + e.uz * t - z),
        al = e.ux * Math.sin(q.h) - e.uz * Math.cos(q.h),
        va = !e.oneway || al * e.oneway > 0,
        s = d + (1 - Math.abs(al)) * 12 + (va ? 0 : 6);
      if (d < 12 && (!mejor || s < mejor.s)) mejor = { s, e, va };
    }
    const donde = `km ${(k / 1000).toFixed(2)}`;
    if (!mejor) malos.sinCalle.push(donde);
    else if (!mejor.va) malos.contra.push(donde);
    const t0 = performance.now(),
      r = V.tick(q.lat, q.lon, gps, (la, lo) => m.tiles.has(m.clave(...m.xz(la, lo))), m.xz);
    if (r?.parada) vistas.push(r.n);
    if (r?.lejos) malos.gpsLejos.push("pausa " + donde);
    if (!gps.goal) continue;
    const [gx, gz] = m.xz(gps.goal.lat, gps.goal.lon);
    gps.tick((k / 25) * 1000, g, x, z, gx, gz, q.h);
    ms += performance.now() - t0;
    if (!gps.whole) malos.sinGps.push(donde);
    if (!gps.tramos) prestado++;
    else {
      for (const w of gps.tramos.slice(1)) if (w.e.oneway && w.e.oneway !== w.dir) malos.gpsContra.push(donde);
      if (gps.info?.turn?.side === "vuelta") malos.u.push(donde);
      // El GPS y el trazado tienen que ir por la misma calle.
      const p = gps.path[Math.min(gps.path.length - 1, gps.next + 3)],
        w = T.busca(...m.ll(...p), k - 200, k + 3000);
      if (w.d > 40) malos.gpsLejos.push(`${donde} (${w.d.toFixed(0)} m)`);
    }
  }
  const orden = vistas.every((q, i) => q === i + 1) && vistas.length === v.paradas.length - 1,
    junta = (l) => (l.length ? l.length + ": " + l.slice(0, 6).join(", ") + (l.length > 6 ? "…" : "") : "0");
  console.log(`${v.id}: ${(T.largo / 1000).toFixed(0)} km, ${n} puntos, paradas ${orden ? "en orden" : "MAL " + vistas}, ${(ms / n).toFixed(2)} ms por paso, sin grafo ${((100 * prestado) / n).toFixed(1)} %`);
  for (const [k, l] of Object.entries(malos)) if (l.length) console.log("   ", k, junta(l));
  if (!orden || malos.gpsContra.length) mal++;
}
process.exitCode = mal ? 1 : 0;
