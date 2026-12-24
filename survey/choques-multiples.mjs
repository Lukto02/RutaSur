// Choques con remolque, con moto y en cadena, en node: cuánto se mete, cómo termina el motociclista, y si los golpeados quedan apoyados y quietos.
//   node survey/choques-multiples.mjs [auto=gol]
import { vehicle, specFor } from "../src/fisica/physics.js";
import { drive, place, attitude, body } from "../src/fisica/rigid.js";
import { City } from "../src/transito/city.js";
import { ChoqueTransito } from "../src/choques/choque-transito.js";
import { Gente } from "../src/gente/gente.js";
import { blando, pair } from "../src/fisica/collide.js";
const calle = [0, 900, 0, -900, 9, "secondary", 0, 0, -900, 900];
calle.oneway = 0;
export function escena(m, v, { x = 0, h = 0, autos = [], secs = 6, cada = null } = {}) {
  const C = specFor(m),
    w = { tiles: new Map([["0,0", { roads: [calle], signals: [], mx: 0, mz: 0 }]]), obstacles: () => [], height: () => 0, bump: () => null, clock: 0 },
    forma = { A: C.len / 2, W: C.track / 2 + 0.15, rr: 0.3, huecos: [] },
    city = new City(null, { count: 0 }),
    p = vehicle(x, 0, h, false, C),
    gente = new Gente();
  gente.mundo = w;
  const tr = (city.choques = new ChoqueTransito(city, { gente, random: () => 0.5 }));
  p.gear = 3;
  p.vx = (Math.sin(h) * v) / 3.6;
  p.vz = (-Math.cos(h) * v) / 3.6;
  p.huecos = forma.huecos;
  place(p, w.height);
  const ojo = { x: 0, z: 60, fx: 0, fz: -1 }; // mirando: al chocado no se lo llevan
  city.tick(0, w, p, ojo);
  const e = [...city.graph.edges.values()][0],
    cs = autos.map((o) => {
      const c = city.spawn({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, 100, { x: o.x || 0, z: o.z, fx: Math.sin(o.h || 0), fz: -Math.cos(o.h || 0) }, o.kind || "sedan");
      const q = (o.v || 0) / 3.6;
      Object.assign(c, { h: o.h || 0, v: q, vx: Math.sin(o.h || 0) * q, vz: -Math.cos(o.h || 0) * q });
      if (!q) (c.state = "stunned"), (c.timer = 99);
      if (o.remolque) (c.tr = { x: c.x, z: c.z, h: c.h }), (c.trShape = { A: 6.9, W: 1.3, rr: 0.3 }), Object.assign(c, { x: c.x + 60 * Math.sin(c.h), z: c.z - 60 * Math.cos(c.h) }), (c.len = 140);
      return c;
    });
  const r = { golpe: 0, sube: 0 };
  for (let i = 0; i < secs * 120; i++) {
    const log = [];
    drive(p, {}, 1 / 120, true, w.height);
    city.collide(p, C.m, C.iz, { body: blando(p, body(p)), carP: forma, log });
    for (const g of log) r.golpe = Math.max(r.golpe, g.v * 3.6);
    if (i % 2 === 0) {
      const remol = cs.map((c) => c.tr && [c.x, c.z, c.tr.x, c.tr.z]);
      city.tick(1 / 60, w, p, ojo);
      cs.forEach((c, k) => remol[k] && (([c.x, c.z, c.tr.x, c.tr.z] = remol[k]), (c.tr.h = autos[k].h || 0)));
      tr.tick(1 / 60, { x: p.x, z: p.z, h: p.h, vx: p.vx, vz: p.vz, forma }, () => 0);
    }
    r.roll = Math.max(r.roll || 0, Math.abs(attitude(p).roll * 57.3));
    cada?.(i / 120, { p, cs, tr, city, forma });
  }
  return { ...r, p, cs, tr, city, forma };
}
if (process.argv[1]?.endsWith("choques-multiples.mjs")) {
  const m = process.argv[2] || "gol";
  console.log(m);
  console.log("ABAJO DEL REMOLQUE  km/h  golpe  entró  capó  queda  rolido");
  for (const [n, o] of [["por atrás", { z: -16, h: 0 }], ["de costado", { z: -8, h: Math.PI / 2, x: 0 }], ["cruzado 30°", { z: -8, h: 1.05, x: 0 }]])
    for (const v of [40, 80, 130]) {
      const r = escena(m, v, { autos: [{ kind: "semi", remolque: true, ...o }], secs: 4 }),
        b = r.forma.huecos.bajo;
      console.log("  " + n.padEnd(17), String(v).padStart(4), r.golpe.toFixed(0).padStart(6), (b?.d ?? 0).toFixed(2).padStart(6), (b?.largo ?? 0).toFixed(2).padStart(5), (Math.hypot(r.p.vx, r.p.vz) * 3.6).toFixed(0).padStart(6), r.roll.toFixed(0).padStart(6), "hundido", Math.max(0, ...r.forma.huecos.map((e) => e.d)).toFixed(2));
    }
  console.log("MOTO  km/h  propio pierde  motociclista: más alto, corre, parado a los s, lo pisan");
  for (const [n, o] of [["por atrás", { z: -9, v: 20, x: 0.3 }], ["de frente", { z: -16, h: Math.PI, v: 40, x: -0.4 }], ["cruzada", { z: -9, h: Math.PI / 2, v: 0 }]])
    for (const v of [30, 60, 100, 130]) {
      let alto = 0, de = null, corre = 0, parado = 0, pisa = 0, v0 = 0, vista = 0;
      const r = escena(m, v, { autos: [{ kind: "moto", ...o }], secs: 9, cada: (t, { p, tr, cs, forma }) => {
        const q = tr.gentio[0];
        if (cs[0].state === "crash" && !v0) v0 = Math.hypot(p.vx, p.vz) * 3.6;
        if (!q) return;
        vista = 1;
        de ||= [q.x, q.z];
        alto = Math.max(alto, q.cy || 0);
        corre = Math.max(corre, Math.hypot(q.x - de[0], q.z - de[1]));
        if (!parado && !q.rueda) parado = t;
        for (const [o, f] of [[p, forma], ...tr.city.cars.filter((c) => c !== cs[0]).map((c) => [c, c.shape])]) {
          const dx = q.x - o.x, dz = q.z - o.z, a = dx * Math.sin(o.h) - dz * Math.cos(o.h), l = dx * Math.cos(o.h) + dz * Math.sin(o.h);
          if (Math.abs(a) < f.A && Math.abs(l) < f.W && (q.cy ?? 0) < 1.5) pisa++;
        }
      } });
      console.log("  " + n.padEnd(11), String(v).padStart(4), (v - v0).toFixed(0).padStart(5), vista ? `  ${alto.toFixed(2)} m  ${corre.toFixed(1)} m  ${parado.toFixed(1)} s  pisado ${pisa}` : "  no se cayó", "rolido moto", ((r.cs[0].sway?.roll || 0) * 57.3).toFixed(0), "paso", r.tr.gentio[0]?.paso);
    }
  console.log("CADENA  km/h: en cada auto, velocidad que recibió, encimado al final (cm), tiembla quieto (cm), rolido final, estado");
  for (const [n, autos] of [
    ["fila parada", [{ z: -14 }, { z: -20 }, { z: -26 }, { z: -32 }]],
    ["vienen de atrás", [{ z: -14 }, { z: 22, v: 50 }, { z: 36, v: 50 }, { z: 52, v: 60 }]],
    ["de costado y atrás", [{ z: -14, h: 1.57 }, { z: 26, v: 50 }, { z: 40, v: 50, kind: "pickup" }]],
  ])
    for (const v of [60, 110]) {
      const vm = autos.map(() => 0), pos = autos.map(() => []);
      const r = escena(m, v, { autos, secs: 9, cada: (t, { cs }) => cs.forEach((c, k) => {
        if (c.state === "crash") vm[k] = Math.max(vm[k], Math.hypot(c.vx, c.vz) * 3.6);
        if (t > 8 && c.state === "stunned") pos[k].push([c.x, c.z, c.h]);
      }) });
      console.log("  " + n, v, r.cs.map((c, k) => {
        let e = 0;
        for (const q of r.city.cars) if (q !== c) e = Math.max(e, pair(c, q, c.shape, q.shape)?.depth || 0);
        e = Math.max(e, pair(c, r.p, c.shape, r.forma)?.depth || 0);
        const t = pos[k].length ? Math.max(...pos[k].map((q) => Math.hypot(q[0] - pos[k][0][0], q[1] - pos[k][0][1]))) : NaN;
        if (!r.city.cars.includes(c)) return "se fue";
        return `${vm[k].toFixed(0)}/${(e * 100).toFixed(0)}/${(t * 100).toFixed(1)}/${((c.sway?.roll || 0) * 57.3).toFixed(0)}/${c.state}`;
      }).join("  "));
    }
}
