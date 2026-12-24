import test from "node:test";
import assert from "node:assert/strict";
import { conditionDem, decodeTerrarium, sampleDem, sampleDemAcross, demOptions } from "./dem.js";

const n = 64;
const grid = (f) => {
  const h = new Float32Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) h[y * n + x] = f(x, y);
  return h;
};

test("llanura con una cortina de árboles: se baja la loma angosta", () => {
  const h = grid((x) => (x === 30 || x === 31 ? 18 : 8));
  const out = conditionDem(h, n);
  assert.ok(
    Math.abs(out[32 * n + 30] - 8) < 0.6,
    "cortina " + out[32 * n + 30],
  );
  assert.ok(Math.abs(out[32 * n + 10] - 8) < 0.01);
});

test("claro angosto de la ruta entre árboles: se rellena; un valle ancho queda", () => {
  const h = grid((x) => (x === 30 ? 5 : x > 40 && x < 52 ? 4 : 8));
  const out = conditionDem(h, n);
  assert.ok(Math.abs(out[32 * n + 30] - 8) < 0.6, "claro " + out[32 * n + 30]);
  assert.ok(out[32 * n + 46] < 4.5, "valle " + out[32 * n + 46]);
});

test("barranca de 20 m: el relieve de verdad queda", () => {
  const h = grid((x) => (x < 32 ? 25 : 5));
  const out = conditionDem(h, n);
  assert.equal(out[32 * n + 20], 25);
  assert.equal(out[32 * n + 44], 5);
});

test("sierra: una cresta angosta entre laderas no se toca", () => {
  const h = grid((x) => 300 - 12 * Math.abs(x - 32));
  const out = conditionDem(h, n);
  assert.ok(Math.abs(out[32 * n + 32] - 300) < 0.01);
});

test("el borde queda igual al dato crudo (sin escalón con la tesela vecina)", () => {
  const h = grid(
    (x, y) => ((x * 7 + y * 3) % 5) + (y === 0 && x === 5 ? 10 : 0),
  );
  const out = conditionDem(h, n);
  for (let x = 0; x < n; x++) assert.equal(out[x], h[x]);
});

test("Terrarium: decodifica alturas negativas, decimales y el centro del píxel", () => {
  const enc = (m) => {
    const v = m + 32768;
    return [
      Math.floor(v / 256),
      Math.floor(v) % 256,
      Math.round((v % 1) * 256),
      255,
    ];
  };
  const n = 8,
    rgba = new Uint8ClampedArray(n * n * 4);
  for (let p = 0; p < n * n; p++)
    rgba.set(enc(p === 0 ? -12.5 : 100 + p * 0.25), 4 * p);
  const h = decodeTerrarium(rgba, n);
  assert.equal(h[0], -12.5);
  assert.equal(h[9], 102.25);
  // Tesela z14 (1, 2) dentro de la z12: con n = 8 ocupa los píxeles 2-3 × 4-5. En el centro del
  // píxel (2, 4) la altura es exactamente la del píxel; a mitad de camino, el promedio.
  const S = 2000,
    X = 0,
    Z = 0;
  const px = (k) => ((k + 0.5) / 2) * S; // centro del píxel k de la z14, en metros
  assert.equal(sampleDem(h, n, 1, 2, X, Z, S, px(1), px(0)), h[4 * n + 3]);
  assert.ok(
    Math.abs(
      sampleDem(h, n, 1, 2, X, Z, S, S / 2, px(0)) -
        (h[4 * n + 2] + h[4 * n + 3]) / 2,
    ) < 1e-4,
  );
  // Con 512 px el filtro usa los mismos metros que con 256.
  assert.equal(demOptions(512).radius, 2 * 3);
});

test("sampleDemAcross: en el borde de un z12 las dos teselas z14 dan la misma altura", () => {
  // Una rampa de 1 m por píxel que sigue de un z12 (di = 0) al de la derecha (di = 1).
  const n = 16,
    S = 100,
    left = new Float32Array(n * n),
    right = new Float32Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) (left[x + n * y] = x), (right[x + n * y] = n + x);
  // Tesela z14 i = 3 (la última del z12 izquierdo, origen X = 0) e i = 4 (la primera del derecho, X = S).
  const fromLeft = (x) => sampleDemAcross(left, n, 3, 0, 0, 0, S, x, 50, (ox, oz) => (ox === 1 && !oz ? right : null)),
    fromRight = (x) => sampleDemAcross(right, n, 4, 0, S, 0, S, x, 50, (ox, oz) => (ox === -1 && !oz ? left : null));
  for (const x of [S - 30, S - 5, S, S + 5, S + 30]) assert.ok(Math.abs(fromLeft(x) - fromRight(x)) < 1e-4, `x ${x}: ${fromLeft(x)} vs ${fromRight(x)}`);
  // Sin vecina, como sampleDem (el borde estirado).
  assert.equal(sampleDemAcross(left, n, 3, 0, 0, 0, S, S + 30, 50, () => null), sampleDem(left, n, 3, 0, 0, 0, S, S + 30, 50));
});
