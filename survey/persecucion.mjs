// Persecuciones (police.js) en node sobre las ciudades volcadas (survey/volcar-transito.mjs), sin pantalla. Un
// conductor de mentira huye por las calles a dos ritmos; cuenta cómo lo siguen. ~1 min.
//   node survey/persecucion.mjs [segundos=90] [ciudad ...]   (SEMILLAS=n: n corridas distintas por ciudad, promediadas)
// Una sola semilla no dice nada: en la misma ciudad `visto` va de 25 a 90 % según por dónde dobla.
//   visto     % del tiempo a la vista;       cerca    distancia media del más cercano que persigue (m)
//   fuera     patrulleros destruidos;        trabas   veces que tuvieron que dar marcha atrás
//   vuelcos   patrulleros volcados o fuera de control;   perdido, detenido   cómo terminan;   salvo   s hasta la primera de las dos
//   golpes    te chocaron a más de 2 m/s;    fuertes  a más de 8 m/s
import { readdirSync } from "node:fs";
import { cargar } from "./transito-real.mjs";
// CITY= y POLICE=archivo: otras versiones, para comparar antes y después.
const otra = (v, s) => (process.env[v] ? new URL(process.env[v], `file:///${process.cwd()}/`).href : s);
const { City } = await import(otra("CITY", "../src/transito/city.js"));
const { Police, route, smooth, nearestEdge } = await import(otra("POLICE", "../src/policia/police.js"));

const [secs = 90, ...only] = process.argv.slice(2),
  names = only.length ? only : readdirSync(new URL("./cache/transito-real/", import.meta.url)).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)),
  seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647,
  wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
