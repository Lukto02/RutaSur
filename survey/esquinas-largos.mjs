// Todas las esquinas de un lugar (volcado de survey/volcar-transito.mjs) tomadas por un colectivo, un camión y un semi (src/transito/largos.js):
// en cuántas toca algo o se sube al cordón yendo por el medio del carril, como un auto, y en cuántas con la manera que elige.
//   node survey/esquinas-largos.mjs [lugares...]   DONDE=x,z: el detalle de las de ese nudo. RADIO=400
import { cargar } from "./transito-real.mjs";
import { City, corner, lanePoint } from "../src/transito/city.js";
import { ensayar, Esquina, medidas } from "../src/transito/largos.js";
import { izquierdaVedada, seguir } from "../src/calles/giros.js";
const lugares = process.argv.slice(2),
  R = +process.env.RADIO || 380,
  donde = process.env.DONDE?.split(",").map(Number),
  ART = { L: 17.38, hitch: { z: -1.67 }, tractor: { L: 6.22 }, trailer: { L: 13.86, kingpin: { z: 5.67 }, axleZ: -4.18 } },
  G = { bus: medidas("bus", 11.6, 2.5), truck: medidas("truck", 8.8, 2.5), semi: medidas("semi", 6.22, 2.6, ART) },
  MIN = { bus: 1, truck: 1, semi: 3 };
for (const l of lugares.length ? lugares : ["rosario", "mendoza", "escobar", "laplata", "palermo", "obelisco", "gp", "cordoba", "mdp"]) {
  const w = cargar(l),
    c = new City(null, { count: 0 });
  for (let k = 0; k < 400; k++) c.graph.sync(w, 50);
  for (const tipo in G) {
    const g = G[tipo],
      wide = Math.max(2.3, (g.trailer?.A || g.A) - g.W),
      T = { n: 0, medio: 0, toca: 0, sube: 0, cerrada: 0, invade: 0, ms: 0, pasos: 0 };
    for (const n of [...c.graph.nodes.values()].flat()) {
      if (Math.hypot(n.x, n.z) > R || (donde && Math.hypot(n.x - donde[0], n.z - donde[1]) > 14)) continue;
      for (const e of n.edges)
        for (const q of n.edges) {
          const dir = e.b === n ? 1 : -1,
            d2 = q.a === n ? 1 : -1;
          if (e === q || e.len < 12 || q.len < 12 || e.narrow || q.narrow || e.rank < MIN[tipo] || q.rank < MIN[tipo] || (e.oneway && e.oneway !== dir) || (q.oneway && q.oneway !== d2)) continue;
          const fx = e.ux * dir, fz = e.uz * dir, gx = q.ux * d2, gz = q.uz * d2,
            co = fx * gx + fz * gz, right = -fz * gx + fx * gz;
          if (co < -0.6 || co > 0.7 || izquierdaVedada(e, dir, q, d2) || seguir(null, e, dir, q, d2).malo) continue;
          const r = { e, dir, lane: right > 0 ? 0 : e.lanes - 1, t0: 0, t1: e.len, wide },
            nx = { e: q, dir: d2, lane: right > 0 ? 0 : q.lanes - 1, t0: 0, t1: q.len, turn: Math.acos(co), side: right, wide };
          corner(r, nx, n, 2.5);
          const E = new Esquina(g, r, nx, n, w),
            t0 = performance.now(),
            M0 = ensayar(g, r, nx, n, { abre: 0, late: 2.5, ancho: 0, nota: 0 }, w, E.solidos, E.calles);
          const t1 = performance.now();
          while (!E.listo) E.paso();
          T.ms += performance.now() - t1;
          T.pasos += E.i;
          T.n++;
          const A = E.ancho, C = E.cerrado;
          if (M0.toca > 0.13 || M0.sube > 0.3) T.medio++;
          if (A.toca > 0.13) T.toca++;
          if (A.sube > 0.3) T.sube++;
          if (C.toca > 0.13 || C.sube > 0.3) T.cerrada++;
          if (A.invade > 0.3) T.invade++;
          if (donde || (process.env.MALAS && A.toca > 0.13)) console.log(`  ${tipo} (${n.x.toFixed(0)}, ${n.z.toFixed(0)}) ${right > 0 ? "derecha" : "izquierda"} de ${e.w.toFixed(1)}${e.oneway ? "u" : "d"} a ${q.w.toFixed(1)}${q.oneway ? "u" : "d"} largos ${e.len.toFixed(0)}/${q.len.toFixed(0)} | medio toca ${M0.toca.toFixed(2)} sube ${M0.sube.toFixed(2)} | elige abre ${A.a.toFixed(1)} late ${A.M.late} ancho ${A.b.toFixed(1)}: toca ${A.toca.toFixed(2)} sube ${A.sube.toFixed(2)} invade ${A.invade.toFixed(1)} | cerrada toca ${C.toca.toFixed(2)} sube ${C.sube.toFixed(2)} | pasos ${E.i}`);
        }
    }
    const p = (x) => `${((100 * x) / Math.max(1, T.n)).toFixed(0)} %`.padStart(5);
    console.log(`${l.padEnd(9)} ${tipo.padEnd(5)} ${String(T.n).padStart(4)} esquinas | por el medio, mal ${p(T.medio)} | eligiendo: toca ${p(T.toca)} sube ${p(T.sube)} pisa el otro carril ${p(T.invade)} | cerrada, mal ${p(T.cerrada)} | ${(T.ms / T.n).toFixed(1)} ms, ${(T.pasos / T.n).toFixed(0)} pruebas`);
  }
}
