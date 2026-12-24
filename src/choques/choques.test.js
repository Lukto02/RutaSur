// Choques: contacto con la chapa que cede, chapa hundida, restos, cadena del tránsito y conductores que siempre zafan.
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Chapa, segun, suelda, tesela } from "./chapa.js";
import { ChoqueTransito, TOPES } from "./choque-transito.js";
import { contact, flat, resolve } from "../fisica/collide.js";
import { CHICOS, PIEZAS, Restos } from "./restos.js";

const azar = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const caja = () => {
  const q = new T.BoxGeometry(1.6, 0.9, 4).translate(0, 0.75, 0).toNonIndexed();
  q.clearGroups();
  const g = tesela(q);
  g.setAttribute("color", new T.BufferAttribute(new Float32Array(g.attributes.position.array.length).fill(1), 3));
  return new Chapa([new T.Mesh(g)]);
};
const FORMA = { A: 2.2, W: 0.85, rr: 0.3 };
function contra(ox, v, conHuecos = true) {
  const p = { x: 0, z: 0, h: 0, vx: 0, vz: -v, yaw: 0 },
    huecos = conHuecos ? [] : null,
    log = [],
    vs = [];
  for (let i = 0; i < 90; i++) {
    p.x += p.vx / 120;
    p.z += p.vz / 120;
    p.h += p.yaw / 120;
    resolve(p, [ox], { body: flat(p, 1100, 1500), car: { ...FORMA, huecos }, log });
    vs.push(-p.vz);
  }
  return { p, huecos, log, vs };
}
const PARED = [-6, -8, 6, -8, 0.05],
  POSTE = [0, -8, 0, -8, 0.12];

test("contra una pared la trompa se aplasta en varios pasos y no la atraviesa", () => {
  const { p, huecos, vs, log } = contra(PARED, 22),
    duro = contra(PARED, 22, false);
  const frena = (l) => l.filter((v) => v < 21 && v > 1).length;
  assert.ok(frena(vs) >= 2 && frena(duro.vs) === 0, `${frena(vs)} pasos contra ${frena(duro.vs)}`);
  const hondo = Math.max(...huecos.map((e) => e.d));
  assert.ok(hondo > 0.15 && hondo < 0.6, "hondo " + hondo);
  assert.ok(p.z > -8 + 2.2 - hondo - 0.1, "atravesó: " + p.z);
  assert.equal(log.filter((g) => !g.sigue && g.v > 3).length, 1, "un solo golpe nuevo");
  assert.ok(!contact(p, PARED, { ...FORMA, huecos }) || contact(p, PARED, FORMA).depth < 0.65);
});

test("un poste deja un hueco angosto; la pared, todo el ancho", () => {
  const ancho = (l) => l.reduce((a, e) => Math.max(a, e.t1 - e.t0), 0);
  assert.ok(ancho(contra(POSTE, 14).huecos) < 0.6 * ancho(contra(PARED, 14).huecos));
});

test("la chapa: hunde donde pegó, no se abre, no toca la otra punta y se arregla exacta", () => {
  for (const [t0, t1] of [[-0.8, 0.8], [-0.1, 0.1]]) {
    const c = caja(),
      a = c.mallas[0].g.attributes,
      p0 = a.position.array.slice(),
      n0 = a.normal.array.slice(),
      rep = suelda(p0);
    segun(c, [{ na: -1, ns: 0, c: -2, t0, t1, d: 0.3, v: 15 }]);
    const p = a.position.array;
    let hondo = 0,
      costado = 0;
    for (let i = 0; i < p.length / 3; i++) {
      const dz = p[3 * i + 2] - p0[3 * i + 2];
      hondo = Math.max(hondo, dz);
      if (Math.abs(p0[3 * i]) > 0.75) costado = Math.max(costado, dz);
      if (p0[3 * i + 2] > 0) assert.equal(dz, 0);
      for (let k = 0; k < 3; k++) assert.ok(Math.abs(p[3 * i + k] - p[3 * rep[i] + k]) < 1e-4, "se abrió la chapa");
      assert.ok(Number.isFinite(p[3 * i]) && p[3 * i + 1] >= 0.05 - 1e-6);
    }
    assert.ok(hondo > 0.3 && hondo < 0.6, "hondo " + hondo);
    if (t1 < 0.5) assert.ok(costado < 0.75 * hondo, `poste: la punta ${costado} contra ${hondo}`);
    c.arregla();
    assert.deepEqual(a.position.array, p0);
    assert.deepEqual(a.normal.array, n0);
    assert.ok(!c.rota);
  }
});

test("partir la chapa no la cambia de lugar ni de tamaño, y respeta los dos materiales", () => {
  const g = new T.BoxGeometry(1.6, 0.9, 4).toNonIndexed();
  g.clearGroups();
  g.addGroup(0, 30, 0);
  g.addGroup(30, 6, 1);
  const area = (q) => {
    const p = q.attributes.position,
      [a, b, c] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
    let s = 0;
    for (let i = 0; i < p.count; i += 3) s += b.fromBufferAttribute(p, i + 1).sub(a.fromBufferAttribute(p, i)).cross(c.fromBufferAttribute(p, i + 2).sub(a)).length() / 2;
    return s;
  };
  const f = tesela(g, 0.3);
  assert.ok(f.attributes.position.count > 200);
  assert.ok(Math.abs(area(f) - area(g)) < 1e-3);
  assert.equal(f.groups.length, 2);
  assert.equal(f.groups[1].count, 6);
  assert.equal(f.groups[1].start + 6, f.attributes.position.count);
});

