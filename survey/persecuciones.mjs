// Persecuciones enteras en node, sin pantalla: el auto propio con su física de verdad (rigid.js, los ocho del garaje) y un
// conductor que huye esquivando, en ciudad (redes volcadas), autopista, ruta y tierra. Mide cómo se siente, no si anda.
//   node survey/persecuciones.mjs [segundos=150]
//   LUGARES=autopista9,ruta33,ruta226,campo: los volcados reales de survey/cache/transito-real (campo: caminos de tierra)
//   PERFIL=habil o torpe: el que huye va más rápido y no se distrae, o al revés; TRABAS=1: cada marcha atrás con su contexto; CORTES=1: cada corte, a cuánto se ve y cuánto dura
//   SEMILLAS=3 por auto y lugar; LUGARES=ciudad,autopista,ruta,tierra; AUTOS=gol,hilux; HILOS=6; FILAS=1: cada corrida
//   POLICE=archivo: otra versión de police.js; MUNDO=carpeta: de dónde salen los demás módulos; SALIDA=archivo.json
//   ENTREGA=s: a los s segundos frena y se queda quieto (para medir la captura)
//   CHOQUES=1, APARECEN=1: cada golpe o aparición con su contexto
//   RASTRO=1: cada medio segundo, dónde está cada uno (con HILOS=1)
// Columnas: a la vista (%), distancia media, mínima y tiempo a menos de 30 m (%), respiros (se acercan a menos de 20 m y después
// quedan a más de 45), trabas (marcha atrás) y vueltas (giran 360° en el lugar), choques de los patrulleros (de más de 3 m/s en
// un cuadro; esto y lo que sigue, por minuto) contra lo fijo, el tránsito, entre ellos y con vos; duración, cómo termina, apariciones y desapariciones a la vista,
// saltos de posición, velocidad máxima del patrullero (km/h), microsegundos de police.js por cuadro (para comparar costos, HILOS=1: con varios
// a la vez se pisan y da el doble).
let segP = 0; // segundos de patrulla en total: las trabas se comparan por eso, no por corrida
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { writeFileSync, writeSync } from "node:fs";
import { cpus } from "node:os";
import { PROPIOS } from "../src/vehiculos/garaje.js";

const AUTOS = PROPIOS,
  CIUDADES = ["rosario", "mendoza", "palermo", "cordoba", "laplata"];
const lista = (v, s) => (process.env[v] ? process.env[v].split(",") : s);

