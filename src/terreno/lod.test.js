import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { alturas, CELDAS, clave, colorea, contorno, demDe, elige, fundido, grilla, indices, lado, LADO, matas, sobreMalla } from "./lod-malla.js";
import { Lejos } from "./lod.js";

const M = 2080, // lado de una tesela z14 a −31°
  U = 5245,
  V = 9711;
// Sierras de mentira: la altura depende sólo del lugar, así que cualquier diferencia entre trozos es de las cuentas.
const cerro = (u, v) => 900 + 500 * Math.sin(u * 0.9) * Math.cos(v * 0.7) + 120 * Math.sin(u * 6.1 + v * 4.3);
const dems = new Map();
function dem(z, x, y) {
  const k = z + "/" + x + "/" + y;
  if (!dems.has(k)) {
    const n = 128,
      s = lado(z),
      h = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = cerro((x + (i + 0.5) / n) * s, (y + (j + 0.5) / n) * s);
    dems.set(k, { h, n });
  }
  return dems.get(k);
}
const todo = () => true,
  tres = (i, j) => Math.abs(i - U) < 2 && Math.abs(j - V) < 2;

test("los trozos tapan todo el círculo una sola vez y dejan el lugar de las teselas cargadas", () => {
  const u = U + 0.3,
    v = V + 0.6,
    { dibujar } = elige(u, v, 12, todo, tres);
  for (let a = -11; a < 11; a += 0.37)
    for (let b = -11; b < 11; b += 0.41) {
      if (Math.hypot(a, b) > 11) continue;
      const n = dibujar.filter((t) => Math.floor((u + a) / lado(t.z)) === t.x && Math.floor((v + b) / lado(t.z)) === t.y).length;
      assert.equal(n, tres(Math.floor(u + a), Math.floor(v + b)) ? 0 : 1, a + "," + b);
    }
  assert.ok(dibujar.length < 135, String(dibujar.length));
  assert.ok(dibujar.every((t) => !t.tapado));
});

test("mientras falta un hijo se dibuja el de arriba, recortado donde ya hay teselas, y sin hueco", () => {
  const u = U + 0.3,
    v = V + 0.6,
    soloGrueso = (k) => k.startsWith("11/"),
    a = elige(u, v, 12, soloGrueso, tres);
  assert.ok(a.dibujar.length > 0 && a.dibujar.every((t) => t.z === 11));
  assert.ok(a.dibujar.some((t) => t.tapado));
  assert.ok(a.pedir.length > 40 && a.pedir[0].z === 12);
  // Falta uno solo de los finos: su padre entero, y nada de los hermanos encima.
  const falta = elige(u, v, 12, todo, tres).dibujar.find((t) => t.z === 14).clave,
    b = elige(u, v, 12, (k) => k !== falta, tres),
    [, x, y] = falta.split("/").map(Number);
  assert.ok(b.dibujar.some((t) => t.clave === clave(13, x >> 1, y >> 1)));
  assert.ok(!b.dibujar.some((t) => t.z === 14 && t.x >> 1 === x >> 1 && t.y >> 1 === y >> 1));
  assert.deepEqual(b.pedir.map((p) => p.clave), [falta]);
});

test("sin grietas: dos trozos vecinos tienen la misma altura en el borde, del mismo nivel o del de arriba", () => {
  const { dibujar } = elige(U + 0.3, V + 0.6, 12, todo, tres),
    u = U + 0.3,
    v = V + 0.6,
    mallas = new Map(dibujar.map((t) => [t.clave, alturas(t.z, t.x, t.y, M, dem)]));
  // La altura que se dibuja en un vértice: fundida por distancia como en el sombreador.
  const alto = (t, a, b) => {
    const s = lado(t.z),
      d = Math.hypot((t.x + a / CELDAS) * s - u, (t.y + b / CELDAS) * s - v),
      [e, f] = fundido(t.z),
      k = Math.min(1, Math.max(0, (d - e) / (f - e))),
      m = k * k * (3 - 2 * k),
      { alt } = mallas.get(t.clave),
      q = 2 * (b * LADO + a);
    return alt[q] * (1 - m) + alt[q + 1] * m;
  };
  let peor = 0,
    vistos = 0;
  for (const t of dibujar)
    for (const o of dibujar) {
      if (o.z > t.z || o.z < t.z - 1) continue;
      // El borde este de t contra el oeste de o, en los vértices de t que también son de o.
      const s = lado(t.z),
        S = lado(o.z);
      if ((t.x + 1) * s !== o.x * S || t.y * s < o.y * S || t.y * s >= (o.y + 1) * S) continue;
      const paso = t.z - o.z ? 2 : 1;
      for (let b = 0; b <= CELDAS; b += paso) {
        const B = (((t.y + b / CELDAS) * s) / S - o.y) * CELDAS;
        peor = Math.max(peor, Math.abs(alto(t, CELDAS, b) - alto(o, 0, B)));
        vistos++;
      }
    }
  assert.ok(vistos > 1000);
  assert.ok(peor < 0.01, peor + " m");
});

