// Tránsito (city.js) en node sobre la red real volcada por survey/volcar-transito.mjs: calles, semáforos,
// estacionados y postes del juego. Corre varios minutos en segundos y cuenta lo que se ve mal manejando:
//   trabados   parados más de 45 s seguidos (con el motivo: `c.why` de city.js);
//   pisados    pares de autos que se tocan (distintos), a la misma altura;
//   fuertes    de esos, los que se tocan a más de 2 m/s uno contra el otro (los demás son roces casi parados);
//   puente     pares que se tocan en el plano pero van a distinta altura (uno por el puente, otro por abajo);
//   cruzados   pasan a menos de 6 m atravesados y andando los dos: alguno no cedió;
//   sólidos    autos metidos más de 15 cm en un estacionado, un poste o una pared;
//   atravesado parados más de 3 s a más de 25° de su carril;
//   en la boca parados más de 4 s adentro de un cruce, con otro sin poder pasar;
//   frenazos   cuadros (30 por segundo) con una desaceleración de más de 6 m/s²;
//   clavadas   veces que alguien frenó así (varios cuadros seguidos son una sola);
//   contramano autos que toman un tramo al revés de su mano, o que andan más de 1 s del lado de los que vienen sin estar pasando;
//   prohibidos esquinas dobladas donde OSM lo prohíbe (giros.js); izquierda: en un semáforo de avenida de doble mano;
//   a la vista autos que aparecen adentro del cono de la cámara a menos de 200 m (330 en la ruta).
//   node survey/transito-real.mjs [segundos=240] [autos=28] [nombre ...]   (DETALLE=1: cada caso con su lugar; FRENOS=n: n clavadas con lo que las provocó;
// CHOQUE=1: los 3 s de los dos antes de cada toque fuerte)
import { readFileSync, readdirSync } from "node:fs";
// CITY=archivo: otra versión de city.js, para comparar antes y después.
const { City } = await import(process.env.CITY ? new URL(process.env.CITY, `file:///${process.cwd()}/`).href : "../src/transito/city.js");
import { contact, pair } from "../src/fisica/collide.js";
import { deckAt } from "../src/calles/rasante.js";
import { Giros, girosDe, izquierdaVedada, lector, seguir } from "../src/calles/giros.js";
lector.leer = async (key) => { try { return JSON.parse(readFileSync(new URL(`../public/osm-giros/${key}.json`, import.meta.url), "utf8")); } catch { return null; } };

const args = process.argv.slice(2),
  secs = +args[0] || 240,
  count = +args[1] || 28,
  dir = new URL("./cache/transito-real/", import.meta.url);
// Importado (survey/persecucion.mjs), sólo presta `cargar`.
const names = !process.argv[1]?.endsWith("transito-real.mjs") ? [] : args.length > 2 ? args.slice(2) : readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));

export function cargar(name) {
  const data = JSON.parse(readFileSync(new URL(name + ".json", dir), "utf8")),
    tiles = new Map(),
    grid = new Map();
  let tam = 0;
  for (const t of data.tiles) {
    const roads = t.roads.map((o) => {
      const { p, ...rest } = o;
      return Object.assign([...p], rest);
    });
    // El cuadrado de cada tesela: el volcado viejo no lo trae y sale de la clave y de lat/lon del origen.
    const N = 16384,
      [lat, lon] = data.ll,
      size = data.size || (40075016.686 * Math.cos((lat * Math.PI) / 180)) / N,
      [i, j] = t.key.split(",").map(Number),
      wx = ((lon + 180) / 360) * N,
      wz = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N;
    tam = size;
    tiles.set(t.key, { X: (i - wx) * size, Z: (j - wz) * size, mx: t.mx, mz: t.mz, roads, busStops: t.busStops, signals: t.signals.map((s) => ({ ...s, approaches: s.approaches.map((a) => ({ ...a, road: roads[a.road] })) })) });
  }
  for (const o of data.solids) {
    const seen = new Set();
    const L = Math.hypot(o[2] - o[0], o[3] - o[1]);
    for (let d = 0; ; d += 8) {
      const k = Math.min(1, d / (L || 1)),
        c = Math.floor((o[0] + (o[2] - o[0]) * k) / 16) + "," + Math.floor((o[1] + (o[3] - o[1]) * k) / 16);
      if (!seen.has(c)) {
        seen.add(c);
        if (!grid.has(c)) grid.set(c, []);
        grid.get(c).push(o);
      }
      if (d >= L) break;
    }
  }
  return {
    ll: data.ll, eje: data.eje, size: tam, tiles, clock: 0, height: () => 0, bump: () => null,
    obstacles(x, z, R = 4) {
      const out = new Set();
      for (let i = Math.floor((x - R) / 16); i <= Math.floor((x + R) / 16); i++)
        for (let j = Math.floor((z - R) / 16); j <= Math.floor((z + R) / 16); j++) for (const o of grid.get(i + "," + j) || []) out.add(o);
      return [...out].filter((o) => Math.min(o[0], o[2]) - o[4] < x + R && Math.max(o[0], o[2]) + o[4] > x - R && Math.min(o[1], o[3]) - o[4] < z + R && Math.max(o[1], o[3]) + o[4] > z - R);
    },
  };
}

