import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ANCHO, cose, enGrilla } from "./cosido.js";

// Una ladera de 30° vista por los dos relieves: el fino, con sus quebradas; el grueso, lavado y corrido 40 m para arriba.
const fino = (x, z) => 900 + 0.55 * x + 60 * Math.sin(x / 260) * Math.cos(z / 310) + 9 * Math.sin(x / 47 + z / 61),
  M = 100,
  paso = 120,
  x0 = -6000,
  z0 = -6000,
  S = 1860,
  base = new Float32Array((M + 1) ** 2);
for (let b = 0; b <= M; b++) for (let a = 0; a <= M; a++) base[b * (M + 1) + a] = 940 + 0.55 * (x0 + a * paso);
const caja = (i, j) => ({ x0: i * S, z0: j * S, x1: (i + 1) * S, z1: (j + 1) * S, alto: fino }),
  // En ele: con un rincón para adentro.
  cajas = [caja(-1, -1), caja(0, -1), caja(-1, 0)],
  borde = [];
for (const c of cajas)
  for (let k = 0; k <= 400; k++)
    for (const [x, z, nx, nz] of [[c.x0 + (S * k) / 400, c.z0, 0, -1], [c.x0 + (S * k) / 400, c.z1, 0, 1], [c.x0, c.z0 + (S * k) / 400, -1, 0], [c.x1, c.z0 + (S * k) / 400, 1, 0]])
      if (!cajas.some((o) => x + nx > o.x0 && x + nx < o.x1 && z + nz > o.z0 && z + nz < o.z1)) borde.push([x, z]);
const lejos = (y, x, z) => enGrilla(y, M, (x - x0) / paso, (z - z0) / paso);

test("en todo el borde de las teselas el suelo sigue: ni un metro de cielo entre lo cercano y lo lejano", () => {
  const { y, pared } = cose({ base, M, x0, z0, paso, cajas });
  assert.ok(borde.length > 1500);
  for (const [x, z] of borde) {
    const cerca = fino(x, z),
      mas = lejos(y, x, z);
    // Algún tramo de la pared pasa por acá y va del más bajo al más alto de los dos.
    let ok = false;
    for (let k = 0; k < pared.length && !ok; k += 2) {
      const [p, q] = [pared[k], pared[k + 1]],
        L = Math.hypot(q.x - p.x, q.z - p.z),
        t = ((x - p.x) * (q.x - p.x) + (z - p.z) * (q.z - p.z)) / (L * L);
      if (t < -0.01 || t > 1.01 || Math.hypot(p.x + (q.x - p.x) * t - x, p.z + (q.z - p.z) * t - z) > 0.2) continue;
      ok = p.arriba + (q.arriba - p.arriba) * t >= Math.max(mas, cerca) - 2 && p.abajo + (q.abajo - p.abajo) * t <= Math.min(mas, cerca) - 2;
    }
    assert.ok(ok, `hueco en ${x.toFixed(0)}, ${z.toFixed(0)}: ${cerca.toFixed(1)} contra ${mas.toFixed(1)}`);
  }
});
test("la malla lejana llega al borde a la altura del suelo cercano y lejos no cambia", () => {
  const { y } = cose({ base, M, x0, z0, paso, cajas });
  const media = (H) => borde.reduce((s, [x, z]) => s + Math.abs(lejos(H, x, z) - fino(x, z)), 0) / borde.length;
  assert.ok(media(base) > 35, `antes ${media(base)}`);
  assert.ok(media(y) < 6, `después ${media(y)}`);
  for (const [x, z] of [[S + ANCHO + 130, 0], [-S - ANCHO - 130, 500], [3000, 3000], [5900, -5900]]) assert.equal(lejos(y, x, z), lejos(base, x, z));
});
test("sin teselas queda como estaba", () => {
  const { y, pared } = cose({ base, M, x0, z0, paso, cajas: [] });
  assert.deepEqual(y, base);
  assert.equal(pared.length, 0);
});
test("World.cull no esconde el suelo ni el agua de una tesela cargada: ahí adentro la malla lejana no se dibuja", () => {
  const w = readFileSync(new URL("../mapa/world.js", import.meta.url), "utf8");
  assert.match(w, /land\.userData\.suelo = true/);
  assert.match(w, /obj\.visible = !!obj\.userData\.suelo \|\| !!obj\.userData\.agua \|\|/);
});
