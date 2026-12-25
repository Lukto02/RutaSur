// El detalle del auto propio que se arma por código, en los ocho modelos: lo de abajo, el escape, el capó y las puertas que se abren, los
// limpiaparabrisas y las letras de la cubierta.
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { auto, GARAJE } from "../../survey/autos-nodo.mjs";
import { cabinaDe } from "../graficos/cine-autos.js";
import { Molde } from "../taller/molde.js";
import { portaequipaje } from "../taller/piezas.js";
import { reposo } from "../taller/pintura.js";
import { Aberturas, ABERTURAS, dentro, escondido, forroCapo, hundida, UA, vano } from "./aberturas.js";
import { Chapa } from "../choques/chapa.js";
import { bajos, cola } from "./bajos.js";
import { bits, TEXTO } from "./cubierta.js";
import { escapeDe, ESCAPES } from "./escapes.js";
import { barre, escobillas, escobillasDe, Motor, vidrio } from "./limpiaparabrisas.js";
import { Malla } from "../taller/molde.js";
import { rodeaCabina } from "./opticas.js";
import { MODELS } from "./models.js";

const moldeDe = (m) => new Molde(m.body.clone().rotateY(Math.PI), m.wheels.map((w) => ({ x: -w.x, y: w.y, z: -w.z, r: w.r }))),
  uv = [0.5, 0.5],
  sano = (g, que) => { for (const [k, a] of Object.entries(g.attributes)) assert.ok(a.array.every(Number.isFinite), `${que}: NaN en ${k}`); return g.attributes.position.array; };

test("las letras de la cubierta: todas dibujadas y sin marca", () => {
  assert.equal(bits.length, TEXTO.length);
  [...TEXTO].forEach((l, i) => assert.ok(Number.isInteger(bits[i]) && (l === " " ? bits[i] === 0 : bits[i] > 0 && bits[i] < 32768), `"${l}"`));
  assert.match(TEXTO, /^RADIAL \d+\/\d+ R\d+ - TUBELESS $/);
});
test("el escape: una punta con dirección unitaria en todos, y la del taller manda", () => {
  for (const n of [...GARAJE, "otro"]) {
    const { bocas, trae } = escapeDe(n);
    assert.ok(bocas.length && typeof trae === "boolean", n);
    for (const b of bocas) assert.ok(Math.abs(Math.hypot(...b.dir) - 1) < 1e-9 && b.dir[2] > 0.5 && b.r > 0.01 && b.y > 0.1, n);
  }
  const e = escapeDe("gol", [{ x: 0.8, y: 0.2, z: 0.5, lado: 1 }], 3);
  assert.ok(e.tipo === 3 && !e.trae && e.bocas[0].dir[0] > 0.8);
});
test("los limpiaparabrisas: paran sin lluvia y barren más rápido cuanto más llueve", () => {
  const vueltas = (lluvia) => { const m = new Motor(); let n = 0, antes = 0; for (let t = 0; t < 30; t += 1 / 60) { const a = m.anda(1 / 60, lluvia); if (a > 0.5 && antes <= 0.5) n++; antes = a; } return n; };
  const [cero, garua, lluvia, aguacero] = [0, 0.15, 0.5, 0.9].map(vueltas);
  assert.ok(cero === 0 && garua > 3 && lluvia > 2 * garua && aguacero > 1.4 * lluvia, [cero, garua, lluvia, aguacero].join());
  // Se corta la lluvia a mitad de camino: termina la pasada y queda acostado.
  const m = new Motor();
  for (let t = 0; t < 0.4; t += 0.02) m.anda(0.02, 0.5);
  let a = 1;
  for (let t = 0; t < 3; t += 0.02) a = m.anda(0.02, 0);
  assert.equal(a, 0);
});