// NUDOS=x,z: los nudos del grafo a 20 m de ese punto, con sus arcos.
if (process.env.NUDOS) {
  const [x, z] = process.env.NUDOS.split(",").map(Number),
    w = cargar(names[0]),
    c = new City(null, { count: 0 });
  for (let k = 0; k < 200; k++) c.graph.sync(w, 50);
  for (const n of [...c.graph.nodes.values()].flat())
    if (Math.hypot(n.x - x, n.z - z) < 20) {
      console.log(`nudo (${n.x.toFixed(2)}, ${n.z.toFixed(2)}) alto ${n.h.toFixed(1)}${n.border ? " borde" : ""}`);
      for (const e of n.edges) console.log(`    ${e.kind}${e.ramp ? " rama" : ""} ${e.seg.name || ""} ${e.len.toFixed(1)} m, ancho ${e.w.toFixed(1)}, carriles ${e.lanes}, mano ${e.oneway ? (e.a === n ? e.oneway : -e.oneway) > 0 ? "sale" : "llega" : "doble"}, hacia (${(e.a === n ? e.ux : -e.ux).toFixed(2)}, ${(e.a === n ? e.uz : -e.uz).toFixed(2)}) ${e.tile ? [...w.tiles].find(([, t]) => t === e.tile)[0] : ""}${e.lights ? " luces" : ""}`);
    }
  process.exit();
}
const total = {};
// SEMILLAS=n: n corridas distintas por lugar.
for (const name of names) for (let semilla = 1; semilla <= (+process.env.SEMILLAS || 1); semilla++) {
  const world = cargar(name),
    city = new City(null, { count, seed: semilla * 7 });
  city.criollo = !!process.env.CRIOLLO; // CRIOLLO=1: con las mañas de criollo.js
  // LARGOS=0.3: esa parte del tránsito, colectivos y camiones, también en las calles chicas (en la mezcla de siempre salen dos o tres por corrida).
  if (process.env.LARGOS) {
    const de = city.pickFor.bind(city);
    city.pickFor = (e) => (city.rnd() < +process.env.LARGOS && e.rank >= 1 ? ["bus", "bus", "truck", e.rank >= 3 ? "semi" : "truck"][Math.floor(city.rnd() * 4)] : de(e));
  }
  // Todas las calles y sus giros desde el principio (en el juego llegan de a poco), también con una versión sin giros.
  for (let k = 0; k < 500; k++) city.graph.sync(world, 50);
  const G = city.graph.giros || new Giros(city.graph);
  for (const [key, t] of world.tiles) {
    const [i, j] = key.split(",").map(Number);
    if (!G.teselas.has(t)) G.poner(t, await girosDe(i, j, (fi, fj) => [t.X + (fi - i) * world.size, t.Z + (fj - j) * world.size]));
  }
  G.paso();
  const doblar = (c) => {
    const r = c.route[0], k = c.previa?.indexOf(r) ?? -1;
    if (r !== c.previa?.[0]) for (let i = 0; i < k; i++) {
      const a = c.previa[i], b = c.previa[i + 1], s = seguir(c.vedas, a.e, a.dir, b.e, b.dir),
        donde = () => `#${c.id} ${c.kind} (${c.x.toFixed(0)}, ${c.z.toFixed(0)}) de ${a.e.seg.name || a.e.kind} a ${b.e.seg.name || b.e.kind}`;
      c.vedas = s.pend;
      casos.esquinas++;
      if (s.malo) casos.prohibidos.push(donde());
      if (izquierdaVedada(a.e, a.dir, b.e, b.dir)) casos.izquierda.push(donde());
    }
    else if (k < 0) c.vedas = null;
    c.previa = c.route.slice(0, 8);
    if (r.e.oneway && r.e.oneway !== r.dir) casos.contramano.set(c.id, `#${c.id} ${c.kind} tramo (${c.x.toFixed(0)}, ${c.z.toFixed(0)})`);
    // Dónde está de verdad: a la izquierda del eje en doble mano, lejos de las esquinas.
    const lado = -(c.x - r.e.ax) * r.e.uz * r.dir + (c.z - r.e.az) * r.e.ux * r.dir, va = Math.sin(c.h) * r.e.ux * r.dir - Math.cos(c.h) * r.e.uz * r.dir,
      mal = c.state === "drive" && c.v > 1 && c.t > 12 && r.t1 - c.t > 12 && !c.pass && !c.dodge && (c.shift || 0) < 0.5 && (r.e.oneway ? va < -0.3 : lado < -1.5 && va > 0.9);
    c.mal = mal ? (c.mal || 0) + dt : 0;
    if (c.mal > 1) casos.contramano.set(c.id, `#${c.id} ${c.kind} ${lado.toFixed(1)} m (${c.x.toFixed(0)}, ${c.z.toFixed(0)}) ancho ${r.e.w.toFixed(1)} ${r.e.oneway ? "única" : "doble"} ${c.why || "-"}`);
  };
  // Lo que se toca antes de que `separate` lo despegue (después ya no se ve en las posiciones).
  const separar = city.separate.bind(city);
  city.separate = () => {
    for (let i = 0; i < city.cars.length; i++)
      for (let j = i + 1; j < city.cars.length; j++) {
        const a = city.cars[i],
          b = city.cars[j];
        if (Math.abs(a.x - b.x) > 14 || Math.abs(a.z - b.z) > 14) continue;
        const id = a.id + "-" + b.id,
          va = city.altura(a),
          vb = city.altura(b),
          cos = Math.cos(a.h - b.h),
          donde = () => `#${a.id} ${a.kind} v${a.v.toFixed(1)} ${a.why || "-"} / #${b.id} ${b.kind} v${b.v.toFixed(1)} ${b.why || "-"} (${a.x.toFixed(0)}, ${a.z.toFixed(0)}) ${a.route[0].e.kind}/${b.route[0].e.kind} cos ${cos.toFixed(2)} alto ${va.toFixed(1)}/${vb.toFixed(1)} t=${city.clock.toFixed(0)}`;
        if (Math.abs(va - vb) < 2.5 && cos < 0.7 && cos > -0.8 && a.v > 2.5 && b.v > 2.5 && Math.hypot(a.x - b.x, a.z - b.z) < 6 && !casos.cruzados.has(id)) casos.cruzados.set(id, donde());
        const q = pair(a, b, a.shape, b.shape);
        if (!q) continue;
        const m = Math.abs(va - vb) < 2.5 ? casos.pisados : casos.puente;
        if (!m.has(id)) {
          m.set(id, donde());
          if (m === casos.pisados && Math.hypot(a.vx - b.vx, a.vz - b.vz) > 2) {
            casos.fuertes++;
            if (process.env.CHOQUE) console.log("toque", donde()), [a, b].forEach((c) => console.log("  " + (c.traza || []).join("\n  ")));
          }
        }
      }
    separar();
  };
  city.altura = (c) => deckAt(c.route[0].e.seg, c.x, c.z) || 0;
  const eye = { x: 0, z: 0, fx: 0, fz: -1 },
    me = { x: 0, z: 0, h: 0, vx: 0, vz: 0, lift: 0 };
  // El propio, fuera de la calle (a más de 5 m del borde) para que no sea él el que traba: en (0, 0), en Mendoza y en el Obelisco, quedaba parado
  // en el medio de la avenida y casi todos los trabados eran los de atrás suyo. YO=calle: ahí mismo, a propósito.
  if (process.env.YO !== "calle")
    busca: for (let d = 0; d < 80; d += 3)
      for (let k = 0; k < 16; k++) {
        const x = d * Math.sin(k * 0.3927), z = d * Math.cos(k * 0.3927);
        if ([...city.graph.near(x, z, 40)].some((e) => { const t = Math.max(0, Math.min(e.len, (x - e.ax) * e.ux + (z - e.az) * e.uz)); return Math.hypot(e.ax + e.ux * t - x, e.az + e.uz * t - z) < e.w / 2 + 5; })) continue;
        me.x = x;
        me.z = z;
        break busca;
      }
  const casos = { trabados: [], pisados: new Map(), puente: new Map(), cruzados: new Map(), solidos: new Map(), atravesado: new Map(), boca: new Map(), contramano: new Map(), prohibidos: [], izquierda: [], esquinas: 0, fuertes: 0, frenazos: 0, clavadas: 0, vista: 0 },
    frenos = [];
  let v = 0,
    n = 0,
    ids = 0,
    ms = 0;
  const dt = 1 / 30,
    por = {},
    freno = {};
  for (let k = 0; k < secs * 30; k++) {
    const t = k * dt;
    world.clock = t;
    // La cámara gira despacio (una vuelta por minuto): lo que aparece se cuenta contra ella.
    eye.fx = Math.sin(t / 9.5);
    eye.fz = -Math.cos(t / 9.5);
    const antes = new Map(city.cars.map((c) => [c, c.v]));
    const t0 = performance.now();
    city.tick(dt, world, null ?? me, eye);
    ms += performance.now() - t0;
    if (city.ids > ids) {
      if (k > 30)
        for (const c of city.cars)
          if (c.id > ids) {
            const d = Math.hypot(c.x, c.z);
            if (d < 200 && (c.x * eye.fx + c.z * eye.fz) / d > 0.5) casos.vista++;
          }
      ids = city.ids;
    }
    // SEGUIR=id,desde,hasta: el estado de un auto cada medio segundo.
    if (process.env.SEGUIR && k % 15 === 0) {
      const [id, d, h] = process.env.SEGUIR.split(",").map(Number),
        c = city.cars.find((c) => c.id === id);
      if (c && t >= d && t <= h) console.log(t.toFixed(1), c.state, `(${c.x.toFixed(1)}, ${c.z.toFixed(1)}) v ${c.v.toFixed(2)} ${c.why || "-"} t ${c.t.toFixed(1)}/${c.route[0].t1.toFixed(1)} off ${c.off?.toFixed(2)} pass ${c.pass?.mode || ""} dodge ${!!c.dodge} bump ${!!c.bump} ruta ${c.route.slice(0, 4).map((r) => `${r.e.kind} ${r.e.len.toFixed(0)} [${r.t0.toFixed(1)}-${r.t1.toFixed(1)}] c${r.lane} g${(r.turn || 0).toFixed(1)}`).join(" > ")}`);
    }
    if (process.env.CHOQUE && k % 12 === 0)
      for (const c of city.cars) (c.traza ||= []).push(`#${c.id} ${c.kind} t${t.toFixed(1)} (${c.x.toFixed(1)}, ${c.z.toFixed(1)}) v ${c.v.toFixed(1)} a ${(c.acc || 0).toFixed(1)} ${c.why || "-"} a ${c.gap?.toFixed(1)} de ${c.lead?.toFixed(1)} | ${c.route.slice(0, 3).map((r) => `${r.e.kind}${r.e.ramp ? " rama" : ""} ${r.e.len.toFixed(0)}m c${r.lane}/${r.e.lanes}${r.from != null ? "<" + r.from : ""} g${(r.turn || 0).toFixed(1)}`).join(" > ")} falta ${(c.route[0].t1 - c.t).toFixed(0)}`) > 8 && c.traza.shift();
    for (const c of city.cars) {
      doblar(c);
      v += c.v;
      n++;
      if (antes.has(c) && (antes.get(c) - c.v) / dt > 6) {
        casos.frenazos++;
        freno[c.why || "-"] = (freno[c.why || "-"] || 0) + 1;
        if (!(t - c.clavo < 0.7)) {
          casos.clavadas++;
          if (process.env.FRENOS) frenos.push(`#${c.id} ${c.kind} v ${antes.get(c).toFixed(1)} -${((antes.get(c) - c.v) / dt).toFixed(1)} ${c.why || "-"} a ${c.gap?.toFixed(1)} m de ${c.lead?.toFixed(1)} m/s (${c.x.toFixed(0)}, ${c.z.toFixed(0)}) ${c.route[0].e.kind}${c.route[0].e.ramp ? " rama" : ""} carril ${c.route[0].lane}/${c.route[0].e.lanes}${c.route[0].from != null && c.t < c.route[0].ts + c.route[0].tl ? " cambiando" : ""} nudo a ${c.nextDist?.toFixed(0)} t=${t.toFixed(1)}`);
        }
        c.clavo = t;
      }
      if (c.state !== "drive") continue;
      const r = c.route[0];
      c.quieto = c.v < 0.2 ? (c.quieto || 0) + dt : 0;
      if (c.quieto > 45 && !c.contado) {
        c.contado = true;
        casos.trabados.push(`${c.why || "?"} #${c.id} ${c.kind} (${c.x.toFixed(0)}, ${c.z.toFixed(0)}) ${r.e.kind} t=${t.toFixed(0)}`);
        por[c.why || "?"] = (por[c.why || "?"] || 0) + 1;
      }
      const cos = Math.sin(c.h) * r.e.ux * r.dir - Math.cos(c.h) * r.e.uz * r.dir;
      if (c.quieto > 3 && cos < 0.9) casos.atravesado.set(c.id, `${c.why || "?"} #${c.id} ${c.kind} (${c.x.toFixed(0)}, ${c.z.toFixed(0)}) cos ${cos.toFixed(2)} t=${t.toFixed(0)}`);
      if (c.quieto > 4)
        for (const nodo of [r.e.a, r.e.b])
          if (nodo.edges.length >= 3 && Math.hypot(c.x - nodo.x, c.z - nodo.z) < nodo.cross) casos.boca.set(c.id, `${c.why || "?"} #${c.id} ${c.kind} (${c.x.toFixed(0)}, ${c.z.toFixed(0)}) t=${t.toFixed(0)}`);
      if (k % 3 === 0 && c.v > 0.3 && !(Math.max(r.e.seg.start || 0, r.e.seg.end || 0) > 2)) {
        for (const o of world.obstacles(c.x, c.z, c.half + 1)) {
          const q = contact(c, o, c.shape);
          if (q && q.depth > 0.15 && !casos.solidos.has(c.id)) casos.solidos.set(c.id, `#${c.id} ${c.kind} (${c.x.toFixed(0)}, ${c.z.toFixed(0)}) ${q.depth.toFixed(2)} m, ancho ${r.e.w.toFixed(1)}, sólido ${o.map((a) => a.toFixed(1))} t=${t.toFixed(0)}`);
        }
      }
    }
  }
  city.ids;
  const res = { trabados: casos.trabados.length, pisados: casos.pisados.size, fuertes: casos.fuertes, puente: casos.puente.size, cruzados: casos.cruzados.size, solidos: casos.solidos.size, atravesado: casos.atravesado.size, boca: casos.boca.size, contramano: casos.contramano.size, prohibidos: casos.prohibidos.length, izquierda: casos.izquierda.length, esquinas: casos.esquinas, frenazos: casos.frenazos, clavadas: casos.clavadas, vista: casos.vista };
  for (const k in res) total[k] = (total[k] || 0) + res[k];
  console.log(`${name.padEnd(9)} ${city.cars.length} autos (${ids} en total), media ${((v / n) * 3.6).toFixed(0)} km/h, ${(ms / secs / 30).toFixed(2)} ms | ` + Object.entries(res).map(([k, x]) => `${k} ${x}`).join(", ") + (Object.keys(por).length ? ` | ${JSON.stringify(por)}` : "") + (process.env.DETALLE ? ` | frenazos por ${JSON.stringify(freno)}` : ""));
  for (let i = 0; i < Math.min(+process.env.FRENOS || 0, frenos.length); i++) console.log("   " + frenos[Math.floor((i * frenos.length) / Math.min(+process.env.FRENOS, frenos.length))]);
  if (process.env.DETALLE) for (const k of ["trabados", "pisados", "puente", "cruzados", "solidos", "atravesado", "boca", "contramano", "prohibidos", "izquierda"]) for (const s of [...casos[k].values()].slice(0, +process.env.DETALLE > 1 ? +process.env.DETALLE : 12)) console.log(`   ${k}: ${s}`);
}
if (names.length) console.log("TOTAL     " + Object.entries(total).map(([k, x]) => `${k} ${x}`).join(", "));