for (const vmax of [15, 27]) {
  console.log(`\nhuye a ${Math.round(vmax * 3.6)} km/h`);
  const sum = {};
  const N = +process.env.SEMILLAS || 1;
  for (const name of names) {
    const medio = {}, vistos = [];
    for (let semilla = 0; semilla < N; semilla++) {
    const w = cargar(name),
      rnd = seeded(97 + semilla * 1013),
      city = new City(null, { count: 18, seed: 5 + semilla * 7 }),
      police = new Police(city, { random: seeded(31 + semilla * 577) });
    for (let k = 0; k < 60; k++) city.graph.sync(w, 50);
    const q = nearestEdge(city.graph, 0, 0, 200);
    if (!q) continue;
    const me = { x: q.x, z: q.z, h: Math.atan2(q.e.ux, -q.e.uz), vx: 0, vz: 0, yaw: 0, lift: 0 };
    let path = null, at = 0, v = 0, seen = 0, dist = 0, nd = 0, hits = [];
    const r = { visto: 0, cerca: 0, fuera: 0, trabas: 0, golpes: 0, fuertes: 0, vuelcos: 0, perdido: 0, detenido: 0, salvo: secs, ms: 0 };
    const go = () => {
      for (let i = 0; i < 30; i++) {
        // HUYE=recto: siempre para adelante; HUYE=dobla: a la vuelta de la manzana. Lo segundo tiene que servir más.
        const how = process.env.HUYE,
          a = how === "recto" ? Math.PI - me.h + (rnd() - 0.5) * 0.4 * (1 + i / 4) : how === "dobla" ? Math.PI - me.h + (rnd() < 0.5 ? -1 : 1) * (1.2 + rnd() * 0.7) : rnd() * 6.283,
          R = how === "recto" ? 700 - i * 15 : how === "dobla" ? 170 : 350,
          e = nearestEdge(city.graph, me.x + Math.sin(a) * R, me.z + Math.cos(a) * R, 80), p = e && route(city.graph, me.x, me.z, e.x, e.z);
        if (p) { path = smooth(p); at = 0; return; }
      }
      path = null;
    };
    const dt = 1 / 30, rev = new Map();
    for (let k = 0; k < secs * 30; k++) {
      w.clock = k * dt;
      if (k === 150) {
        const c = city.spawnCop({ e: q.e, dir: 1, lane: 0, t0: 0, t1: q.e.len }, q.t * q.e.len);
        police.offence("velocidad", 1);
        if (c) police.engage(c);
      }
      // Después de perderlos o de que lo detengan, lo vuelven a ver a los 5 s.
      if (k > 300 && !police.level && k % 150 === 0) police.offence("velocidad", 1);
      if (!path || at > path.length - 6) go();
      if (path) {
        let bd = 1e9;
        for (let i = at; i < Math.min(path.length, at + 12); i++) { const d = Math.hypot(path[i][0] - me.x, path[i][1] - me.z); if (d < bd) [bd, at] = [d, i]; }
        const t = path[Math.min(path.length - 1, at + 2 + Math.round(v / 7))], e = wrap(Math.atan2(t[0] - me.x, -(t[1] - me.z)) - me.h);
        const f = path[Math.min(path.length - 1, at + 3 + Math.round(v / 2.2))], b = Math.abs(wrap(Math.atan2(f[0] - me.x, -(f[1] - me.z)) - me.h));
        const goal = b > 0.35 ? 8 : vmax;
        v = Math.hypot(me.vx, me.vz);
        v += Math.max(-7 * dt, Math.min(3.2 * dt, goal - v));
        me.yaw = Math.max(-8 / Math.max(3, v), Math.min(8 / Math.max(3, v), e * 3));
        me.h += me.yaw * dt;
        me.vx = Math.sin(me.h) * v; me.vz = -Math.cos(me.h) * v;
        me.x += me.vx * dt; me.z += me.vz * dt;
      }
      const t0 = performance.now();
      police.tick(dt, w, me, { limit: 11, hits });
      hits = [];
      city.tick(dt, w, me);
      r.ms = Math.max(r.ms, performance.now() - t0);
      city.collide(me, 1100, 1700, { hit: (h) => { hits.push(h); if (h.cop && h.v > 2) r.golpes++; if (h.cop && h.v > 8) r.fuertes++; } });
      for (const e of police.events.splice(0)) { if (e.type === "fuera") r.fuera++; if (e.type === "vuelca" || e.type === "trompo") r.vuelcos++; if ((e.type === "perdiste" || e.type === "detenido") && r.salvo === secs) r.salvo = Math.round(k / 30); if (e.type === "perdiste") r.perdido++; if (e.type === "detenido") r.detenido++; }
      if (police.level) {
        nd++;
        seen += police.seen;
        const d = Math.min(...police.active.map((c) => Math.hypot(c.x - me.x, c.z - me.z)), 300);
        dist += d;
        for (const c of police.active) { if (c.rev > 0 && !(rev.get(c) > 0)) {
          r.trabas++;
          if (process.env.DETALLE) {
            const s = w.obstacles(c.x, c.z, 3.2).map((o) => [o[5] ? "auto" : Math.hypot(o[2] - o[0], o[3] - o[1]) < 1 ? "poste" : "pared", +o[4].toFixed(2)].join(" ")),
              o = city.cars.filter((o) => o !== c && Math.hypot(o.x - c.x, o.z - c.z) < 6).map((o) => (o.cop ? "patr " : "") + o.state + " " + (((wrap(Math.atan2(o.x - c.x, -(o.z - c.z)) - c.h) * 57) | 0) + "°")),
              q = nearestEdge(city.graph, c.x, c.z);
            console.log("  traba", c.id, "t", (k / 30).toFixed(0), "a", Math.hypot(c.x - me.x, c.z - me.z) | 0, "del eje", q?.d.toFixed(1), "ancho", q?.e.w, "fijos", JSON.stringify(s), "autos", JSON.stringify(o));
          }
        } rev.set(c, c.rev); }
      }
    }
    r.visto = Math.round((100 * seen) / nd); r.cerca = Math.round(dist / nd); r.ms = Math.round(r.ms);
    vistos.push(r.visto);
    for (const k in r) medio[k] = (medio[k] || 0) + r[k] / N;
    }
    if (!vistos.length) continue;
    for (const k in medio) sum[k] = (sum[k] || 0) + medio[k];
    console.log(name.padEnd(16), Object.entries(medio).map(([k, x]) => k + " " + +x.toFixed(1)).join("  "), N > 1 ? "  | visto " + vistos.sort((a, b) => a - b).join(" ") : "");
  }
  console.log("TOTAL".padEnd(16), Object.entries(sum).map(([k, x]) => k + " " + +x.toFixed(1)).join("  "));
}