test("el portaequipaje va arriba del techo y no parado en la luneta", async () => {
  for (const n of GARAJE) {
    const M = moldeDe(await auto(n)), m = new Malla(uv), alto = M.bordes().techo.alto;
    portaequipaje(M, m, 1);
    const q = new T.Box3().setFromArray(sano(m.geometria(), "barras"));
    assert.ok(q.min.y > alto - 0.13 && q.max.y < alto + 0.08, `${n}: de ${(q.min.y - alto).toFixed(2)} a ${(q.max.y - alto).toFixed(2)} m del techo`);
  }
});
test("el vidrio de los espejos no es del color del auto", async () => {
  for (const n of ["gol", "corolla"]) {
    const A = (await auto(n)).body.attributes, p = A.position.array;
    let vidrio = 0;
    for (let i = 0; i < p.length / 3; i += 3) if (A.rm.getY(i) > 0.9 && Math.abs(p[3 * i]) > 0.74 && p[3 * i + 1] > 0.86 && p[3 * i + 2] > 0.3 && p[3 * i + 2] < 0.6) vidrio++;
    assert.ok(vidrio >= 8, `${n}: ${vidrio}`);
  }
});

for (const n of GARAJE)
  test(`${n}: lo de abajo, el capó, las puertas y los limpiaparabrisas calzan`, async () => {
    const m = await auto(n), c = cabinaDe(m.body), M = moldeDe(m), g = m.body.clone().rotateY(Math.PI), A = ABERTURAS[n];
    // Abajo: entre los costados, sin tocar el piso, y la punta del escape donde dice la tabla.
    const b = bajos(M, n, { uv }).geometria(), p = sano(b, "bajos");
    assert.ok(p.length / 9 < 5000, `${p.length / 9} triángulos abajo`);
    let bajo = 9, ancho = 0;
    for (let i = 0; i < p.length; i += 3) (bajo = Math.min(bajo, p[i + 1])), (ancho = Math.max(ancho, Math.abs(p[i])));
    assert.ok(bajo > 0.085, `a ${(100 * bajo).toFixed(1)} cm del piso`);
    assert.ok(ancho < M.eje0.x + 0.12, `ancho ${ancho.toFixed(2)}`);
    const punta = new Malla(uv);
    if (cola(punta, n)) { const q = new T.Box3().setFromArray(sano(punta.geometria(), "punta")), e = ESCAPES[n]; assert.ok(q.expandByScalar(0.03).containsPoint(new T.Vector3(e.x, e.y, e.z))); }
    // El vano: debajo del capó cerrado y adentro de su contorno.
    for (const prep of [0, 3]) {
      const v = sano(vano(M, n, { uv, prep }).geometria(), "vano");
      let asoma = 0;
      // Contra lo más alto a 2 cm: el canto doblado corre justo por donde la chapa cae a pique, y ahí un punto solo no dice nada.
      for (let i = 0; i < v.length; i += 3) { const y = M.cresta(v[i], v[i + 2]); if (v[i + 1] > y + 0.004) asoma++; }
      assert.ok(asoma / (v.length / 3) < 0.01, `vano ${prep}: ${asoma} de ${v.length / 3} asoman del capó`);
    }
    const f = sano(forroCapo(M, n, uv).geometria(), "forro");
    // Ninguna costilla cuelga: todo el forro, a un dedo de la chapa.
    for (let i = 0; i < f.length; i += 3) assert.ok(f[i + 1] > M.arriba(f[i], f[i + 2], 0.03) - 0.12, `una costilla cuelga en ${f[i].toFixed(2)}, ${f[i + 2].toFixed(2)}`);
    for (let i = 0; i < f.length; i += 3) assert.ok(f[i + 1] < M.cresta(f[i], f[i + 2]) + 0.012, "el forro atraviesa el capó");
    // Lo que se lleva el capó: sólo chapa que mira para arriba, nada de la trompa parada.
    const r = g.attributes.position.array, no = g.attributes.normal.array, U = [[A.capo[0][0], -0.01], ...A.capo.slice(1, -1), [A.capo.at(-1)[0], -0.01]], [[z0, y0], [z1, y1]] = A.y;
    let suyos = 0, parados = 0;
    // Nada del modelo queda tapando el vano ni el forro: ni la segunda chapa del Corolla ni la aleta del 208. Y la piel no se marca.
    const h = reposo(g.clone()), marcados = escondido(h, M, n), w = h.attributes.reposo.array, ti = g.attributes.tint;
    assert.equal(escondido(h, M, n), 0, "marcar dos veces");
    let tapa = 0, piel = 0;
    for (let i = 0, k = 3; i < r.length; i += 9, k += 12) {
      const [x, y, z] = [0, 1, 2].map((c) => (r[i + c] + r[i + 3 + c] + r[i + 6 + c]) / 3), S = new T.Triangle(new T.Vector3().fromArray(r, i), new T.Vector3().fromArray(r, i + 3), new T.Vector3().fromArray(r, i + 6)).getArea();
      if (w[k] > 3.5) { if (M.cresta(x, z, 0.01) - y < 0.002 && no[i + 1] > 0.5) piel += S; }
      else if (ti.getX(i / 3) < 0.5 && y > y0 + ((z - z0) * (y1 - y0)) / (z1 - z0) && z > z0 + 0.24 && z < z1 - 0.1 && dentro(U, z, Math.abs(x)) && M.cresta(x, z, 0.01) - y > 0.03) tapa += S;
    }
    assert.ok(tapa < 0.01 && piel < 0.004, `${marcados} marcados; ${(1e4 * tapa).toFixed(0)} cm² tapando, ${(1e4 * piel).toFixed(0)} de la piel`);
    for (let i = 0; i < r.length; i += 9) {
      const [x, y, z] = [0, 1, 2].map((k) => (r[i + k] + r[i + 3 + k] + r[i + 6 + k]) / 3);
      if (y < y0 + ((z - z0) * (y1 - y0)) / (z1 - z0) || !dentro(U, z, Math.abs(x))) continue;
      const a = new T.Triangle(new T.Vector3().fromArray(r, i), new T.Vector3().fromArray(r, i + 3), new T.Vector3().fromArray(r, i + 6)).getArea();
      suyos += a;
      if (no[i + 2] < -0.9) parados += a;
    }
    assert.ok(suyos > 0.5 && parados < 0.06 * suyos, `capó de ${suyos.toFixed(2)} m², ${parados.toFixed(3)} parados`);
    // Los limpiaparabrisas, sobre el vidrio en todo el recorrido.
    // (medido sin las del modelo, que se sacan).
    const fijas = escobillasDe(n, g), limpia = new T.BufferGeometry();
    for (const [k, a] of Object.entries(g.attributes)) { const q = a.itemSize * 3, arr = []; for (let t = 0; t < r.length / 9; t++) if (!fijas.has(t)) for (let i = 0; i < q; i++) arr.push(a.array[q * t + i]); limpia.setAttribute(k, new T.BufferAttribute(new Float32Array(arr), a.itemSize)); }
    const V = vidrio(M, -c.zf), e = escobillas(V, uv), l = [], S = new Molde(limpia, M.ruedas);
    // (la Fuego y el 405 no traen chapa entre el capó y el vidrio: ahí abajo está el piso, no el vidrio).
    let hueco = 0;
    for (const a of [0, 0.3, 0.6, 1]) {
      barre(e, V, a);
      const q = sano(e, "escobillas");
      for (let i = 0; i < q.length; i += 3) { const d = (q[i + 1] - S.arriba(q[i], q[i + 2], 0.015)) * V.n[1]; if (d > 0.25) hueco++; else if (Number.isFinite(d)) l.push(d); }
    }
    assert.ok(hueco < 0.25 * l.length, `${hueco} de ${l.length} sobre un hueco`);
    l.sort((a, b) => a - b);
    const en = (k) => l[Math.floor(k * (l.length - 1))];
    assert.ok(en(0.03) > -0.02 && en(0.5) > 0 && en(0.97) < 0.045, `a ${[0.03, 0.5, 0.97].map((k) => (100 * en(k)).toFixed(1)).join(" / ")} cm del vidrio`);
    // Y los del modelo se sacan sin llevarse otra cosa.
    const rm = g.attributes.rm.array;
    if (["gol", "corolla", "furgon"].includes(n)) assert.ok(fijas.size > 150 && fijas.size < 540, "" + fijas.size);
    for (const t of fijas) assert.ok(rm[6 * t] > 0.5, "se llevó un vidrio o la chapa");
  });

