import { test } from "node:test";
import assert from "node:assert/strict";
import { codo, CUNETA, cuadra, cunetaDeCiudad, desgasteDeCiudad, leer, libre, llevaCuneta, pone, poneArco, reja, solera, tapa, uvDe } from "./asfalto-ciudad.js";

const lote = () => ({ t: [], tri(a, b, c, color, uv) { this.t.push({ p: [a, b, c], uv }); } });
const pt = (t, o, h) => [t, h, o];

test("el uv se lee igual de como se escribió, en precisión simple", () => {
  for (const w of [5.4, 7.2, 14.2, 38.6]) for (const lados of [0, 1, 2, 3]) for (const n of [1, 2, 6]) for (const s of [0, 12.3, 30.5]) for (const o of [-w / 2, 0, w / 2]) {
    const q = leer(...uvDe(o, s, w, n, lados).map(Math.fround));
    assert.deepEqual([q.lados, q.n, q.w], [lados, n, w]);
    assert.ok(Math.abs(q.o - o) < 1e-3 && Math.abs(q.s - s) < 0.01, JSON.stringify(q));
  }
});
test("un trozo de calzada no se confunde con hormigón, banquina ni ruta, y no cambia de código adentro", () => {
  for (let t = 0; t < 90; t += 6) {
    const l = lote();
    pone(l, pt, t - 0.45, t + 6.45, 9, 2, 3, 0x454950);
    const V = l.t.flatMap(({ uv }) => [0, 1, 2].map((k) => leer(uv[k * 2], uv[k * 2 + 1])));
    assert.ok(l.t.every(({ uv }) => uv.every((v, k) => k % 2 === 0 || v < -20)));
    assert.equal(new Set(V.map((v) => [v.w, v.n, v.lados].join())).size, 1);
    assert.ok(V.every((v) => v.s >= 0 && v.s < 31));
  }
});
test("dos trozos seguidos siguen la misma cuenta a lo largo", () => {
  const a = lote(), b = lote();
  pone(a, pt, 5.55, 12.45, 9, 2, 0, 0);
  pone(b, pt, 11.55, 18.45, 9, 2, 0, 0);
  const s = (l, k) => leer(...l.t[0].uv.slice(k * 2, k * 2 + 2)).s;
  assert.ok(Math.abs(s(a, 1) - 0.9 - s(b, 0)) < 1e-6);
});
test("el arco de la esquina lleva la solera pegada al cordón", () => {
  const l = lote(), A = [[0, 0, 0], [1, 0, 0]], B = [[0, 0, CUNETA], [1, 0, CUNETA]];
  poneArco(l, A, B, 0);
  const q = leer(l.t[0].uv[0], l.t[0].uv[1]), r = leer(l.t[0].uv[4], l.t[0].uv[5]);
  assert.ok(Math.abs(q.w / 2 + q.o) < 1e-9 && Math.abs(r.w / 2 + r.o - CUNETA) < 1e-9 && q.lados === 1);
});
test("cordón cuneta: por calle entera, no en la Capital ni en tierra, hormigón o puentes", () => {
  const de = (kind, name, extra) => Object.assign([0, 0, 1, 1, 8, kind], { name }, extra),
    cuenta = (kind) => Array.from({ length: 200 }, (_, k) => llevaCuneta(de(kind, "Calle " + k), 0.5, false)).filter(Boolean).length;
  assert.ok(cuenta("minor") > cuenta("secondary") && cuenta("secondary") > cuenta("primary") && cuenta("minor") > 120);
  assert.ok(!llevaCuneta(de("minor", "A"), 0, true));
  for (const k of ["dirt", "concrete", "sett", "bridge", "ramp"]) assert.ok(!llevaCuneta(de("minor", "A", { [k]: 1 }), 0, false));
  assert.ok(!llevaCuneta(de("motorway", "A"), 0, false));
});
test("los pedazos de sombreador cierran sus llaves", () => {
  for (const s of [desgasteDeCiudad, cunetaDeCiudad]) {
    assert.equal(s.split("{").length, s.split("}").length);
    assert.equal(s.split("(").length, s.split(")").length);
    assert.equal(s.split("#if").length, s.split("#endif").length);
  }
});
test("la reja del sumidero entra en la solera y queda por encima del asfalto", () => {
  const l = lote();
  reja(l, pt, 10);
  assert.equal(l.t.length, 14);
  for (const { p } of l.t) for (const [t, h, o] of p) assert.ok(t >= 10 && t <= 11.4 && h > 0 && o > 0 && o < CUNETA);
});
test("ninguna exponencial del sombreador puede irse a infinito fuera de la calzada", () => {
  // Lo de adentro de cada exp( es un cuadrado (pow(..., 2.)) o está acotado con max(0., ...).
  for (const s of [desgasteDeCiudad, cunetaDeCiudad]) for (const m of s.replace(/\/\/.*/g, "").matchAll(/exp\(-(.{8})/g)) assert.match(m[1], /^(pow\(|max\(0\.)/, m[0]);
});
test("la tapa de cloaca: collar, tapa y nervios, cada uno sobre el anterior y adentro de él", () => {
  const l = lote();
  tapa(l, pt, 0.7);
  assert.equal(l.t.length, 22);
  const radio = (a, b) => Math.max(...l.t.slice(a, b).flatMap(({ p }) => p.map(([t, , o]) => Math.hypot(t, o)))),
    alto = (n) => l.t[n].p[0][1];
  assert.ok(radio(0, 8) > radio(8, 16) && radio(8, 16) > radio(16, 22));
  assert.ok(alto(0) < alto(8) && alto(8) < alto(16));
});

// Una cuadra de cuatro tramos (el tercero dibujado al revés) entre dos esquinas, y otra después de la segunda.
const calle = (x0, x1) => Object.assign([x0, 0, x1, 0, 7, "minor"], {});
const red = () => {
  const t = [calle(0, 30), calle(30, 50), calle(80, 50), calle(80, 100)],
    otras = [calle(0, -50), Object.assign([0, 0, 0, 60, 7, "minor"], {}), calle(100, 200), Object.assign([100, 0, 100, 60, 7, "minor"], {})],
    todas = [...t, ...otras];
  return { t, en: (x, z) => todas.filter((r) => (r[0] === x && r[1] === z) || (r[2] === x && r[3] === z)) };
};
test("la cuadra llega de esquina a esquina y sabe qué tramo va al revés", () => {
  const { t, en } = red();
  for (const desde of t) {
    const cad = cuadra(desde, en);
    assert.deepEqual(new Set(cad.map(([r]) => r)), new Set(t));
    const v = new Map(cad);
    assert.equal(v.get(t[0]), v.get(t[1]));
    assert.equal(v.get(t[0]), -v.get(t[2]));
    assert.equal(v.get(t[0]), v.get(t[3]));
  }
});
test("la solera va en la cuadra entera o no va: ni un lote vacío ni una plaza al medio la cortan", () => {
  const { t, en } = red(),
    cad = cuadra(t[0], en),
    x = (r, d) => r[0] + Math.sign(r[2] - r[0]) * d,
    si = () => true;
  assert.deepEqual(solera(cad, (r, d) => x(r, d) < 40 || x(r, d) > 70, si), { [-1]: true, 1: true });
  assert.deepEqual(solera(cad, (r, d) => x(r, d) < 20, si), { [-1]: false, 1: false }); // un pedazo suelto junto a la esquina, no
  // Un costado sin vereda en casi toda la cuadra: en el tramo al revés es el otro signo.
  assert.deepEqual(solera(cad, si, (r, s) => (r === t[2] ? s < 0 : s > 0)), { [-1]: false, 1: true });
});
test("la solera se corta donde empieza la otra calle y no el pedazo entero", () => {
  assert.deepEqual(libre(0, 6, () => false), [0, 6]);
  assert.equal(libre(0, 6, () => true), null);
  const [u, v] = libre(0, 6, (t) => t > 4.2);
  assert.ok(u === 0 && v > 3.6 && v <= 4.2, String(v));
  const [d, e] = libre(0, 6, (t) => t > 1 && t < 2);
  assert.ok(d >= 2 && d < 2.6 && e === 6);
});
test("el arco de afuera de un codo va del cordón de un tramo al del otro, por el lado de afuera", () => {
  // Llega del oeste y sale hacia el sur (z crece): afuera es el noreste.
  const [a, v] = codo({ dx: -1, dz: 0 }, { dx: 0, dz: 1 }),
    en = (k) => [Math.cos(a + v * k), Math.sin(a + v * k)];
  for (const [k, x, z] of [[0, 0, -1], [0.5, Math.SQRT1_2, -Math.SQRT1_2], [1, 1, 0]]) assert.ok(Math.hypot(en(k)[0] - x, en(k)[1] - z) < 1e-9, k + ": " + en(k));
});
