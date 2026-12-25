import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { MODELS, RUNNING, impostorGeometry, impostorMaterial, roundArches } from "./models.js";
import { rimWheel } from "./vehicles.js";
import { daylight, skyLuminance } from "../cielo/daylight.js";

// Un auto de mentira: caja de chapa hasta la cintura, cabina de vidrio y una antena.
function fake() {
  const parts = [
    [new T.BoxGeometry(1.7, 0.7, 4).translate(0, 0.6, 0), 1, 1, 0.3],
    [new T.BoxGeometry(1.5, 0.5, 2).translate(0, 1.2, -0.2), 0, 0.1, 0.05],
    [new T.BoxGeometry(0.01, 0.6, 0.01).translate(0, 1.7, -0.2), 0, 0.1, 0.05],
    ...[1.25, -1.25].flatMap((z) => [0.75, -0.75].map((x) => [new T.BoxGeometry(0.2, 0.6, 0.6).translate(x, 0.3, z), 0, 0.02, 0.9])),
  ];
  const pos = [], col = [], tint = [], rm = [];
  for (const [g, t, c, r] of parts) {
    const p = g.toNonIndexed().attributes.position.array;
    pos.push(...p);
    for (let i = 0; i < p.length / 3; i++) col.push(c, c, c), tint.push(t), rm.push(r, 0);
  }
  const g = new T.BufferGeometry();
  for (const [name, a, n] of [["position", pos, 3], ["color", col, 3], ["tint", tint, 1], ["rm", rm, 2]]) g.setAttribute(name, new T.Float32BufferAttribute(a, n));
  return g;
}

test("silueta de los estacionados lejos: liviana, sin NaN y sin la antena", () => {
  const g = impostorGeometry("prueba", fake()),
    p = g.attributes.position.array;
  assert.ok(p.every(Number.isFinite));
  assert.ok(p.length / 9 < 160);
  g.computeBoundingBox();
  assert.ok(Math.abs(g.boundingBox.max.y - 1.45) < 0.1, "alto " + g.boundingBox.max.y);
  assert.ok(g.boundingBox.min.y >= -0.01);
  // Tiene chapa (más de 1: la pinta la instancia) y vidrio (oscuro).
  const c = g.attributes.color.array;
  assert.ok(c.some((v) => v > 1) && c.some((v) => v > 0.03 && v < 0.04));
});

test("en marcha no es frenando, y cada modelo dice qué es su chapa", () => {
  assert.ok(RUNNING > 0.005 && RUNNING < 0.5);
  for (const [n, m] of Object.entries(MODELS)) assert.ok(m.paint || m.paintUV, n);
});

test("luminancia del cielo: de día, mucho más que de noche", () => {
  assert.ok(skyLuminance(daylight(14.5).sky) > 10 * skyLuminance(daylight(22).sky));
});

test("ruedas de código: redondas, con la cubierta negra, livianas y con la llanta hacia afuera", () => {
  const styles = new Set(["tapa"]);
  for (const m of Object.values(MODELS)) for (const look of [m.codeWheels, m.wheels?.look]) if (look) styles.add(look.style);
  for (const style of styles)
    for (const lod of [false, true]) {
      const g = rimWheel(0.3, { style, lod }),
        p = g.attributes.position.array,
        c = g.attributes.color.array;
      assert.ok(p.every(Number.isFinite), style);
      assert.ok(p.length / 9 < (lod ? 460 : 1500), `${style} ${lod}: ${p.length / 9} triángulos`);
      const rim = new Set();
      let light = -1;
      for (let i = 0; i < p.length; i += 3) {
        const r = Math.hypot(p[i + 1], p[i + 2]);
        assert.ok(r < 0.3005, style);
        if (r > 0.299) rim.add(Math.round((Math.atan2(p[i + 1], p[i + 2]) * 180) / Math.PI));
        if (r > 0.25) assert.ok(c[i] < 0.02, style + ": goma gris");
        if (c[i] > 0.1) light = Math.max(light, p[i]);
      }
      assert.ok(rim.size >= (lod ? 16 : 36), style + ": poligonal");
      assert.ok(light > 0.07, style + ": la llanta no mira a +x");
    }
});

test("pasarruedas: nada de chapa adentro del círculo, y lo de lejos queda igual", () => {
  // Un costado de un solo paño de 4 × 1 m a x = 0,85, con cuatro ruedas.
  const g = new T.PlaneGeometry(4, 1).rotateY(Math.PI / 2).translate(0.85, 0.75, 0).toNonIndexed();
  const n = g.attributes.position.count;
  for (const [name, k, v] of [["color", 3, 1], ["tint", 1, 1], ["rm", 2, 0.3], ["lamp", 1, 0], ["head", 1, 0]]) g.setAttribute(name, new T.Float32BufferAttribute(new Array(n * k).fill(v), k));
  const wheels = [1.2, -1.2].flatMap((z) => [0.72, -0.72].map((x) => ({ x, y: 0.3, z, r: 0.3 })));
  const out = roundArches({ body: g, wheels, atlas: {}, whiteUV: [0.5, 0.5] }, { r: 0.4 }),
    p = out.attributes.position.array,
    tint = out.attributes.tint.array;
  let area = 0;
  for (let i = 0; i < p.length; i += 9) {
    if (tint[i / 3] < 0.5) continue;
    const [z, y] = [2, 1].map((k) => (p[i + k] + p[i + 3 + k] + p[i + 6 + k]) / 3);
    for (const w of [1.2, -1.2]) assert.ok(Math.hypot(z - w, y - 0.3) > 0.39);
    area += Math.abs((p[i + 5] - p[i + 2]) * (p[i + 7] - p[i + 1]) - (p[i + 8] - p[i + 2]) * (p[i + 4] - p[i + 1])) / 2;
  }
  // Del círculo queda sólo lo que está por encima del borde de abajo de la chapa (y = 0,25).
  const h = 0.05, seg = 0.16 * Math.acos(h / 0.4) - h * Math.sqrt(0.16 - h * h);
  assert.ok(Math.abs(area - (4 - 2 * (Math.PI * 0.16 - seg))) < 0.02, "área " + area);
});

test("la silueta de los estacionados no tiene luz propia de noche, y de día conserva su relleno", () => {
  const s = { uniforms: {}, vertexShader: "#include <color_vertex>", fragmentShader: "#include <common>\n#include <emissivemap_fragment>" };
  impostorMaterial().onBeforeCompile(s);
  const cuenta = /totalEmissiveRadiance \+= diffuseColor\.rgb \* ([^;]+);/.exec(s.fragmentShader)?.[1];
  assert.ok(cuenta, "sin relleno");
  const luz = new Function("night", `return ${cuenta}`);
  assert.ok(Math.abs(luz(0) - 0.3) < 1e-9, `de día ${luz(0)}`);
  assert.ok(luz(1) < 0.005, `de noche brilla sola: ${luz(1)}`);
});
