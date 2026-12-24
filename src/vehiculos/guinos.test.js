// Luces del tránsito: guiño de las motos, cartel del taxi, barra y banda del patrullero, ópticas de los livianos.
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { auto } from "../../survey/autos-nodo.mjs";
const base = process.env.AUTOS || "public/autos/";
const { MODELS, modelMaterial } = await import("./models.js");
const { OPTICAS } = await import("./opticas.js");
const { guinosMoto } = await import("./motos.js");

test("cada auto liviano tiene su óptica medida, y las tazas y la luz de freno caen en lo que se prende", async () => {
  for (const n of ["gol", "p208", "r12", "uno", "corolla", "hilux", "p504", "furgon", "ka", "o405"]) {
    const { body: g } = await auto(n, { lod: true, base }),
      o = OPTICAS[n],
      dentro = (k, x, y, m) => {
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i += 3) {
          if (g.attributes[k].getX(i) < 0.5) continue;
          const q = [0, 1, 2].map((j) => [Math.abs(p.getX(i + j)), p.getY(i + j)]);
          if (Math.min(...q.map((c) => c[0])) - m < x && Math.max(...q.map((c) => c[0])) + m > x && Math.min(...q.map((c) => c[1])) - m < y && Math.max(...q.map((c) => c[1])) + m > y) return true;
        }
        return false;
      };
    assert.ok(o, n);
    assert.ok(dentro("head", o.tazas[0][0], o.tazas[0][1], 0.02), n + ": la taza queda fuera del faro");
    assert.ok(dentro("lamp", o.foco[0], o.foco[1], 0.02), n + ": el freno queda fuera de la óptica");
  }
});
test("el taxi lleva el cartel apoyado en el techo y el patrullero la barra; las bandas, pegadas a las puertas", async () => {
  const caja = (g, f) => {
    const b = new T.Box3(), v = new T.Vector3(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (f(i, p)) b.expandByPoint(v.fromBufferAttribute(p, i));
    return b;
  };
  const taxi = (await auto("taxi", { lod: true, base })).body;
  const cartel = caja(taxi, (i, p) => taxi.attributes.head.getX(i) > 0.5 && Math.abs(p.getZ(i)) < 0.5);
  assert.ok(!cartel.isEmpty() && cartel.min.y > 1.3 && cartel.min.y < 1.45, "cartel a " + cartel.min.y);
  assert.ok(MODELS.patrullero.rotulos.barra);
  const pat = (await auto("patrullero", { lod: true, base })).body, liso = (await auto("corolla", { lod: true, base })).body;
  assert.ok(pat.attributes.position.count > liso.attributes.position.count + 3 * 2 * 32, "faltan las bandas de las puertas");
  pat.computeBoundingBox(), liso.computeBoundingBox();
  assert.ok(pat.boundingBox.max.x - liso.boundingBox.max.x < 0.01, "la banda no engorda el auto");
});
test("moto: cuatro guiños, dos de cada lado; sin luz de atrás en el modelo, se la agrega", () => {
  const g = new T.BoxGeometry(0.1, 0.1, 1.9).toNonIndexed().translate(0, 0.8, 0), n = g.attributes.position.count;
  for (const [k, s] of [["uv", 2], ["color", 3], ["tint", 1], ["rm", 2], ["lamp", 1], ["head", 1]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(s * n), s));
  assert.equal(guinosMoto(g, [0.5, 0.5]), null);
  for (let i = 0; i < n; i++) if (g.attributes.normal.getZ(i) > 0.9) g.attributes.head.setX(i, 1);
  const l = guinosMoto(g, [0.5, 0.5]), donde = new Set();
  for (let i = 0; i < l.attributes.position.count; i++) if (l.attributes.head.getX(i) < 0) donde.add([0, 2].map((e) => Math.sign(l.attributes.position.getComponent(i, e))).join());
  assert.equal(donde.size, 4);
  assert.ok(l.attributes.lamp.array.some((v) => v > 0.5), "sin luz de freno");
});
test("el material de los livianos compila con sus propias medidas y no toca las del auto propio", async () => {
  const [a, b] = [await auto("gol", { lod: true, base }), await auto("furgon", { lod: true, base })];
  const u = [a, b].map((m) => {
    const s = { uniforms: {}, vertexShader: T.ShaderLib.physical.vertexShader, fragmentShader: T.ShaderLib.physical.fragmentShader };
    modelMaterial(m).onBeforeCompile(s);
    assert.ok(s.fragmentShader.includes("lampO") && s.vertexShader.includes("vAdO = "));
    return s.uniforms;
  });
  assert.equal(u[0].conO.value, 1);
  assert.notDeepEqual(u[0].tazas.value[0].toArray(), u[1].tazas.value[0].toArray());
});