test("el capó y las puertas: cerrados no dibujan nada, y abiertos los sigue lo de adentro", async () => {
  const m = await auto("gol"), g = reposo(m.body.clone().rotateY(Math.PI)), real = new T.Mesh(g, new T.MeshBasicMaterial()), M = moldeDe(m),
    A = new Aberturas({ nombre: "gol", model: m, real, molde: () => M, chapaPropia: () => new T.MeshBasicMaterial(), ancho: 0.8 }), I = new T.Matrix4();
  A.anda();
  assert.ok(!real.children.length && UA.abreQ.value.x === 0);
  A.pone("puertaI", 1);
  A.anda();
  assert.ok(UA.abreQ.value.y === 1 && UA.abreQ.value.x === 0 && real.children.length === 2);
  // La punta de atrás de la puerta sale para afuera; la bisagra no se mueve.
  const q = new T.Vector3(-0.78, 0.7, 0.28).applyMatrix4(A.matriz("puertaI", I));
  assert.ok(q.x < -1.5, "se abre para adentro: " + q.x);
  A.pone("puertaI", 0);
  A.anda();
  assert.ok(real.children.every((o) => !o.visible) && A.matriz("puertaI", I).equals(new T.Matrix4()));
  A.pone("capo", 1);
  A.anda({ sinCapo: true });
  assert.equal(UA.abreQ.value.x, 0, "un capó que se soltó no se abre");
  A.dispose();
  assert.equal(real.children.length, 0);
});
test("un frontal fuerte hace saltar el capó: queda entreabierto; uno flojo no lo mueve", () => {
  const A = Object.create(Aberturas.prototype), anda = (hondo, v = 0) => { let a = 0, alto = 0; for (let t = 0; t < 4; t += 0.02) alto = Math.max(alto, (a = A.salta(hondo, 0.02, v))); return [a, alto]; };
  assert.deepEqual(anda(0.2), [0, 0]);
  const [quieto, alto] = anda(0.42);
  assert.ok(quieto > 0.12 && quieto < 0.35 && alto > quieto + 0.05, `queda en ${quieto}, saltó hasta ${alto}`);
  const [, andando] = anda(0.42, 30);
  assert.ok(andando < 0.6, "no se abre andando: " + andando);
  assert.equal(anda(0)[0], 0, "arreglado, se cierra");
});
test("con la trompa hundida el motor no sale por la parrilla", async () => {
  for (const n of ["gol", "r12", "p208"]) {
    const m = await auto(n), M = moldeDe(m), real = new T.Mesh(reposo(m.body.clone().rotateY(Math.PI)), new T.MeshBasicMaterial()), C = new Chapa([real]);
    assert.ok(hundida(real.geometry, n) < 1e-6);
    C.aplaste("x", { nx: 0, nz: 1, c: C.M.z0 + 0.02, t0: -0.9, t1: 0.9, y0: 0.1, y1: 1 }, 0.42);
    C.bollo(-0.4, 0.6, C.M.z0 + 0.4, new T.Vector3(0, 0, 1), 0.2, 0.5, 0.6);
    C.rehace();
    const d = hundida(real.geometry, n);
    assert.ok(d > 0.3 && d < 0.75, `${n}: ${d.toFixed(2)}`);
    const A = new Aberturas({ nombre: n, model: m, real, molde: () => M, chapaPropia: () => new T.MeshBasicMaterial(), ancho: 0.8 });
    for (let i = 0; i < 60; i++) A.anda({ hondo: 0.42, dt: 0.05 });
    const v = A.partes.capo.fijo, p = v.geometry.attributes.position.array, B = new Molde(real.geometry, M.ruedas).v("frente");
    v.updateMatrix();
    let asoma = 0, q = new T.Vector3();
    for (let i = 0; i < p.length; i += 3) { q.fromArray(p, i).applyMatrix4(v.matrix); const z = B.en(q.x, q.y); if (q.y < 0.72 * M.arriba(0, -1.3) + 0.1 && z - q.z > 0.02) asoma++; }
    assert.ok(asoma / (p.length / 3) < 0.03, `${n}: ${asoma} de ${p.length / 3} por delante de la trompa`);
  }
});
test("con la cámara de adentro, los parantes y el techo cuentan como revés; los espejos y el capó, no", async () => {
  assert.deepEqual(rodeaCabina(null), [0, 0, 0, 0]);
  for (const n of GARAJE) {
    const { body } = await auto(n),
      [x, y, z0, z1] = rodeaCabina(cabinaDe(body)),
      p = body.attributes.position,
      en = (i) => Math.abs(p.getX(i)) < x && p.getY(i) > y && -p.getZ(i) > z0 && -p.getZ(i) < z1;
    let techo = 0, quedan = 0, capo = 0;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > y + 0.2 && -p.getZ(i) < z1 && Math.abs(p.getX(i)) < 0.6) techo++, (quedan += !en(i));
      if (-p.getZ(i) < z0 - 0.02) capo += en(i);
    }
    assert.ok(techo > 100 && quedan < 0.02 * techo, `${n}: ${quedan} de ${techo} del techo afuera`);
    assert.equal(capo, 0);
    const e = MODELS[n].espejo;
    if (e) assert.ok(x < e[2] + 0.01, `${n}: el espejo empieza en ${e[2]} y la cabina llega a ${x}`);
  }
});
test("la versión de lejos tiene las ruedas donde las tiene la de cerca", async () => {
  // En la del Argo la cubierta venía soldada al guardabarros y la rueda quedaba 19 cm adelante.
  for (const n of GARAJE) {
    const a = await auto(n), b = await auto(n, { lod: true });
    a.wheels.forEach((w, i) => assert.ok(b.wheels[i] && ["x", "y", "z", "r"].every((k) => Math.abs(w[k] - b.wheels[i][k]) < 0.035), `${n}: ${["x", "y", "z", "r"].map((k) => (w[k] - b.wheels[i][k]).toFixed(3))}`));
  }
});
test("por el pasarruedas no se ve para el otro lado", async () => {
  // Peugeot 404 y 405 y Renault 4: el arco estaba bien y atrás no había nada, o había pedazos sueltos de chapa clara.
  for (const n of GARAJE) {
    const m = await auto(n), p = m.body.attributes.position.array;
    for (const w of m.wheels.filter((w) => w.x > 0)) {
      let pasa = 0, cuantos = 0;
      for (let g = 30; g <= 150; g += 10) {
        const y = w.y + (w.r + 0.025) * Math.sin((g * Math.PI) / 180), z = w.z + (w.r + 0.025) * Math.cos((g * Math.PI) / 180);
        let hay = false;
        for (let i = 0; i < p.length && !hay; i += 9) {
          const d = (a, b) => (p[i + b + 2] - p[i + a + 2]) * (y - p[i + a + 1]) - (p[i + b + 1] - p[i + a + 1]) * (z - p[i + a + 2]), q = [d(0, 3), d(3, 6), d(6, 0)];
          hay = (q.every((k) => k >= 0) || q.every((k) => k <= 0)) && p[i] + p[i + 3] + p[i + 6] > 0.9;
        }
        cuantos++;
        if (!hay) pasa++;
      }
      assert.ok(pasa <= 1, `${n}, rueda ${w.z > 0 ? "de adelante" : "de atrás"}: se ve por ${pasa} de ${cuantos}`);
    }
  }
});
