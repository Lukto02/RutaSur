import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildZone } from "./district-zone.js";

test("cuatro niveles de detalle, coordenadas válidas y descarga al salir del centro", async () => {
  const rows = JSON.parse(
    readFileSync(new URL("../../public/nueve/blocks.json", import.meta.url)),
  );
  assert.ok(rows.length > 15000);
  const live = new Map();
  globalThis.self = {
    postMessage(m) {
      if (m.ready) return;
      if (!m.lod) {
        live.delete(m.id);
        return;
      }
      assert.equal(m.position.length / 3, m.skin.length / 4);
      assert.ok(m.position.every(Number.isFinite));
      assert.ok(m.indices.every((n) => n < m.position.length / 3));
      assert.ok(m.lod >= 3 || m.edges.length === 0);
      live.set(m.id, m.lod);
    },
  };
  try {
    await import("./district.worker.js");
    self.onmessage({ data: { rows, x: 0, z: 120 } });
    assert.deepEqual(new Set(live.values()), new Set([1, 2, 3, 4]));
    assert.ok(buildZone(0, 120));
    self.onmessage({ data: { x: 5000, z: 5000 } });
    assert.equal(live.size, 0);
    assert.ok(!buildZone(5000, 5000));
  } finally {
    delete globalThis.self;
  }
});