test("las piezas sueltas caen, se quedan quietas en el piso, tienen tope y se van", () => {
  const r = new Restos(new T.Scene(), { random: azar() });
  for (const nivel of [3, 1]) {
    r.nivel = nivel;
    for (let i = 0; i < 25; i++) r.suelta(new T.BoxGeometry(1.4, 0.3, 0.2), null, new T.Matrix4().makeTranslation(i, 0.8, 0), [6, 2, -9], [3, 1, 4]);
    assert.equal(r.piezas.length, PIEZAS[nivel]);
  }
  for (let i = 0; i < 900; i++) r.deja(i * 0.01, 0, 0, 0.03, [1, 1, 1]);
  assert.ok(r.chicos.filter(Boolean).length <= CHICOS[1]);
  for (let i = 0; i < 8 * 60; i++) r.update(1 / 60, () => 0);
  for (const o of r.piezas) {
    assert.ok(o.quieta > 0.5, "sigue moviéndose");
    assert.ok(o.p.y > 0 && o.p.y < 0.75 && Math.hypot(o.p.x, o.p.z) < 60, JSON.stringify(o.p));
  }
  for (let i = 0; i < 90 * 20; i++) r.update(1 / 20, () => 0);
  assert.equal(r.piezas.length, 0);
  assert.equal(r.malla.count, 0);
});

const auto = (id, x, z, v = 0) => ({ id, kind: "auto", x, z, h: 0, v, vx: 0, vz: -v, yaw: 0, m: 1100, iz: 1500, half: 2.1, len: 4.2, state: v ? "drive" : "stunned", timer: 60, pace: 1, shape: { A: 2.1, W: 0.8, rr: 0.3 }, sway: null });
const ciudad = (...cars) => ({ cars, dented(c, g, v) { this.choques.golpe(c, g, v); c.hurt = Math.max(c.hurt || 0, v); } });

test("en cadena: el empujado choca al de adelante con lo que traía, y hay tope", () => {
  const a = auto(1, 0, 0),
    b = auto(2, 0, -4),
    city = ciudad(a, b),
    q = (city.choques = new ChoqueTransito(city, { random: azar() }));
  Object.assign(a, { state: "crash", vz: -10 });
  assert.equal(q.toca(a, b, { nx: 0, nz: 1, x: 0, z: -2, depth: 0.2 }), true);
  assert.equal(b.state, "crash");
  assert.ok(b.vz < -3 && a.vz > -8, `${a.vz} ${b.vz}`);
  assert.ok(Math.abs(a.vz + b.vz + 10) < 0.01, "cantidad de movimiento");
  assert.equal(q.golpes.length, 2);
  q.cadena.n = 99;
  const c = auto(3, 0, 0),
    d = auto(4, 0, -4);
  Object.assign(c, { state: "crash", vz: -10 });
  assert.equal(q.toca(c, d, { nx: 0, nz: 1, x: 0, z: -2, depth: 0.2 }), false);
  assert.equal(d.state, "stunned");
});

test("el conductor se baja, mira y llama; nunca queda debajo de un auto", () => {
  const c = auto(1, 0, 0),
    city = ciudad(c),
    gente = { list: [], nuevo(x, z, h) { const p = { x, z, h, y: 0, v: 0, fase: 0, gesto: 0, pose: 0, ropa: {} }; this.list.push(p); return p; } },
    q = (city.choques = new ChoqueTransito(city, { gente, random: azar() }));
  q.golpe(c, { at: [0, -2.1], n: [0, 1] }, 12);
  const yo = { x: 0, z: 30, h: 0, vx: 0, vz: 0, forma: { A: 2.2, W: 0.9 } },
    vio = new Set();
  let cerca = 9;
  for (let i = 0; i < 60 * 40; i++) {
    // Cada seis segundos el propio le pasa por encima al lugar, a 72 km/h.
    const s = (i / 60) % 6;
    Object.assign(yo, { x: -2.3, z: 60 - s * 20, vz: -20 });
    q.tick(1 / 60, yo, () => 0);
    for (const p of q.gentio) {
      vio.add(p.paso);
      assert.ok(Math.abs(p.x - yo.x) > 0.9 || Math.abs(p.z - yo.z) > 2.2, "lo pisó");
      assert.ok(Math.abs(p.x) > 0.8 || Math.abs(p.z) > 2.1, "adentro de su auto");
      cerca = Math.min(cerca, Math.hypot(p.x - yo.x, p.z - yo.z));
    }
  }
  assert.ok(vio.has("mira") && vio.has("llama"), [...vio].join());
  assert.equal(gente.list.length, 0, "no es un peatón más");
  assert.ok(cerca < 6);
  // Encerrado contra su auto, sin lugar para nadie: se mete adentro.
  const p = gente.nuevo(-1.4, 0, 0);
  Object.assign(p, { auto: c, paso: "llama", t: 0 });
  q.gentio = [p];
  const muro = auto(2, -3.1, 0);
  city.cars.push(muro);
  q.salva({ x: -1.5, z: 0, h: 0, vx: 0, vz: -20, forma: { A: 2.2, W: 0.9 } }, 1 / 60);
  for (const p of q.gentio) for (const x of [0, -3.1]) assert.ok(Math.abs(p.x - x) > 0.8);
  // Muy baja: no se baja nadie.
  assert.equal(TOPES[0].bajan, 0);
});