if (isMainThread) {
  const secs = +process.argv[2] || 150,
    N = +process.env.SEMILLAS || 3,
    lugares = lista("LUGARES", ["ciudad", "autopista", "ruta", "tierra"]),
    jobs = [];
  for (const lugar of lugares) for (const auto of lista("AUTOS", AUTOS)) for (let s = 0; s < N; s++) jobs.push({ lugar, auto, semilla: s + 1, secs, ciudad: CIUDADES[(s + AUTOS.indexOf(auto)) % CIUDADES.length] });
  const filas = [];
  await new Promise((listo) => {
    let vivos = Math.min(+process.env.HILOS || 6, cpus().length, jobs.length);
    for (let i = vivos; i > 0; i--) {
      const w = new Worker(new URL(import.meta.url), { workerData: {} });
      const dar = () => (jobs.length ? w.postMessage(jobs.shift()) : (w.terminate(), --vivos || listo()));
      w.on("message", (r) => (filas.push(r), dar()));
      w.on("error", (e) => (console.error(e), process.exit(1)));
      dar();
    }
  });
  const media = (l, k) => l.reduce((a, r) => a + (r[k] ?? 0), 0) / (l.length || 1),
    f = (x, n = 0) => x.toFixed(n).padStart(6);
  // Lo que se cuenta, por minuto de persecución.
  const TASA = new Set(["respiros", "trabas", "vueltas", "fijo", "transito", "entre", "vos", "fuera", "aparecen", "desap", "saltos"]),
    tasa = (l, k) => (60 * l.reduce((a, r) => a + r[k], 0)) / l.reduce((a, r) => a + r.dura, 0);
  const cols = [["visto", 0], ["media", 0], ["min", 0], ["cerca30", 0], ["respiros", 1], ["trabas", 1], ["vueltas", 2], ["fijo", 1], ["transito", 1], ["entre", 1], ["vos", 1], ["fuera", 2], ["dura", 0], ["escape", 0], ["captura", 0], ["aparecen", 2], ["desap", 2], ["saltos", 2], ["vmaxP", 0], ["yo", 0], ["us", 0]];
  const tabla = (titulo, clave, valores) => {
    console.log("\n" + titulo.padEnd(10) + cols.map(([k]) => k.slice(0, 8).padStart(8)).join(" "));
    for (const v of [...valores, null]) {
      const l = v === null ? filas : filas.filter((r) => r[clave] === v);
      console.log(String(v ?? "TODO").padEnd(10) + cols.map(([k, n]) => f(k === "vmaxP" ? Math.max(...l.map((r) => r.vmaxP)) : TASA.has(k) ? tasa(l, k) : media(l, k), n).padStart(8)).join(" "));
    }
  };
  tabla("lugar", "lugar", lugares);
  if (!process.env.AUTOS) tabla("auto", "auto", AUTOS);
  tabla("nivel", "nivel", [1, 2, 3]);
  const ev = {};
  for (const r of filas) for (const k in r.eventos) ev[k] = (ev[k] || 0) + r.eventos[k];
  console.log("\neventos por corrida:", Object.entries(ev).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${(n / filas.length).toFixed(1)}`).join(", "));
  if (process.env.FILAS) for (const r of filas) console.log(JSON.stringify(r));
  if (process.env.SALIDA) writeFileSync(process.env.SALIDA, JSON.stringify(filas));
} else {
  const de = (v, f) => new URL(process.env[v] ? `file:///${process.env[v].replace(/\\/g, "/")}` : `../${f}`, import.meta.url).href,
    mundo = (f) => (process.env.MUNDO ? new URL(`file:///${process.env.MUNDO.replace(/\\/g, "/")}/${f}`).href : new URL(`../${f}`, import.meta.url).href);
  const { City } = await import(mundo("src/transito/city.js")),
    { Police, route, smooth, nearestEdge, clear } = await import(process.env.POLICE ? de("POLICE") : mundo("src/policia/police.js")),
    { drive, body } = await import(mundo("src/fisica/rigid.js")),
    { vehicle } = await import(mundo("src/fisica/physics.js")),
    { ownSpec } = await import(mundo("src/taller/tune.js")),
    { resolve } = await import(mundo("src/fisica/collide.js")),
    { SURFACES } = await import(mundo("src/fisica/surface.js")),
    { cargar } = await import("./transito-real.mjs"),
    { calzada } = await import("./filtrar-real.mjs"),
    PERFIL = { habil: 1.12, torpe: 0.86 }[process.env.PERFIL] || 1;
  const lcg = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647,
    wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x)),
    lim = (x, a, b) => Math.max(a, Math.min(b, x));

  // Paredes en grilla, para no recorrerlas todas.
  function solido() {
    const grid = new Map();
    return {
      poner(o) {
        const L = Math.hypot(o[2] - o[0], o[3] - o[1]),
          n = Math.max(1, Math.ceil(L / 8)),
          ya = new Set();
        for (let i = 0; i <= n; i++) {
          const c = Math.floor((o[0] + ((o[2] - o[0]) * i) / n) / 16) + "," + Math.floor((o[1] + ((o[3] - o[1]) * i) / n) / 16);
          if (ya.has(c)) continue;
          ya.add(c);
          if (!grid.has(c)) grid.set(c, []);
          grid.get(c).push(o);
        }
      },
      obstacles(x, z, R = 4) {
        const out = new Set();
        for (let i = Math.floor((x - R) / 16); i <= Math.floor((x + R) / 16); i++) for (let j = Math.floor((z - R) / 16); j <= Math.floor((z + R) / 16); j++) for (const o of grid.get(i + "," + j) || []) out.add(o);
        return [...out].filter((o) => Math.min(o[0], o[2]) - o[4] < x + R && Math.max(o[0], o[2]) + o[4] > x - R && Math.min(o[1], o[3]) - o[4] < z + R && Math.max(o[1], o[3]) + o[4] > z - R);
      },
    };
  }
  // Los frentes de una calle hechos pared, cortados donde pasa otra.
  function frentes(roads, S, lejos = () => true, todas = roads, aire = 3.2) {
    const cel = new Map();
    for (const r of todas) {
      const n = Math.ceil(Math.hypot(r[2] - r[0], r[3] - r[1]) / 30) || 1;
      for (let i = 0; i <= n; i++) {
        const k = Math.floor((r[0] + ((r[2] - r[0]) * i) / n) / 60) + "," + Math.floor((r[1] + ((r[3] - r[1]) * i) / n) / 60);
        if (!cel.has(k)) cel.set(k, new Set());
        cel.get(k).add(r);
      }
    }
    const libre = (x, z) => {
      const i = Math.floor(x / 60), j = Math.floor(z / 60);
      for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++)
        for (const r of cel.get(a + "," + b) || []) {
          const dx = r[2] - r[0], dz = r[3] - r[1], t = lim(((x - r[0]) * dx + (z - r[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
          if (Math.hypot(r[0] + dx * t - x, r[1] + dz * t - z) < r[4] / 2 + aire - 0.3) return false;
        }
      return true;
    };
    for (const r of roads) {
      const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
      if (L < 10) continue;
      const ux = (r[2] - r[0]) / L, uz = (r[3] - r[1]) / L, o = r[4] / 2 + aire;
      for (const s of [-1, 1]) for (let t = 0; t + 10 <= L; t += 10) {
        const a = [r[0] + ux * t - uz * o * s, r[1] + uz * t + ux * o * s], b = [a[0] + ux * 9.9, a[1] + uz * 9.9];
        if (lejos(a[0], a[1]) && libre(...a) && libre(...b)) S.poner([...a, ...b, 0.1]);
      }
    }
  }
  const calle = (a, b, w, kind, mas = {}) => Object.assign([a[0], a[1], b[0], b[1], w, kind, Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])], { oneway: 0 }, mas);
  const mundoDe = (roads, S, box) => ({ size: box[2], tiles: new Map([["0,0", { X: box[0], Z: box[1], mx: box[0] + box[2] / 2, mz: box[1] + box[2] / 2, roads, signals: [] }]]), clock: 0, height: () => 0, bump: () => null, obstacles: S.obstacles });
  const pueblo = (roads, casas, x0, z0, n = 5) => {
    const g = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j < n; j++) g.push(calle([x0 + i * 100, z0 + j * 100], [x0 + i * 100, z0 + (j + 1) * 100], 9, "minor"), calle([x0 + j * 100, z0 + i * 100], [x0 + (j + 1) * 100, z0 + i * 100], 9, "minor"));
    roads.push(...g);
    casas.push(...g);
  };
  const LARGO = 11000;
  function autopista() {
    const roads = [], casas = [], S = solido(), X = (z) => 60 * Math.sin(z / 900), paso = 100;
    for (let z = 0; z > -LARGO; z -= paso) {
      roads.push(calle([X(z) + 9, z], [X(z - paso) + 9, z - paso], 11, "motorway", { oneway: 1, lanes: 3, maxspeed: "120" }));
      roads.push(calle([X(z - paso) - 9, z - paso], [X(z) - 9, z], 11, "motorway", { oneway: 1, lanes: 3, maxspeed: "120" }));
      // El guardarraíl del medio y los de afuera.
      S.poner([X(z), z, X(z - paso), z - paso, 0.3]);
    }
    const salidas = [];
    for (let z = -1500; z > -LARGO + 1500; z -= 2000) {
      const p = [X(z) + 9, z], q = [X(z) + 34, z - 130], r = [X(z) + 90, z - 200];
      roads.push(calle(p, q, 5.5, "motorway", { oneway: 1, lanes: 1, ramp: true }), calle(q, r, 6, "motorway", { oneway: 1, lanes: 1, ramp: true }));
      pueblo(roads, casas, r[0], r[1] - 200);
      salidas.push([p, q, r, [r[0] + 100, r[1]]]);
    }
    frentes(casas, S, undefined, roads);
    const eje = [];
    for (let z = -20; z > -LARGO + 200; z -= 4) eje.push([X(z) + 9, z]);
    return { w: mundoDe(roads, S, [-6000, -LARGO - 500, 13000]), eje, salidas, vmax: 40, limite: 120 / 3.6, ancho: 11, mano: 0 };
  }
  function ruta() {
    const roads = [], casas = [], S = solido(), X = (z) => 260 * Math.sin(z / 700) + 40 * Math.sin(z / 170), paso = 50;
    for (let z = 0; z > -LARGO; z -= paso) roads.push(calle([X(z), z], [X(z - paso), z - paso], 7.3, "primary"));
    const salidas = [];
    for (let z = -1200, i = 0; z > -LARGO + 1000; z -= 1200, i++) {
      const p = [X(z), z], r = [X(z) + 150, z];
      roads.push(calle(p, r, 7, "minor", { dirt: true }));
      if (i % 2) pueblo(roads, casas, r[0], r[1] - 200, 4);
      else for (const [a, b] of [[[0, 0], [700, 60]], [[700, 60], [760, -500]], [[760, -500], [100, -520]], [[100, -520], [0, 0]]]) roads.push(calle([r[0] + a[0], r[1] + a[1]], [r[0] + b[0], r[1] + b[1]], 7, "minor", { dirt: true }));
      salidas.push([p, r]);
    }
    frentes(casas, S, undefined, roads);
    const eje = [];
    for (let z = -20; z > -LARGO + 200; z -= 4) eje.push([X(z), z]);
    return { w: mundoDe(roads, S, [-6000, -LARGO - 500, 13000]), eje, salidas, vmax: 34, limite: 110 / 3.6, ancho: 7.3, mano: 1.8 };
  }
  function tierra(rnd) {
    const roads = [], S = solido(), n = 9, P = [];
    for (let i = 0; i <= n; i++) { P.push([]); for (let j = 0; j <= n; j++) P[i].push([(i - n / 2) * 620 + (rnd() - 0.5) * 160, (j - n / 2) * 620 + (rnd() - 0.5) * 160]); }
    const une = (a, b) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = (rnd() - 0.5) * 60, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
      let q = a;
      for (let i = 1; i <= 10; i++) {
        const t = i / 10, s = k * Math.sin(Math.PI * 2 * t), p = [a[0] + (b[0] - a[0]) * t + nx * s, a[1] + (b[1] - a[1]) * t + nz * s];
        roads.push(calle(q, p, 7, "minor", { dirt: true }));
        q = p;
      }
      // Una de cada tres, con una cortina de árboles al costado.
      if (rnd() < 0.35) S.poner([a[0] + nx * 22 + (b[0] - a[0]) * 0.08, a[1] + nz * 22 + (b[1] - a[1]) * 0.08, a[0] + nx * 22 + (b[0] - a[0]) * 0.92, a[1] + nz * 22 + (b[1] - a[1]) * 0.92, 0.15]);
    };
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { if (i < n) une(P[i][j], P[i + 1][j]); if (j < n) une(P[i][j], P[i][j + 1]); }
    return { w: mundoDe(roads, S, [-4000, -4000, 8000]), vmax: 24, limite: 40 / 3.6, ancho: 7, mano: 0, R: 900, dirt: true, borde: 2300 };
  }
  const ciudades = new Map();
  function ciudad(name) {
    if (!ciudades.has(name)) {
      const w = cargar(name), S = solido(), roads = [...w.tiles.values()].flatMap((t) => t.roads).filter((r) => r[4] >= 3.2),
        real = w.obstacles;
      frentes(roads.filter((r) => r[5] !== "motorway" && r[5] !== "trunk"), S, (x, z) => Math.abs(x) > 415 || Math.abs(z) > 415);
      w.obstacles = (x, z, R = 4) => (Math.max(Math.abs(x), Math.abs(z)) + R < 415 ? real(x, z, R) : Math.max(Math.abs(x), Math.abs(z)) - R > 430 ? S.obstacles(x, z, R) : [...real(x, z, R), ...S.obstacles(x, z, R)]);
      ciudades.set(name, w);
    }
    const w = ciudades.get(name);
    w.clock = 0;
    return { w, vmax: 21, limite: 45 / 3.6, ancho: 9, mano: 1.6, R: 380, borde: 900 };
  }

  // Los corredores volcados de lugares reales (survey/volcar-corredor.mjs): las calles de verdad, y frentes en las que tienen casas.
  const REALES = {
    autopista9: { vmax: 40, limite: 120 / 3.6, ancho: 9.6, mano: 0, clases: ["motorway"] },
    ruta33: { vmax: 34, limite: 110 / 3.6, ancho: 7.3, mano: 1.8, clases: ["trunk", "primary"] },
    ruta226: { vmax: 34, limite: 110 / 3.6, ancho: 7.3, mano: 1.8, clases: ["trunk", "primary"] },
    campo: { de: "tierra", vmax: 24, limite: 40 / 3.6, ancho: 7, mano: 0, R: 900, dirt: true },
  };
  function real(name) {
    const D = REALES[name];
    if (!ciudades.has(name)) {
      const w = cargar(D.de || name), S = solido(), roads = [...w.tiles.values()].flatMap((t) => t.roads).filter((r) => r[4] >= 3.2), suyo = w.obstacles;
      frentes(roads.filter((r) => !/motorway|trunk|primary/.test(r[5]) && !r.dirt && !r.campo), S, undefined, roads);
      w.obstacles = (x, z, R = 4) => [...suyo(x, z, R), ...S.obstacles(x, z, R)];
      const g = new City(null, { count: 0 });
      for (let k = 0; k < 800; k++) g.graph.sync(w, 50);
      const e = w.eje[0];
      w.recta = D.clases ? calzada(g.graph, e[0], e[1], e[2], 9000, D.clases).map((p) => [p.x, p.z]).slice(name === "ruta33" ? 1040 : 0) : null;
      ciudades.set(name, w);
    }
    const w = ciudades.get(name);
    w.clock = 0;
    return { w, ...D, R: D.R || 700, eje: w.recta, salidas: w.recta ? [] : null };
  }

  function correr({ lugar, auto, semilla, secs, ciudad: cual }) {
    const rnd = lcg(97 + semilla * 1013 + AUTOS.indexOf(auto) * 7717),
      L = lugar === "ciudad" ? ciudad(cual) : lugar === "autopista" ? autopista() : lugar === "ruta" ? ruta() : REALES[lugar] ? real(lugar) : tierra(rnd),
      { w } = L,
      city = new City(null, { count: 28, seed: 5 + semilla * 7 + AUTOS.indexOf(auto) }),
      police = new Police(city, { random: lcg(31 + semilla * 577 + AUTOS.indexOf(auto) * 91) }),
      spec = ownSpec(auto);
    for (let k = 0; k < 400; k++) city.graph.sync(w, 50);
    const q = L.eje ? { x: L.eje[60][0], z: L.eje[60][1], h: Math.atan2(L.eje[70][0] - L.eje[60][0], -(L.eje[70][1] - L.eje[60][1])) } : ((q) => ({ x: q.x, z: q.z, h: Math.atan2(q.e.ux, -q.e.uz), e: q.e, t: q.t }))(nearestEdge(city.graph, (w.eje?.[0][0] || 0) + (rnd() - 0.5) * 300, (w.eje?.[0][1] || 0) + (rnd() - 0.5) * 300, 400));
    const me = vehicle(q.x, q.z, q.h, false, spec),
      forma = { A: (spec.len ?? 4.45) / 2, W: spec.track / 2 + 0.15, rr: 0.3 };
    me.lift = 0;
    let path = L.eje?.slice(60) || null, at = 0, salio = !L.eje, salida = 0, corr = L.mano, quieto = 0, atras = 0, lado = 1, flojo = 0, proxFlojo = 15 + rnd() * 25, fijos = null, hits = [], sigueEnTierra = !!L.dirt;
    // Adónde va: una punta a R metros más o menos para adelante, por las calles.
    const elegir = () => {
      for (let i = 0; i < 24; i++) {
        const lejos = Math.hypot(me.x, me.z) > (L.borde || 1e9),
          a = lejos ? Math.atan2(-me.x, me.z) + (rnd() - 0.5) : me.h + (rnd() - 0.5) * (i < 12 ? 2.6 : 6.2),
          R = (L.R || 330) * (0.6 + 0.8 * rnd()),
          e = nearestEdge(city.graph, me.x + Math.sin(a) * R, me.z - Math.cos(a) * R, 120, 0);
        if (!e || (e.e.narrow && !L.dirt) || e.e.w < 4.4 || (e.e.oneway && e.e.rank >= 5)) continue;
        const p = route(city.graph, me.x + Math.sin(me.h) * 6, me.z - Math.cos(me.h) * 6, e.x, e.z, 4000, 0, 0);
        if (!p || p.length < 2) continue;
        const s = smooth(p);
        // Que no arranque con una vuelta en U.
        const m = s[Math.min(s.length - 1, 4)];
        if (i < 16 && Math.abs(wrap(Math.atan2(m[0] - me.x, -(m[1] - me.z)) - me.h)) > 1.1) continue;
        path = s;
        at = 0;
        return true;
      }
      return false;
    };
    const r = { nivel: 1, lugar, auto, semilla, ciudad: lugar === "ciudad" ? cual : undefined, visto: 0, media: 0, min: 999, cerca30: 0, respiros: 0, trabas: 0, vueltas: 0, fijo: 0, transito: 0, entre: 0, vos: 0, fuera: 0, dura: secs, escape: 0, captura: 0, aparecen: 0, desap: 0, saltos: 0, vmaxP: 0, yo: 0, us: 0, eventos: {} };
    let us = 0;
    const manejar = police.drive.bind(police);
    police.drive = (c, dt, m) => { const t = performance.now(); manejar(c, dt, m); us += performance.now() - t; };
    const dt = 1 / 30, prev = new Map(), T0 = 6;
    let nd = 0, encima = false, n = 0;
    for (let k = 0; k < (secs + T0) * 30; k++) {
      const t = k * dt;
      w.clock = t;
      if (k === T0 * 30) {
        // Un patrullero que venía atrás, a 60 u 80 m.
        const s = Math.sin(me.h), c = Math.cos(me.h), D = lugar === "ciudad" ? 45 : 80,
          b = nearestEdge(city.graph, me.x - s * D, me.z + c * D, 40, 0);
        if (b) {
          const dir = b.e.ux * s - b.e.uz * c > 0 ? 1 : -1, cop = city.spawnCop({ e: b.e, dir, lane: 0, t0: 0, t1: b.e.len }, dir > 0 ? b.t * b.e.len : (1 - b.t) * b.e.len);
          police.offence("velocidad", 1);
          if (cop) { cop.v = Math.hypot(me.vx, me.vz) * 0.9; cop.vx = Math.sin(cop.h) * cop.v; cop.vz = -Math.cos(cop.h) * cop.v; police.engage(cop); }
        }
        prev.clear();
      }
      const v = Math.hypot(me.vx, me.vz), s = Math.sin(me.h), c = Math.cos(me.h);
      // En autopista y ruta, a los 25 s o más de persecución toma una salida.
      if (!salio && t > T0 + 25 + 20 * ((semilla * 0.37 + AUTOS.indexOf(auto) * 0.21) % 1) * 3) {
        const x = L.salidas.find(([p]) => me.z - p[1] > 160 && me.z - p[1] < 320);
        if (x) {
          const i = path.findIndex((p) => p[1] < x[0][1] + 12);
          path = [...path.slice(at, i), ...smooth(x.length > 2 ? [path[i], ...x] : [path[i], x[0], x[1]])];
          at = 0;
          salio = true;
          salida = 1;
        }
      }
      // En un corredor real no hay una lista de salidas: elige adónde ir y sale por donde se pueda.
      if (!salio && L.salidas && !L.salidas.length && t > T0 + 35 + 60 * ((semilla * 0.37 + AUTOS.indexOf(auto) * 0.21) % 1) && elegir()) (salio = true), (L.vmax *= 0.75);
      if (!path || at > path.length - 5) {
        if (salida === 1) (salida = 2), (L.vmax = 20), (L.mano = 1.4), (L.ancho = 8);
        if (salio) elegir();
      }
      const teclas = { stick: 0 };
      const cede = process.env.ENTREGA && t > T0 + +process.env.ENTREGA;
      if (police.held > 0 || cede) (teclas.KeyS = me.vx * s - me.vz * c > 0.6), (teclas.Space = !teclas.KeyS);
      else if (path && k > 0) {
        let bd = 1e9;
        for (let i = at, m = Math.min(path.length, at + 14); i < m; i++) { const d = Math.hypot(path[i][0] - me.x, path[i][1] - me.z); if (d < bd) [bd, at] = [d, i]; }
        const punto = (d) => path[Math.min(path.length - 1, at + Math.max(1, Math.round(d / 4)))],
          calleW = Math.max(6, nearestEdge(city.graph, me.x, me.z, 15, 0)?.e.w || L.ancho);
        // Carril: el corredor con más aire entre los que entran en la calle.
        const m = calleW / 2 - 1.3, look = 14 + v * 2.6;
        let mejor = null;
        const p0 = path[at], p1 = punto(12), pl = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, nx = -(p1[1] - p0[1]) / pl, nz = (p1[0] - p0[0]) / pl;
        // Lo fijo que asoma en la calle (estacionados, postes), en los próximos 45 m.
        if (k % 4 === 0 || !fijos) {
          fijos = [];
          const n = Math.min(path.length - 2, at + 11 + Math.round(v / 6));
          for (const o of w.obstacles(me.x + s * 22, me.z - c * 22, 32))
            for (const u of [0, 0.5, 1]) {
              const ox = o[0] + (o[2] - o[0]) * u, oz = o[1] + (o[3] - o[1]) * u;
              let jd = 9, j = -1;
              for (let i = at; i <= n; i++) { const d = Math.hypot(path[i][0] - ox, path[i][1] - oz); if (d < jd) [jd, j] = [d, i]; }
              if (j < 1) continue;
              const a = path[j - 1], z = path[j + 1], l = Math.hypot(z[0] - a[0], z[1] - a[1]) || 1;
              fijos.push([((ox - path[j][0]) * -(z[1] - a[1]) + (oz - path[j][1]) * (z[0] - a[0])) / l, j, 1.25 + o[4]]);
            }
        }
        const yoLat = (me.x - p0[0]) * nx + (me.z - p0[1]) * nz;
        for (const o of [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]) {
          const off = o * m;
          let costo = Math.abs(off - corr) * 0.5 + Math.abs(off - L.mano) * 0.18, freno = 99;
          for (const [lat, j, aire] of fijos) {
            const falta = aire - Math.abs(lat - off);
            if (falta <= 0 || j < at) continue;
            costo += (falta * 26) / (1 + ((j - at) * 4) / Math.max(6, v));
            if (falta > 0.35) freno = Math.min(freno, 4 + Math.sqrt(2 * 5 * Math.max(0, (j - at) * 4 - 6)));
          }
          for (const a of city.cars) {
            const dx = a.x - me.x, dz = a.z - me.z, f = dx * s - dz * c;
            if (f < -3 || f > look || Math.abs((a.lift || 0) - me.lift) > 2.5) continue;
            // El corrimiento del otro respecto del camino, donde está él.
            let j = at, jd = 1e9;
            for (let i = at; i < Math.min(path.length, at + 32); i++) { const d = Math.hypot(path[i][0] - a.x, path[i][1] - a.z); if (d < jd) [jd, j] = [d, i]; }
            const u = path[Math.max(0, j - 1)], z = path[Math.min(path.length - 1, j + 1)], ul = Math.hypot(z[0] - u[0], z[1] - u[1]) || 1,
              lat = ((a.x - path[j][0]) * -(z[1] - u[1]) + (a.z - path[j][1]) * (z[0] - u[0])) / ul,
              va = (a.vx * (z[0] - u[0]) + a.vz * (z[1] - u[1])) / ul, falta = 1.1 + (a.wid || 0.9) + 0.35 - Math.abs(lat - off);
            if (falta <= 0) continue;
            const cierra = v - va, tt = f / Math.max(0.5, cierra);
            if (cierra < 0 || tt > 4) continue;
            costo += 14 / (0.35 + Math.max(0, tt));
            if (tt < 2 + v / 14) freno = Math.min(freno, Math.max(0, va) + Math.sqrt(2 * 6 * Math.max(0, f - 5.5)));
          }
          if (!mejor || costo < mejor.costo) mejor = { off, costo, freno };
        }
        corr += lim(mejor.off - corr, -3.2 * dt, 3.2 * dt);
        const g = punto(6 + v * 0.55), h = punto(10 + v * 0.55), gl = Math.hypot(h[0] - g[0], h[1] - g[1]);
        const tx = g[0] + (gl > 0.1 ? (-(h[1] - g[1]) / gl) * corr : 0), tz = g[1] + (gl > 0.1 ? ((h[0] - g[0]) / gl) * corr : 0),
          e = wrap(Math.atan2(tx - me.x, -(tz - me.z)) - me.h);
        teclas.stick = lim(e * (3.4 - Math.min(1.4, v / 25)) - me.yaw * 0.12, -1, 1);
        // Velocidad: la de las curvas que vienen.
        const lat = L.dirt || sigueEnTierra ? 3.4 : 5.2, fr = L.dirt ? 3.5 : 5.5;
        let tope = PERFIL * L.vmax * (0.9 + 0.2 * ((semilla * 0.618) % 1)), run = 0;
        for (let i = at + 1; i < path.length - 1 && run < 140; i++) {
          const d1 = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]) || 1, d2 = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]) || 1,
            b = Math.abs(wrap(Math.atan2(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]) - Math.atan2(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]))) / ((d1 + d2) / 2);
          run += d1;
          if (b > 0.004) tope = Math.min(tope, Math.sqrt(lat / b + 2 * fr * Math.max(0, run - 8)));
        }
        // Se distrae: cada tanto afloja uno o dos segundos.
        if (t > proxFlojo) (flojo = t + 1 + rnd() * 1.5), (proxFlojo = t + (PERFIL > 1 ? 60 : PERFIL < 1 ? 10 : 18) + rnd() * 25);
        if (t < flojo) tope = Math.min(tope, L.vmax * 0.55);
        if (t < T0) tope = Math.min(tope, L.limite * 1.1);
        tope = Math.min(tope, mejor.freno);
        if (Math.abs(e) > 1.2) tope = Math.min(tope, 6);
        if (atras > 0) { atras -= dt; teclas.KeyS = true; teclas.stick = lado * 0.8; }
        else {
          if (v < tope) (teclas.KeyW = true), (teclas.gas = lim(0.3 + (tope - v) * 0.4, 0, 1));
          else if (v > tope + 0.8) (teclas.KeyS = true), (teclas.frena = lim((v - tope) * 0.3, 0.2, 0.9));
          quieto = v < 1 && tope > 4 ? quieto + dt : 0;
          if (quieto > 1.2) (quieto = 0), (atras = 1.6), (lado = -Math.sign(e || 1));
        }
      } else teclas.KeyS = v > 0.5;
      const eye = { x: me.x - s * 6, z: me.z + c * 6, fx: s, fz: -c };
      const antes = new Map(city.cars.filter((o) => o.cop).map((o) => [o, [o.x, o.z, o.vx, o.vz]]));
      const t0 = performance.now();
      police.tick(dt, w, me, { limit: L.limite, hits });
      us += performance.now() - t0;
      hits = [];
      city.tick(dt, w, me, eye);
      // El auto propio, a 120 Hz.
      const e = nearestEdge(city.graph, me.x, me.z, 12, me.lift), firme = e && e.d < e.e.w / 2 + 0.25 ? (e.e.seg.dirt ? SURFACES.tosca : SURFACES.asfalto) : SURFACES.pasto;
      sigueEnTierra = firme.dirt;
      const piso = { s: [firme, firme, firme, firme], wet: 0 }, cerca = w.obstacles(me.x, me.z, 4 + v * dt);
      const yo0 = [me.vx, me.vz];
      for (let i = 0; i < 4; i++) {
        drive(me, teclas, 1 / 120, piso, () => 0, city.cars);
        const cuerpo = body(me);
        if (cerca.length) resolve(me, cerca, { body: cuerpo, car: forma });
        city.collide(me, spec.m, spec.iz, { body: cuerpo, carP: forma, hit: (h) => hits.push(h) });
      }
      if (!Number.isFinite(me.x)) throw new Error("NaN " + JSON.stringify({ lugar, auto, semilla, t }));
      if (process.env.RASTRO && k % 15 === 0) writeSync(1, [t.toFixed(1), lugar, "yo", me.x | 0, me.z | 0, (v * 3.6) | 0, "n" + police.level, police.seen ? "ve" : "-", police.fase === "aire" ? "aire" : "", police.active.map((o) => `#${o.id} ${Math.hypot(o.x - me.x, o.z - me.z) | 0}m ${(Math.hypot(o.vx, o.vz) * 3.6) | 0}${o.maniobra ? " " + o.maniobra.tipo : o.corta ? " corta" : o.larga > 0 ? " larga" : o.blocking ? " corte" : ""}${o.piso && o.piso !== "asfalto" ? " " + o.piso : ""}${o.rev > 0 ? " atrás" : ""}${o.state !== "chase" ? " " + o.state : ""}`).join(" | ")].join(" ") + "\n");
      // Lo que se cuenta.
      if (k < T0 * 30) continue;
      for (const [o, [x, z, vx, vz]] of antes) {
        const d = Math.hypot(o.x - me.x, o.z - me.z), vis = d < 260 && ((o.x - eye.x) * eye.fx + (o.z - eye.z) * eye.fz) / (Math.hypot(o.x - eye.x, o.z - eye.z) || 1) > 0.5 && clear(w, eye.x, eye.z, o.x, o.z);
        if (!city.cars.includes(o)) { if (vis) r.desap++; continue; }
        if (Math.hypot(o.x - x, o.z - z) > Math.hypot(vx, vz) * dt * 1.6 + 1.5) (r.saltos += vis ? 1 : 0);
        if (!o.hunt && !o.wrecked) continue; segP += dt;
        r.vmaxP = Math.max(r.vmaxP, Math.hypot(o.vx, o.vz) * 3.6);
        const golpe = Math.hypot(o.vx - vx, o.vz - vz);
        if (golpe > 3 && !(t - o.golpeT < 0.4)) {
          o.golpeT = t;
          const ve = (o, w) => w.obstacles(o.x, o.z, 3).map((q) => (Math.hypot(q[2] - q[0], q[3] - q[1]) < 1 ? "poste" : q[4] > 0.5 ? "estacionado" : "pared")).join(",");
          const otro = city.cars.filter((a) => a !== o && Math.hypot(a.x - o.x, a.z - o.z) < 6.5)[0];
          if (process.env.CHOQUES) writeSync(1, `choque ${lugar} ${auto} ${semilla} t ${t.toFixed(1)} #${o.id} ${golpe.toFixed(1)} m/s iba a ${(Math.hypot(vx, vz) * 3.6).toFixed(0)} ${otro ? (otro.cop ? "patrullero" : "transito") : d < 6 ? "vos" : "fijo"} modo ${o.maniobra?.tipo || (o.larga > 0 ? "larga" : o.rev > 0 ? "atras" : o.spin ? "trompo" : o.state !== "chase" ? o.state : o.huella ? "huella" : "calles")} a ${d.toFixed(0)} m corre ${o.corre?.toFixed(1)} busco ${o.busco?.toFixed(1)} tope ${o.tope?.toFixed(0)} ancho ${o.ancho} (${o.x.toFixed(0)}, ${o.z.toFixed(0)}) ${ve(o, w)}\n`);
          if (d < 6) r.vos++; else if (otro) otro.cop ? r.entre++ : r.transito++; else r.fijo++;
        }
        const m = o.medidor || (o.medidor = { rev: 0, giro: 0, x: o.x, z: o.z, h: o.h, t });
        if (o.flanco) m.fl = t; if (o.v > 4) m.v = o.v * 3.6; if (o.rev > 0 && !(m.rev > 0)) { r.trabas++; if (process.env.TRABAS) { const e = nearestEdge(city.graph, o.x, o.z, 40, 0), ob = w.obstacles(o.x, o.z, 4).length, cer = city.cars.filter((a) => a !== o && Math.hypot(a.x - o.x, a.z - o.z) < 8).map((a) => (a.cop ? "cop" : a.kind)); writeSync(1, `traba ${lugar} ${auto} ${semilla} t ${t.toFixed(1)} #${o.id} ${o.movil || ""} a ${d | 0} m ${e?.e.kind}${e?.e.ramp ? " rampa" : ""} ${e?.d.toFixed(1)}/${e?.e.w.toFixed(1)} rel ${wrap(Math.atan2(me.x - o.x, -(me.z - o.z)) - o.h).toFixed(1)} fijos ${ob} cerca ${cer} yo ${(v * 3.6) | 0} ${o.maniobra?.tipo || ""} ${o.larga > 0 ? "larga" : ""} ${o.puesto} ${o.flanco ? "FLANCO" : m.fl ? "flancoHace" + (t - m.fl).toFixed(0) : ""} v${m.v | 0} #ord${o.orden} ${o.huella ? "huella" : ""} n${police.active.length} v${(o.golpeV ?? 0)|0} ${police.seen ? "ve" : "no ve"} lat ${e ? (o.h ? Math.cos(o.h - Math.atan2(e.e.ux, -e.e.uz)) * (e.e.oneway || 1) : 0).toFixed(1) : ""}\n`); } }
        m.rev = o.rev;
        m.giro += wrap(o.h - m.h);
        m.h = o.h;
        if (Math.hypot(o.x - m.x, o.z - m.z) > 25 || t - m.t > 12) Object.assign(m, { giro: 0, x: o.x, z: o.z, t });
        if (Math.abs(m.giro) > 6.28 && !o.spin) r.vueltas++, (m.giro = 0);
      }
      for (const o of city.cars) if (o.cop && !antes.has(o)) {
        const d = Math.hypot(o.x - me.x, o.z - me.z);
        if (d < 260 && ((o.x - eye.x) * eye.fx + (o.z - eye.z) * eye.fz) / (Math.hypot(o.x - eye.x, o.z - eye.z) || 1) > 0.5 && clear(w, eye.x, eye.z, o.x, o.z)) {
          r.aparecen++;
          if (process.env.APARECEN) writeSync(1, `aparece ${lugar} ${auto} ${semilla} t ${t.toFixed(1)} #${o.id} a ${d.toFixed(0)} m, ${o.hunt ? "persigue" : "patrulla"} ${o.blocking ? "corte" : ""} cos ${(((o.x - eye.x) * eye.fx + (o.z - eye.z) * eye.fz) / Math.hypot(o.x - eye.x, o.z - eye.z)).toFixed(2)}, alcance ${city.reach}\n`);
        }
      }
      // Cuánto dura cada corte y a cuánto queda (CORTES=1).
      if (process.env.CORTES) {
        const C = police.corte;
        if (C && C !== r.elCorte) (r.elCorte = C), (r.corteT = t), (r.corteD = Math.hypot(C.x - me.x, C.z - me.z)), (r.corteV = null);
        if (C && r.corteV === null) { const d = Math.hypot(C.x - me.x, C.z - me.z), x = C.x - eye.x, z = C.z - eye.z; if ((x * eye.fx + z * eye.fz) / (Math.hypot(x, z) || 1) > 0.6 && clear(w, eye.x, eye.z, C.x, C.z)) r.corteV = [d, v]; }
        if (!C && r.elCorte) { const q = r.elCorte; writeSync(1, `corte ${lugar} ${auto} ${semilla} t ${r.corteT.toFixed(0)} a ${r.corteD | 0} m, se ve a ${r.corteV ? (r.corteV[0] | 0) + " m = " + (r.corteV[0] / Math.max(1, r.corteV[1])).toFixed(1) + " s" : "nunca"}, dura ${(t - r.corteT).toFixed(1)} s, ${q.pasado ? "pasado" : "no llegó"}${q.pisado ? " PISADO" : ""}, al sacarlo a ${Math.hypot(q.x - me.x, q.z - me.z) | 0} m\n`); r.elCorte = null; }
      }
      let fin = null;
      for (const ev of police.events.splice(0)) {
        const n = ev.type === "radio" ? "radio:" + ev.id : ev.type;
        r.eventos[n] = (r.eventos[n] || 0) + 1;
        if (ev.type === "fuera") r.fuera++;
        if (ev.type === "perdiste" || ev.type === "detenido") fin = ev.type;
      }
      n++;
      r.yo += v * 3.6;
      if (police.level) {
        nd++;
        r.nivel = police.level;
        r.visto += police.seen;
        const d = Math.min(300, ...police.active.map((o) => Math.hypot(o.x - me.x, o.z - me.z)));
        r.media += d;
        r.min = Math.min(r.min, d);
        if (d < 30) r.cerca30++;
        if (d < 20) encima = true;
        if (encima && d > 45) (r.respiros++, (encima = false));
      }
      if (fin) {
        r.dura = t - T0;
        r[fin === "perdiste" ? "escape" : "captura"] = 100;
        break;
      }
    }
    r.visto *= 100 / (nd || 1); r.cerca30 *= 100 / (nd || 1); r.media /= nd || 1; r.yo /= n || 1; r.us = (us * 1000) / (n || 1); if (process.env.TRABAS) writeSync(1, `patrulla ${segP | 0} s\n`); segP = 0;
    return r;
  }
  parentPort.on("message", (j) => parentPort.postMessage(correr(j)));
}
