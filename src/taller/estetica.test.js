import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { auto, GARAJE } from "../../survey/autos-nodo.mjs";
import { COLORES, FABRICA, JUEGOS, MEDIDAS, OPCIONES, alaDe, deFabrica, limpia, patente } from "./estetica.js";
import { Molde } from "./molde.js";
import { arma } from "./piezas.js";
import { llanta, freno, parte } from "./llantas.js";
import { atraviesa, Holgura, RECORRIDO } from "../fisica/ruedas.js";
import { STOCK, tuned } from "./tune.js";
import { Chapa } from "../choques/chapa.js";

const moldeDe = (m) => new Molde(m.body.clone().rotateY(Math.PI), m.wheels.map((w) => ({ x: -w.x, y: w.y, z: -w.z, r: w.r })));

test("lo guardado roto o de otra versión da algo válido", () => {
  for (const e of [null, 3, "x", {}, { llanta: 99, caida: 1e9, trocha: -4, color: "rojo", numero: "a1b2c3d4", patente: "hola" }, { llanta: 1.5, color2: -1 }]) {
    const q = limpia(e);
    assert.deepEqual(Object.keys(q), Object.keys(FABRICA));
    for (const [k, o] of Object.entries(OPCIONES)) assert.ok(o.levels[q[k]], k);
    for (const [k, o] of Object.entries(MEDIDAS)) assert.ok(q[k] >= o.range[0] && q[k] <= o.range[1], k);
    for (const k of Object.keys(COLORES)) assert.ok(q[k] === null || (q[k] >= 0 && q[k] <= 0xffffff), k);
  }
  assert.ok(deFabrica(limpia({ color: 0xff0000 })) && !deFabrica(limpia({ neon: 1 })));
  for (const [n, j] of Object.entries(JUEGOS)) assert.deepEqual(limpia(j), { ...j }, n);
});
test("la patente, con los dos formatos argentinos y nada más", () => {
  for (const [a, b] of [["ab123cd", "AB 123 CD"], ["AB 123 CD", "AB 123 CD"], ["abc-123", "ABC 123"], ["ABC1234", ""], ["A123BCD", ""], ["", ""], ["AB12CD", ""], ["ñb123cd", ""]]) assert.equal(patente(a), b, a);
});
test("el alerón: el elegido, y si no el de la puesta a punto", () => {
  assert.deepEqual([0, 1, 2].map((a) => alaDe(FABRICA, a)), [0, 1, 3]);
  assert.equal(alaDe({ ...FABRICA, ala: 1 }, 2), 0);
  assert.equal(alaDe({ ...FABRICA, ala: 4 }, 0), 3);
});

const TODAS = [];
for (const k of ["labio", "faldon", "difusor", "toma", "cano", "auxiliares", "barrero", "portaequipaje", "enganche"]) for (let i = 1; i < OPCIONES[k].levels.length; i++) TODAS.push([k + i, { ...FABRICA, [k]: i }, 0]);
for (let a = 1; a < OPCIONES.ala.levels.length - 1; a++) TODAS.push(["ala" + a, FABRICA, a]);
for (const p of ["AB 123 CD", "ABC 123"]) TODAS.push(["patente", { ...FABRICA, patente: p }, 0]);
for (const nombre of GARAJE)
  test(`${nombre}: cada pieza calza en la chapa`, async () => {
    const m = await auto(nombre), M = moldeDe(m), cuello = -(m.cabina?.zf ?? 1), r = M.eje0.r;
    for (const [cual, e, ala] of TODAS) {
      const { malla, bocas } = arma(M, e, { uv: [0.5, 0.5], cuello, cual: ala }), g = malla.geometria(), p = g.attributes.position.array, B = new T.Box3().setFromArray(p), n = p.length / 9;
      assert.ok(n > 10 && n < 9000, `${cual}: ${n} triángulos`);
      for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite), cual + ": NaN");
      // Bajado al mínimo no toca el piso, y no sale más de lo que sale una pieza de verdad.
      assert.ok(B.min.y - 0.07 > 0.015, `${cual}: a ${((B.min.y - 0.07) * 100).toFixed(1)} cm del piso con -70 mm`);
      assert.ok(B.min.z > M.z0 - 0.11 && B.max.z < M.z1 + 0.2, `${cual}: largo ${B.min.z.toFixed(2)} ${B.max.z.toFixed(2)}`);
      assert.ok(B.max.x < 1.02 && B.min.x > -1.02, `${cual}: ancho ${B.max.x.toFixed(2)}`);
      assert.ok(B.max.y < M.tope + 0.24, `${cual}: alto`);
      // Cada parte toca la chapa: ninguna flota. Alguno de sus puntos, a menos de 6 cm.
      const V = ["frente", "cola", "der", "izq", "arriba"].map((k) => M.v(k));
      let toca = 0;
      for (let i = 0; i < p.length; i += 3) {
        const [x, y, z] = [p[i], p[i + 1], p[i + 2]];
        if (Math.abs(V[0].en(x, y) - z) < 0.06 || Math.abs(V[1].en(x, y) - z) < 0.06 || Math.abs(V[2].en(z, y) - x) < 0.06 || Math.abs(V[3].en(z, y) - x) < 0.06 || Math.abs(V[4].en(x, z) - y) < 0.03) toca++;
      }
      assert.ok(toca > 8, `${cual}: flota (${toca} puntos cerca de la chapa)`);
      // Ni se mete en las ruedas, con la suspensión hundida.
      if (cual !== "patente")
        for (let i = 0; i < p.length; i += 3)
          for (const w of M.ruedas) {
            const d = Math.hypot(p[i + 2] - w.z, p[i + 1] - w.y);
            assert.ok(!(d < r + 0.004 && Math.abs(p[i]) > Math.abs(w.x) - 0.1), `${cual}: en la rueda (${p[i].toFixed(2)}, ${p[i + 1].toFixed(2)}, ${p[i + 2].toFixed(2)})`);
          }
      if (bocas) for (const b of bocas) assert.ok(b.y > 0.09 && Number.isFinite(b.x + b.z), cual);
    }
  });
