import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { SURFACES, surfaceAt, puddle, hash2 } from "./surface.js";
import { vehicle, specFor } from "./physics.js";
import { drive, place } from "./rigid.js";
import { damage, repair } from "../choques/damage.js";

// Superficies, lluvia y daño del auto propio (física, tanda 7).
const H = 1 / 120,
  flat = () => 0,
  speed = (p) => Math.hypot(p.vx, p.vz);
function car(v = 0, name = "gol") {
  const C = specFor(name),
    p = vehicle(0, 0, 0, false, C);
  p.vz = -v;
  if (v) p.gear = 1 + Math.max(0, C.gears.findIndex((g) => (v / C.r) * g * C.final * (30 / Math.PI) < 3500));
  place(p, flat);
  return p;
}
const on = (name, wet = 0, pud = null) => ({ s: new Array(4).fill(SURFACES[name]), wet, puddle: pud });
// Frenada a fondo desde v (m/s): metros hasta parar.
function brake(road, v) {
  const p = car(v);
  for (let i = 0; i < 120; i++) drive(p, { KeyW: true }, H, road, flat);
  const z0 = p.z;
  for (let i = 0; i < 20 * 120 && speed(p) > 0.05; i++) drive(p, { KeyS: true }, H, road, flat);
  return Math.abs(p.z - z0);
}

test("superficie: lo que pisa cada rueda sale de la calle, la vereda y la cobertura", () => {
  const seg = (o) => ({ d: 1, w: 8, kind: "residential", seg: o, x: 0, z: 0, angle: 0 });
  const w = (q, { cover = 30, curb = 0, biome = "pampa", station = false } = {}) => ({
    nearest: () => q,
    station: () => station,
    curb: (x, z, b) => b + curb,
    height: () => 0,
    cover: () => cover,
    tile: () => ({ biome: { id: biome } }),
  });
  assert.equal(surfaceAt(w(seg({})), 0, 0).name, "asfalto");
  assert.equal(surfaceAt(w(seg({ sett: true })), 0, 0).name, "adoquin");
  assert.equal(surfaceAt(w(seg({ dirt: true })), 0, 0).name, "tosca");
  assert.equal(surfaceAt(w(seg({ dirt: true }), { biome: "monte" }), 0, 0).name, "ripio");
  assert.equal(surfaceAt(w(seg({}), { station: true }), 0, 0).name, "hormigon");
  const off = { d: 20, w: 8, kind: "residential", seg: {}, x: 0, z: 0 };
  assert.equal(surfaceAt(w(off, { curb: 0.15 }), 0, 0).name, "vereda");
  assert.equal(surfaceAt(w(off, { cover: 30 }), 0, 0).name, "pasto");
  assert.equal(surfaceAt(w(off, { cover: 60 }), 0, 0).name, "tierra");
});

test("superficie: la banquina asfaltada de la autopista es asfalto sólo donde se dibuja", () => {
  // Autopista de 10 m hacia +x: el lado de `hard[1]` es +z. Banquina de 2,7 m en el primer trozo de 6 m y nada después.
  const seg = Object.assign([0, 0, 100, 0, 10, "motorway"], { hard: [[], [2.7, 0]] }),
    w = { nearest: (x, z) => ({ d: Math.abs(z), w: 10, kind: "motorway", seg }), height: () => 0, cover: () => 30 };
  assert.equal(surfaceAt(w, 3, 7).name, "asfalto");
  assert.equal(surfaceAt(w, 3, 8).name, "pasto", "más allá de los 2,7 m");
  assert.equal(surfaceAt(w, 9, 7).name, "pasto", "trozo sin banquina");
  assert.equal(surfaceAt(w, 3, -7).name, "pasto", "del lado del cantero");
});

test("lluvia: charcos deterministas (hash sin seno, fp32) y sólo con piso mojado", () => {
  assert.equal(hash2(12.5, -3.25), hash2(12.5, -3.25));
  let n = 0,
    dry = 0;
  for (let i = 0; i < 4000; i++) {
    const x = (i % 80) * 0.37,
      z = Math.floor(i / 80) * 0.41;
    if (puddle(x, z, 1) > 0) n++;
    if (puddle(x, z, 0.3) > 0) dry++;
  }
  // La fórmula del sombreador de rain.js da charcos en ~la mitad del asfalto con lluvia fuerte.
  assert.ok(n > 4000 * 0.1 && n < 4000 * 0.65, "charcos " + n);
  assert.equal(dry, 0);
});

