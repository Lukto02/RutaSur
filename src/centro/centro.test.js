import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { orientar, caras, ochavar, correr, superficie, tipologia, ACADEMICISTA, LADRILLO, MEDIANERA } from "./centro-tipos.js";
import { Malla, ficha, armar } from "./centro-edificios.js";
import { relativo, buildZone } from "./district-zone.js";
import { HITOS, Hito } from "../hitos/hitos.js";

const lote = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]],
  alSur = (x, z, c) => (c.nz > 0.5 ? 0 : Infinity),
  hacer = (h, x = 0, z = 0, alto = () => 0, via = alSur, ring = lote(x - 8, z - 10, 16, 20)) => ficha({ ring, h, x, z }, ring, alto, via);

test("contorno: sin puntos de más, para el mismo lado y con ochava de verdad", () => {
  const sucio = [[0, 0], [2, 0.05], [4, 0], [16, 0], [16, 20], [16, 20.01], [0, 20], [0, 10]],
    r = orientar(sucio);
  assert.equal(r.length, 4);
  for (const c of caras(r)) assert.ok((c.a[0] - 8) * c.nx + (c.a[1] - 10) * c.nz > 0, "la normal va para afuera");
  const l = caras(r),
    o = ochavar(r, l, l.map((c) => c.nz > 0.5 || c.nx > 0.5));
  assert.equal(o.length, 5);
  assert.ok(Math.abs(superficie(r) - superficie(o) - (2.8 * 2.8) / 2) < 0.01);
  assert.ok(superficie(correr(r, l, l.map(() => -2))) < superficie(r));
  assert.equal(correr(r, l, l.map(() => -9)), null);
});

test("cada edificio respeta la altura del dato y da siempre lo mismo", () => {
  for (let i = 0; i < 300; i++) {
    const h = 4 + (i % 40),
      f = hacer(h, i * 13.7, -i * 7.1);
    for (const lod of [1, 2, 3, 4]) {
      const d = armar(new Malla(), f, lod).datos();
      assert.ok(d.position.every(Number.isFinite) && d.indices.every((n) => n < d.position.length / 3));
      let techo = 0;
      for (let k = 0; k < d.position.length; k += 3) if (Math.abs(d.position[k + 1] - h) < 1e-3) techo = 1;
      assert.ok(techo, `sin techo a ${h} m`);
    }
    assert.ok(f.pb + f.pisos * 2.4 <= h + 0.01, "los pisos entran");
    assert.deepEqual(armar(new Malla(), hacer(h, i * 13.7, -i * 7.1), 4).datos().position, armar(new Malla(), f, 4).datos().position);
  }
});

test("la medianera tapada por el vecino no se dibuja y el resto arranca donde termina", () => {
  const vecino = (H) => (x) => (x > 8 ? H : 0),
    tris = (H) => {
      const d = armar(new Malla(), hacer(20, 0, 0, vecino(H)), 2).datos();
      let min = Infinity;
      for (let k = 0; k < d.normal.length / 4; k++) if (d.normal[k * 4] > 100 && d.skin[k * 4 + 2] === MEDIANERA && Math.abs(d.position[k * 3] - 8) < 0.01) min = Math.min(min, d.position[k * 3 + 1]);
      return min;
    };
  assert.equal(tris(30), Infinity);
  assert.ok(Math.abs(tris(12) - 11.6) < 0.01);
});

test("el centro es gris y beige: academicista en Av. de Mayo, ladrillo en minoría", () => {
  let acad = 0,
    ladrillo = 0;
  for (let i = 0; i < 500; i++) {
    if (tipologia(24, 200, 590, i / 500) === ACADEMICISTA) acad++;
    if (tipologia(8 + (i % 30), -400, -400, ((i * 37) % 500) / 500) === LADRILLO) ladrillo++;
  }
  assert.ok(acad > 350);
  assert.ok(ladrillo > 0 && ladrillo < 40);
});

test("en la huella de un lugar hecho a mano no hay edificios", async () => {
  const [x, z] = relativo(-34.603709, -58.381627);
  assert.ok(Math.hypot(x, z) < 0.01);
  const centro = HITOS.filter((f) => buildZone(...relativo(f.lat, f.lon)));
  assert.ok(centro.length);
  const lotes = centro.flatMap((f) => {
    const [x, z] = relativo(f.lat, f.lon);
    return new Hito(f, { x, z, k: 1 }).lotes.map((q) => [q.x, q.z, q.c ?? 1, q.s ?? 0, q.hw ?? q.r * 0.89, q.hd ?? q.r * 0.89]);
  });
  const partes = new Map();
  globalThis.self = { postMessage: (m) => m.lod && partes.set(m.id, m) };
  try {
    await import("./district.worker.js?hitos");
    self.onmessage({ data: { lotes: new Float32Array(lotes.flat()) } });
    const rows = JSON.parse(readFileSync(new URL("../../public/nueve/blocks.json", import.meta.url)));
    for (const [lx, lz, , , hw, hd] of lotes.filter((l) => l[4] > 15).slice(0, 4)) {
      self.onmessage({ data: { rows: partes.size ? undefined : rows, x: lx, z: lz } });
      for (const { edges } of partes.values()) for (let k = 0; k < edges.length; k += 4) assert.ok(Math.hypot(edges[k] - lx, edges[k + 1] - lz) > Math.min(hw, hd) * 0.4, "quedó una pared adentro del lugar");
    }
  } finally {
    delete globalThis.self;
  }
});