for (const nombre of GARAJE)
  test(`${nombre}: con caída y trocha la rueda no sale de la chapa`, async () => {
    const m = await auto(nombre);
    for (const [caida, trocha] of [[4, 30], [0, 30], [4, 0], [2, 15]]) {
      const H = new Holgura(m, { caida: (caida * Math.PI) / 180, trocha: trocha / 1000 }), C = tuned(nombre, { ...STOCK, altura: -70, direccion: 1 }), lleno = -C.ride + C.travel + RECORRIDO;
      let peor = 0;
      for (let d = -0.05; d <= lleno; d += 0.017)
        for (const giro of [-1, -0.4, 0, 0.4, 1])
          m.wheels.forEach((w, i) => {
            const q = H.acomoda(i, d, w.z > 0 ? giro * C.steer : 0);
            peor = Math.max(peor, atraviesa(H.eje(i).chapa, w, q));
          });
      assert.ok(peor < 0.004, `caída ${caida}, trocha ${trocha}: asoma ${(1000 * peor).toFixed(1)} mm`);
    }
  });
test("el labio de adelante sale de un solo escalón del paragolpes", async () => {
  // Renault 9 y Fuego: en el medio seguía al paragolpes y a los costados a lo de abajo, 18 cm más atrás, y quedaba hecho una ve.
  for (const n of GARAJE) {
    const b = moldeDe(await auto(n)).borde(-1).filter((q) => Math.abs(q.x) < 0.4);
    for (let i = 1; i < b.length; i++) assert.ok(Math.abs(b[i].z - b[i - 1].z) < 0.04 && Math.abs(b[i].y - b[i - 1].y) < 0.05, `${n}: escalón en x ${b[i].x.toFixed(2)}`);
  }
});
test("las llantas: el mismo radio y ancho que la rueda, con goma alrededor", () => {
  for (const [r, rim, ancho] of [[0.27, 0.6, 0.165], [0.31, 0.68, 0.19], [0.37, 0.62, 0.24]])
    for (let estilo = 1; estilo < OPCIONES.llanta.levels.length; estilo++)
      for (let mas = 0; mas < 4; mas++) {
        const R = parte(r, rim, mas), g = llanta({ r, rim: R, ancho, estilo }).geometria(), p = g.attributes.position;
        let q = 0, x = 0;
        for (let i = 0; i < p.count; i++) (q = Math.max(q, Math.hypot(p.getY(i), p.getZ(i)))), (x = Math.max(x, Math.abs(p.getX(i))));
        assert.ok(Math.abs(q - r) < 1e-5 && x <= ancho / 2 + 1e-6, `${estilo}: ${q} ${x}`);
        assert.ok(r - r * R >= 0.0499 && g.attributes.normal.array.every(Number.isFinite) && p.count < 40000, "" + p.count);
        // El freno entra adentro de la llanta y detrás de los rayos.
        const f = freno({ r, rim: R, ancho, color: 0xff0000 }).geometria().attributes.position;
        for (let i = 0; i < f.count; i++) assert.ok(Math.hypot(f.getY(i), f.getZ(i)) < r * R - 0.02 && f.getX(i) < ancho / 2 - 0.05);
      }
});
test("con el paragolpes que se suelta se va el labio, y arreglado vuelve", async () => {
  const m = await auto("gol"), M = moldeDe(m), g = m.body.clone().rotateY(Math.PI), { malla, de } = arma(M, { ...FABRICA, labio: 2, faldon: 1 }, { uv: [0.5, 0.5], cuello: -1 }),
    x = new T.Mesh(malla.geometria()), c = new Chapa([new T.Mesh(g)]), sano = x.geometry.attributes.position.array.slice();
  x.userData.de = de;
  c.agrega(x);
  assert.ok(c.suelta("paragolpesD"));
  const P = x.geometry.attributes.position.array, [a, b] = de.paragolpesD[0];
  for (let v = 3 * a; v < 3 * b; v++) assert.equal(P[v], P[3 * a + (v % 3)]);
  assert.deepEqual(P.slice(3 * b), sano.slice(3 * b));
  c.aplaste("a", { nx: 0, nz: 1, c: M.z0, t0: -0.8, t1: 0.8, y0: 0, y1: 1.5 }, 0.4);
  c.rehace();
  c.arregla();
  assert.deepEqual(P, sano);
  c.agrega(null);
  assert.equal(c.mallas.length, 1);
});