test("lluvia: a 60 frena 30-50 % más largo en asfalto mojado; el piso booleano no cambió", () => {
  const dry = brake(on("asfalto"), 60 / 3.6),
    wet = brake(on("asfalto", 1), 60 / 3.6),
    old = brake(true, 60 / 3.6);
  assert.ok(Math.abs(dry - old) < 0.05, `seco ${dry.toFixed(1)} contra ${old.toFixed(1)}`);
  assert.ok(wet > dry * 1.3 && wet < dry * 1.5, `mojado ${wet.toFixed(1)} m, seco ${dry.toFixed(1)} m`);
});

test("tierra, ripio y pasto: frena más largo, se mueve pero no salta ninguna rueda", () => {
  const asf = brake(on("asfalto"), 60 / 3.6);
  for (const name of ["tosca", "tierra", "ripio", "pasto"]) {
    const d = brake(on(name), 60 / 3.6);
    assert.ok(d > asf * 1.2, `${name}: ${d.toFixed(1)} m contra ${asf.toFixed(1)}`);
    const p = car(60 / 3.6);
    let lift = 0,
      lo = Infinity,
      hi = 0;
    for (let i = 0; i < 4 * 120; i++) {
      drive(p, { KeyW: true }, H, on(name), flat);
      if (i > 120)
        for (const w of p.rb.wheels) {
          if (!w.on) lift++;
          lo = Math.min(lo, w.load);
          hi = Math.max(hi, w.load);
        }
    }
    assert.equal(lift, 0, name + ": ruedas en el aire");
    assert.ok(hi / lo > 1.1, name + ": la carga varía " + (hi / lo).toFixed(2));
    assert.ok(p.dust.some((x) => x > 0) || name === "pasto", name + ": polvo");
  }
});

test("charco bajo las ruedas izquierdas a 100: tira para ese lado un instante", () => {
  const pud = (x) => (x < 0 ? 1 : 0);
  const p = car(100 / 3.6);
  const h0 = p.h;
  for (let i = 0; i < 0.5 * 120; i++) drive(p, {}, H, on("asfalto", 1, pud), flat);
  const dh = ((p.h - h0) * 180) / Math.PI;
  assert.ok(Math.abs(dh) > 0.5, "rumbo " + dh.toFixed(2));
  assert.ok(p.puddle > 0.5);
});

test("daño: abolla la chapa cerca del golpe, tuerce la rueda y se arregla", () => {
  const p = car(0);
  const C = p.spec;
  // La chapa: una caja sin índice del tamaño de un auto, como la de car.js.
  const geo = new T.BoxGeometry(1.7, 1.3, 4, 6, 4, 12).toNonIndexed();
  geo.translate(0, 0.75, 0);
  const body = new T.Mesh(geo),
    group = new T.Group();
  group.add(body);
  group.userData.body = body;
  group.position.set(p.x, 0, p.z);
  group.rotation.y = -p.h;
  const before = geo.attributes.position.array.slice();
  // Golpe de costado en la rueda de adelante izquierda (x -, z -) a 9 m/s, empujando a la derecha.
  const half = (C.a + C.b) / 2;
  const hit = { v: 9, n: [1, 0], at: [p.x - 0.85, p.z - half] };
  assert.ok(damage(p, group, hit));
  const a = geo.attributes.position.array;
  let moved = 0,
    far = 0,
    max = 0;
  for (let i = 0; i < a.length; i += 3) {
    const d = Math.hypot(a[i] - before[i], a[i + 1] - before[i + 1], a[i + 2] - before[i + 2]);
    if (d > 1e-6) {
      moved++;
      max = Math.max(max, d);
      if (before[i] > 0 || before[i + 2] > 0) far++;
    }
  }
  assert.ok(moved > 10 && far === 0, `movidos ${moved}, lejos ${far}`);
  assert.ok(max > 0.08 && max < 0.2, "hundido " + max.toFixed(3));
  assert.ok(p.damage.toe[0] > 0 && p.damage.toe.slice(1).every((t) => t === 0), "rueda torcida " + p.damage.toe);
  // Con la rueda torcida, soltando el volante tira para la derecha.
  const q = car(60 / 3.6);
  q.damage = { toe: [...p.damage.toe], dents: 1, last: 0 };
  const h0 = q.h;
  for (let i = 0; i < 3 * 120; i++) drive(q, { KeyW: true }, H, true, flat);
  assert.ok(q.h - h0 > 0.05, "tira a la derecha " + (((q.h - h0) * 180) / Math.PI).toFixed(1) + "°");
  // Golpe flojo: nada.
  const r = car(0);
  assert.ok(!damage(r, group, { v: 2, n: [1, 0], at: [0, 0] }));
  repair(group);
  assert.deepEqual([...geo.attributes.position.array], [...before]);
});

