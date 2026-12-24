import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { autoCine, cabinaDe, ensucia, humoCine, opticaCine, Sonda, U } from "./cine-autos.js";
import { cine, conCine } from "./cine.js";
import { modelMaterial } from "../vehiculos/models.js";
import { Effects } from "../vehiculos/effects.js";

test("la tierra se junta andando en tierra y la lava la lluvia; en asfalto no cambia", () => {
  let t = 0;
  for (let k = 0; k < 60 * 30; k++) t = ensucia(t, 1 / 60, { v: 14, polvo: [1, 1, 1, 1], moja: 0 });
  assert.ok(t > 0.5 && t < 0.95, t);
  assert.equal(ensucia(t, 1, { v: 20, polvo: [0, 0, 0, 0], moja: 0 }), t);
  for (let k = 0; k < 60 * 60; k++) t = ensucia(t, 1 / 60, { v: 14, polvo: null, moja: 1 });
  assert.equal(t, 0);
});

// Un auto de cajón: costados de vidrio de 0,9 a 1,3 m, parabrisas y luneta.
function cajon() {
  const pos = [],
    quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (const x of [0.8, -0.8])
    for (let z = -1.4; z < 0.6; z += 0.2) quad([x, 0.9, z], [x, 0.9, z + 0.2], [x, 1.3, z + 0.2], [x, 1.3, z]);
  quad([-0.6, 0.9, 1.2], [0.6, 0.9, 1.2], [0.6, 1.35, 0.6], [-0.6, 1.35, 0.6]);
  const n = pos.length / 3,
    g = new T.BufferGeometry(),
    lleno = (k, v) => new T.Float32BufferAttribute(Array.from({ length: n * k }, (_, i) => v[i % k]), k);
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("rm", lleno(2, [0.05, 0.85]));
  g.setAttribute("tint", lleno(1, [0]));
  g.setAttribute("head", lleno(1, [0]));
  return g;
}
test("la cabina sale de los vidrios del modelo", () => {
  const c = cabinaDe(cajon());
  assert.ok(Math.abs(c.cintura - 0.9) < 0.05 && Math.abs(c.techo - 1.35) < 0.06, JSON.stringify(c));
  assert.ok(c.asiento < c.zf - 0.8 && c.asiento > c.zr + 0.5);
  assert.ok(c.fondo < c.asiento - 0.5);
  assert.equal(cabinaDe(new T.BoxGeometry()), null);
});

// Si three o el sombreador de siempre cambian un ancla, el reemplazo no entra y el auto se vería como en Alta sin aviso.
test("todos los reemplazos encuentran su ancla", () => {
  const avisos = [],
    warn = console.warn;
  console.warn = (...a) => avisos.push(a.join(" "));
  cine.on = true;
  try {
    const L = T.ShaderLib.physical,
      hace = (m) => {
        const s = { uniforms: {}, vertexShader: L.vertexShader, fragmentShader: L.fragmentShader };
        m.onBeforeCompile(s);
        return s;
      };
    const a = hace(modelMaterial({ name: "x", atlas: null, body: cajon() }));
    assert.match(a.vertexShader, /vPm=/);
    assert.equal(a.uniforms.mojado, U.mojado);
    assert.ok(a.uniforms.cabA.value.x > 0);
    assert.match(hace(opticaCine(new T.MeshStandardMaterial())).fragmentShader, /sonda\(vWp/);
    const e = new Effects(new T.Scene()).mesh.material,
      s = { uniforms: {}, vertexShader: e.vertexShader, fragmentShader: e.fragmentShader };
    e.onBeforeCompile(s);
    assert.match(s.fragmentShader, /tono,a/);
    assert.match(s.fragmentShader, /contra=/);
    assert.match(s.vertexShader, /medio=/);
  } finally {
    cine.on = false;
    console.warn = warn;
  }
  assert.deepEqual(avisos, []);
});

test("la sonda junta lo cercano y grande, sin lo que se deja afuera, y no toca la escena", () => {
  const s = new T.Scene(),
    m = (r, x, nombre = "") => {
      const o = new T.Mesh(new T.SphereGeometry(r, 4, 3));
      o.geometry.computeBoundingSphere();
      o.position.x = x;
      o.name = nombre;
      s.add(o);
      return o;
    };
  const casa = m(5, 30),
    lejos = m(5, 400),
    tornillo = m(0.1, 3),
    auto = m(2, 0),
    pasto = m(9, 5, "pasto");
  s.updateMatrixWorld();
  const n = s.children.length,
    luz = new T.SpotLight(),
    q = new Sonda(null, s);
  q.junta(0, 0, [auto], [luz]);
  assert.ok(q.lista.includes(casa) && q.lista.includes(luz));
  for (const o of [lejos, tornillo, auto, pasto]) assert.ok(!q.lista.includes(o));
  assert.equal(s.children.length, n);
});

// Alta compilada después de Ultra: al volver, three reusa sus uniforms con el programa de Ultra.
test("los uniforms de Ultra quedan puestos al compilar otro perfil, sin tocar el programa", () => {
  const extra = { value: 1 },
    m = conCine(new T.MeshStandardMaterial(), (s) => ((s.uniforms.extra = extra), (s.fragmentShader += "//cine")), "prueba"),
    hace = () => {
      const s = { uniforms: { map: { value: null } }, vertexShader: "", fragmentShader: "" };
      m.onBeforeCompile(s);
      return s;
    };
  assert.deepEqual(Object.keys(hace().uniforms), ["map"]);
  cine.on = true;
  try {
    assert.equal(hace().uniforms.extra, extra);
  } finally {
    cine.on = false;
  }
  const alta = hace();
  assert.equal(alta.uniforms.extra, extra);
  assert.equal(alta.fragmentShader, "");
});

test("el humo de Ultra declara todo lo que usa (sus reemplazos encuentran el texto de effects.js)", () => {
  const era = cine.on;
  cine.on = true;
  try {
    const e = new Effects(new T.Scene()),
      m = e.mesh.material,
      s = { uniforms: {}, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader };
    m.onBeforeCompile(s);
    assert.match(s.vertexShader, /attribute vec2 pie;/);
    assert.match(s.vertexShader, /bollo=vec4/);
    for (const q of [/varying vec4 bollo, medio;/, /uniform float hayFondo;/, /ruidoH\(s\*1\.6\)/, /gl_FragColor=vec4\(tono,a\);/]) assert.match(s.fragmentShader, q);
  } finally {
    cine.on = era;
  }
});

test("la forma de una partícula no se compara justa en el fragmento: en otras placas llega 3,9999998", async () => {
  const { readFileSync } = await import("node:fs");
  const s = readFileSync(new URL("../vehiculos/effects.js", import.meta.url), "utf8");
  const frag = s.slice(s.indexOf("fragmentShader: `"));
  assert.equal(s.match(/flat varying float form, semi;/g).length, 2);
  assert.ok(!/form==[1-9]/.test(frag.slice(0, frag.indexOf("}`"))));
});
