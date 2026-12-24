import { test } from "node:test";
import assert from "node:assert/strict";
import {
  edges,
  panoUV,
  score,
  blocked,
  parsePhoto,
  facadeRange,
  photoRoof,
  photoTree,
  patchClean,
  patchGain,
} from "./panorama-geometry.js";
const cam = { x: 0, z: 0, y: 2.35, az: 0 },
  wall = edges({
    x: 0,
    z: -12,
    vertices: [
      [-4, -10],
      [4, -10],
      [4, -14],
      [-4, -14],
    ],
  });
test("orientación panorámica y descarte de paredes posteriores", () => {
  assert.deepEqual(panoUV(cam, 0, 2.35, -10), [0.5, 0.5]);
  assert.deepEqual(panoUV({ ...cam, az: 90 }, 10, 2.35, 0), [0.5, 0.5]);
  assert.ok(Number.isFinite(score(wall[0], cam)));
  assert.equal(score(wall[2], cam), Infinity);
  assert.equal(blocked(wall[0], cam, wall), false);
  assert.ok(
    blocked(wall[0], cam, [
      ...wall,
      { a: -5, b: -5, c: 5, d: -5, x: 0, z: -5, len: 10 },
    ]),
  );
});
test("no proyectar autos, cielo, árboles ni pavimento", () => {
  const labels = new Uint8Array(160 * 48);
  for (const type of [0, 1, 8, 10, 11, 13, 14])
    assert.equal(facadeRange(labels.fill(type), cam, wall[0], 0, 6), null);
  assert.deepEqual(facadeRange(labels.fill(2), cam, wall[0], 0, 6), [0, 1]);
});
test("altura del frente medida en la foto: edificio hasta el cielo", () => {
  const front = edges({
    x: 0,
    z: -12,
    base: 0,
    vertices: [
      [-4, -10],
      [4, -10],
      [4, -14],
      [-4, -14],
    ],
  })[0];
  // Filas 0 a 8 de cielo y de la 9 para abajo edificio: el borde a 33,75° sobre el horizonte, a
  // 10 m de la pared, son 9 m.
  const labels = new Uint8Array(160 * 48);
  for (let k = 0; k < 48; k++) labels.fill(k < 9 ? 10 : 2, k * 160, k * 160 + 160);
  const roof = photoRoof(labels, cam, front);
  assert.ok(Math.abs(roof - 9.4) < 0.8, String(roof));
  // Con un árbol arriba del techo no hay borde contra el cielo.
  for (let k = 0; k < 9; k++) labels.fill(8, k * 160, k * 160 + 160);
  assert.equal(photoRoof(labels, cam, front), null);
});
test("árbol de vereda visto o no en la foto", () => {
  // Copa a 12 m adelante, con el centro a 6 m y el tronco hasta 3,5 m: cae en las filas de arriba
  // del horizonte (vegetación) y abajo, entre la calle y la fachada.
  const tree = { x: 0, z: -12, cy: 6, low: 3.5 },
    labels = new Uint8Array(160 * 48);
  labels.fill(8);
  assert.equal(photoTree(labels, cam, tree), "si");
  labels.fill(10);
  assert.equal(photoTree(labels, cam, tree), "no");
  labels.fill(2);
  assert.equal(photoTree(labels, cam, tree), "no");
  // Un camión adelante tapa: no se puede decir.
  labels.fill(14);
  assert.equal(photoTree(labels, cam, tree), null);
  // Demasiado cerca o lejos.
  labels.fill(10);
  assert.equal(photoTree(labels, cam, { ...tree, z: -3 }), null);
  assert.equal(photoTree(labels, cam, { ...tree, z: -60 }), null);
});
test("solo panoramas geolocalizados CC BY-SA 4.0 con autor y rumbo", () => {
  const f = {
    geometry: { coordinates: [-58, -34] },
    assets: { sd: { href: "https://example.org/test.jpg" } },
    properties: {
      license: "CC-BY-SA-4.0",
      "pers:interior_orientation": { field_of_view: 360 },
      "geovisio:producer": "Autor",
      "view:azimuth": 0,
    },
  };
  assert.equal(parsePhoto(f).lat, -34);
  assert.equal(
    parsePhoto({ ...f, properties: { ...f.properties, license: "unknown" } }),
    undefined,
  );
  assert.equal(parsePhoto({ ...f, assets: {} }), undefined);
});

test("elige una segunda panorámica si la más cercana está tapada por un auto", async () => {
  const { match } = await import("./panorama.js");
  const building = { ...wall[0].house, base: 0, h: 5 };
  const w = { tiles: new Map([[0, { outlines: [building] }]]) };
  const candidates = [
    { ...cam, id: "auto", mask: new Uint8Array(7680).fill(13) },
    { ...cam, x: 3, id: "libre", mask: new Uint8Array(7680).fill(2) },
  ];
  const groups = match(w, cam, candidates);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].photo.id, "libre");
});

test("no se pinta una pared con media foto de cielo, con la calle ni con un auto encima", () => {
  const uv = (t, s) => panoUV(cam, -4 + 8 * t, 6 * s, -10),
    labels = new Uint8Array(160 * 48).fill(2);
  assert.ok(patchClean(labels, uv));
  // El tercio izquierdo de cielo (el fondo de la calle, en el centro de Córdoba).
  const paint = (label, t0, t1, s0, s1) => {
    const out = labels.slice();
    for (let t = t0; t <= t1; t += 0.01)
      for (let s = s0; s <= s1; s += 0.01) {
        const [u, v] = uv(t, s);
        out[Math.floor((0.8 - v) * 80) * 160 + Math.floor(u * 160)] = label;
      }
    return out;
  };
  assert.ok(!patchClean(paint(10, 0, 0.33, 0, 1), uv));
  assert.ok(!patchClean(paint(13, 0.4, 0.9, 0, 0.3), uv));
  assert.ok(!patchClean(paint(0, 0, 1, 0, 0.2), uv));
  // Un árbol angosto adelante no la descarta.
  assert.ok(patchClean(paint(8, 0.4, 0.5, 0, 1), uv));
});
test("foto quemada o negra no va; la que está a la sombra se aclara", () => {
  const flat = (v) => Array(100).fill(v);
  assert.equal(patchGain(flat(253)), null);
  assert.equal(patchGain(flat(15)), null);
  assert.equal(patchGain(flat(130)), 1);
  assert.ok(patchGain(flat(60)) > 1.4 && patchGain(flat(50)) <= 2);
});
test("una foto a más de 20 m de la pared no se pinta", async () => {
  const { match } = await import("./panorama.js");
  const a = (z) => ({ tiles: new Map([[0, { outlines: [{ vertices: [[-5, z], [5, z], [5, z - 8], [-5, z - 8]], x: 0, z: z - 4, h: 6, base: 0 }] }]]) });
  assert.equal(match(a(-14), cam, [cam]).length, 1);
  assert.equal(match(a(-23), cam, [cam]).length, 0);
});
