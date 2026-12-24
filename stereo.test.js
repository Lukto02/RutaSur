import { test } from "node:test";
import assert from "node:assert/strict";
import { stereo, surface } from "./stereo.js";
const w = { a: -5, b: -10, c: 5, d: -10, len: 10, house: { base: 0, h: 5 } };
function camera(x, depth) {
  const width = 2048,
    height = 1024,
    gray = new Uint8Array(width * height);
  for (let i = 740; i < 1308; i++) {
    const theta = (i / width - 0.5) * Math.PI * 2;
    const r = (10 - depth) / Math.cos(theta),
      u = x + Math.sin(theta) * r;
    for (let j = 345; j < 685; j++) {
      const v = 2.35 + Math.tan((j / height - 0.5) * Math.PI) * r;
      gray[width * j + i] =
        125 +
        41 * Math.sin(5 * u + v * v) +
        36 * Math.cos(u * u + 7 * v) +
        30 * Math.sin(u * 13 - v * 8);
    }
  }
  return { x, z: 0, y: 2.35, az: 0, width, height, gray };
}
test("triangula un plano a 80 cm con dos cámaras y conserva esquinas", () => {
  const fit = stereo(w, camera(-3, 0.8), camera(3, 0.8));
  assert.ok(fit && fit.points.length >= 10);
  assert.ok(Math.abs(fit.depth - 0.8) < 0.1);
  assert.equal(surface(fit, 0, 2, 10, 5).offset, 0);
  assert.ok(surface(fit, 5, 2, 10, 5).offset > 0);
});
test("rechaza vistas coincidentes, fondos lisos y zonas sin fachada", () => {
  const p = camera(-3, 0.2),
    q = camera(3, 0.2);
  assert.equal(stereo(w, p, p), undefined);
  assert.equal(stereo(w, p, { ...q, mask: new Uint8Array(7680) }), undefined);
  q.gray.fill(85);
  assert.equal(stereo(w, p, q), undefined);
});
test("consenso de varias cámaras excluye otra superficie", async () => {
  const { selectFit } = await import("./stereo.js");
  const frame = (id, d, n) => ({
    id,
    depth: d,
    points: Array.from({ length: n }, () => ({ d, c: 0.9 })),
  });
  const chosen = selectFit([
    frame("a", 1.1, 12),
    frame("b", 1.2, 13),
    frame("c", -2, 20),
  ]);
  assert.deepEqual(chosen.ids.sort(), ["a", "b"]);
  assert.equal(chosen.points.length, 25);
  assert.ok(chosen.depth >= 1.1 && chosen.depth <= 1.2);
});
test("recupera una pared retrasada más de tres metros con cámaras separadas", () => {
  const fit = stereo(w, camera(-7, -3.2), camera(7, -3.2));
  assert.ok(fit && Math.abs(fit.depth + 3.2) < 0.22);
});
test("la base se apoya en la vereda y no sobre un coche", async () => {
  const { alignBand } = await import("./panorama-geometry.js");
  const mask = new Uint8Array(160 * 48).fill(2);
  mask.fill(1, 160 * 30);
  const p = camera(0, 0);
  const edge = alignBand(mask, p, w, [0.14, 1]);
  assert.ok(edge.ground && edge.lo < 0.25);
  mask.fill(13, 160 * 30);
  assert.equal(alignBand(mask, p, w, [0.14, 1]).ground, false);
});