test("los charcos que se ven, los que se reflejan y los que frenan salen del mismo hash", () => {
  const hash = (file, name) => readFileSync(new URL(file, import.meta.url), "utf8").match(new RegExp(`float ${name}\\(vec2 p\\)\\{(.*)\\}`))[1].replace(/\s/g, "");
  const seen = hash("../cielo/rain.js", "wetHash");
  assert.equal(seen, hash("../graficos/post.js", "ssrHash"));
  assert.ok(!seen.includes("sin("), "el seno da distinto en cada GPU");
  // La cuenta del sombreador, en fp32, contra hash2 (con celdas negativas y lejos del origen).
  const f = Math.fround,
    fract = (v) => f(v - Math.floor(v));
  assert.equal(seen, "vec3p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);returnfract((p3.x+p3.y)*p3.z);");
  for (const [x, y] of [[0, 0], [12, -7], [-431, 902], [5210, -3377]]) {
    let a = fract(f(x * f(0.1031))),
      b = fract(f(y * f(0.1031))),
      c = a;
    const d = f(f(f(a * f(b + f(33.33))) + f(b * f(c + f(33.33)))) + f(c * f(a + f(33.33))));
    (a = f(a + d)), (b = f(b + d)), (c = f(c + d));
    assert.equal(fract(f(f(a + b) * c)), hash2(x, y));
  }
});
test("pozos de tierra: los mismos siempre, separados, de 3 a 7,5 cm y sin escalones", async () => {
  const { crater, POZOS } = await import("./surface.js");
  let hay = 0, max = 0, salto = 0, antes = 0;
  for (let z = -30; z < 30; z += 0.5) for (let x = -60, h; x < 60; x += 0.05) {
    h = crater(x, z, POZOS[0][1]);
    hay += h > 0; max = Math.max(max, h); if (x > -60) salto = Math.max(salto, Math.abs(h - antes)); antes = h;
  }
  const parte = hay / (120 * 2400);
  assert.ok(parte > 0.003 && parte < 0.02, "cubren " + parte);
  assert.ok(max > 0.04 && max < 0.08 && salto < 0.016, max + " " + salto);
});

test("un acceso de tierra pegado a la ruta no tapa el asfalto", async () => {
  const { asfaltoAlLado, libreDeAsfalto } = await import("./surface.js");
  const ruta = [-100, 0, 100, 0, 7.3, "primary"], cruza = [0, -50, 0, 50, 7, "primary"], acceso = Object.assign([-20, 5, 20, 5, 5, "service"], { dirt: true }),
    seg = new Map([["0,0", [ruta, cruza, acceso]]]);
  const junto = asfaltoAlLado(acceso, 5, 5, 7, seg);
  assert.deepEqual(junto, [ruta]);
  const [a, b] = libreDeAsfalto(junto, 5, 5, 1, 0, 3);
  // La ruta termina en z = 3,65: a 1,35 m del eje del acceso.
  assert.ok(a > -1.7 && a < -1.2 && b === 3, a + " a " + b);
  assert.deepEqual(libreDeAsfalto(junto, 5, 0, 1, 0, 3), [0, 0]);
});