test("la altura del nivel de arriba cae sobre los triángulos del trozo grueso", () => {
  const z = 13,
    x = U >> 1,
    y = V >> 1,
    fino = alturas(z, x, y, M, dem),
    grueso = alturas(z - 1, x >> 1, y >> 1, M, dem);
  for (let b = 0; b <= CELDAS; b += 3)
    for (let a = 0; a <= CELDAS; a++) {
      const h = sobreMalla(grueso.alt, ((x & 1) * CELDAS + a) / 2, ((y & 1) * CELDAS + b) / 2);
      assert.ok(Math.abs(fino.alt[2 * (b * LADO + a) + 1] - h) < 0.01);
    }
});

test("malla: índices adentro, normales hacia arriba y la falda por fuera del borde", () => {
  const idx = indices(),
    pos = grilla(),
    n = pos.length / 3;
  assert.equal(n, LADO * LADO + 4 * CELDAS);
  assert.ok(idx.every((i) => i < n));
  // Primer triángulo, con z al sur: la cara mira para arriba.
  const P = (k) => [pos[3 * k], pos[3 * k + 1]],
    [a, b, c] = [idx[0], idx[1], idx[2]].map(P);
  assert.ok((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0);
  assert.equal(contorno().length, 4 * CELDAS);
  // demDe alcanza para todo lo que se lee.
  const pedidos = new Set(demDe(14, U, V).map((t) => t.join("/")));
  alturas(14, U, V, M, (z, x, y) => (assert.ok(pedidos.has([z, x, y].join("/")), [z, x, y].join("/")), dem(z, x, y)));
});

test("color: el agua en alfa y nada fuera de escala; el monte cae sobre la malla y sólo donde hay árboles", () => {
  const n = 64,
    foto = new Uint8Array(n * n * 4).fill(90),
    agua = new Uint8Array(n * n * 4),
    { alt, nor } = alturas(14, U, V, M, dem);
  for (let j = 0; j < n; j++) for (let i = 0; i < n / 2; i++) agua.set([40, 70, 80, 255], 4 * (j * n + i));
  const tex = colorea(foto, n, { z: 14, x: U, y: V, alt, nor, agua });
  assert.equal(tex[3], 255);
  assert.deepEqual([...tex.slice(0, 3)].map((c, k) => Math.abs(c - [40, 70, 80][k]) < 3), [true, true, true]);
  assert.equal(tex[4 * (n - 1) + 3], 0);
  const m = matas(U, V, M, alt, (fx, fy) => (fy < 0.5 ? 10 : 30), tex, n);
  assert.ok(m.tinte.length > 400);
  for (let k = 0; k < m.sitio.length; k += 3) {
    assert.ok(m.sitio[k] >= M * 0.48, "ninguno en el agua");
    assert.ok(m.sitio[k + 2] <= M * 0.5);
    assert.ok(Math.abs(m.sitio[k + 1] - sobreMalla(alt, (m.sitio[k] / M) * CELDAS, (m.sitio[k + 2] / M) * CELDAS)) < 0.05);
  }
});

test("Lejos: arma, no crece manejando y suelta todo al apagarse", () => {
  const scene = new T.Scene();
  let pedidos = 0,
    cerrado = false;
  const worker = {
    postMessage(d) {
      if (d.fuentes) return;
      pedidos++;
      setImmediate(() => this.onmessage({ data: { id: d.id, alt: new Float32Array((LADO * LADO + 256) * 2), nor: new Int8Array((LADO * LADO + 256) * 4), tex: new Uint8Array(16), px: 2, min: 0, max: 10 } }));
    },
    terminate: () => (cerrado = true),
  };
  // Las copas usan un canvas: uno de mentira.
  const pincel = { beginPath() {}, ellipse() {}, fill() {} };
  globalThis.document ??= { createElement: () => ({ getContext: () => pincel }) };
  const L = new Lejos(scene, { crea: () => worker, fuentes: [] }),
    camera = new T.PerspectiveCamera(),
    world = { x: U + 0.5, z: V + 0.5, size: M, tiles: new Map([[U + "," + V, { X: 0, Z: 0 }]]) };
  L.pon(25000);
  return (async () => {
    for (let k = 0; k < 300 && !L.lista; k++) (L.update(camera, world, 1700, 0.016), await new Promise((ok) => setImmediate(ok)));
    assert.ok(L.lista);
    const { trozos, visibles } = L.cuenta;
    assert.ok(visibles > 50 && visibles < 140, String(visibles));
    let geos = 0;
    for (const t of L.trozos.values()) t.malla.geometry.addEventListener("dispose", () => geos++);
    // 60 km derecho.
    for (let k = 0; k < 2400; k++) {
      camera.position.x += 25;
      L.update(camera, world, 1700, 0.016);
      if (!(k % 3)) await new Promise((ok) => setImmediate(ok));
    }
    assert.ok(L.trozos.size < trozos + 90, L.trozos.size + " de " + trozos);
    assert.ok(geos > 50 && pedidos > trozos);
    L.pon(0);
    assert.equal(L.trozos.size, 0);
    assert.ok(cerrado && !scene.children.length);
  })();
});
