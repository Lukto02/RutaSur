import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Post, makeSun } from "./post.js";
import { daylight } from "../cielo/daylight.js";
import { overcast } from "../cielo/rain.js";
import { cieloCine, Nubes } from "../cielo/cine-nubes.js";
import { cine } from "./cine.js";

const nadie = { capabilities: { maxSamples: 8 }, getRenderTarget: () => null, setRenderTarget() {}, render() {} };
const G = { oclusion: 2, resplandor: true, reflejos: true, suavizado: 8 };
/** Uniforms declarados que se usan (una vez más que la declaración) y no están en el material. */
function faltan(m) {
  const s = m.fragmentShader.replace(/\/\/.*$/gm, "");
  const out = [];
  for (const [, lista] of s.matchAll(/\buniform\s+\w+\s+([^;]+);/g))
    for (const k of lista.split(",").map((x) => x.trim().replace(/\[.*/, "")))
      if (s.match(new RegExp(`\\b${k}\\b`, "g")).length > 1 && !m.uniforms[k]) out.push(k);
  return out;
}
test("Ultra: los demás perfiles no crean sus pases, y compila los pide antes de usarlos", async () => {
  const pedidos = [],
    post = new Post({ ...nadie, compileAsync: (s) => (pedidos.push(s.children[0].material), Promise.resolve()) });
  post.ajusta({ ...G, cine: false });
  await post.compila({ oclusion: 1 });
  assert.equal(post.cine, undefined);
  assert.equal(pedidos.length, 7);
  await post.compila({ oclusion: 2, cine: true });
  for (const [m] of post.cine.pases()) assert.ok(pedidos.includes(m));
  // Prender después no crea otros.
  const c = post.cine;
  post.ajusta({ ...G, cine: true });
  assert.equal(post.cine, c);
  post.ajusta({ ...G, cine: false });
  assert.equal(post.enCine, false);
});
test("Ultra: a cada pase le llegan los datos que usa", () => {
  const post = new Post(nadie);
  // De wetReflect y el final de siempre quedan funciones sin llamar: el compilador las saca.
  const sobran = new Set(["proj", "projInv", "tBright", "upView", "ssr", "tAO", "aoStrength", "lift"]);
  for (const [m] of post.pideCine().pases()) assert.deepEqual(faltan(m).filter((k) => !sobran.has(k)), []);
  for (const [m] of new Nubes(nadie).pases()) assert.deepEqual(faltan(m), []);
});
test("Ultra: la luz de cada hora y clima da números sanos", () => {
  const post = new Post(nadie),
    c = post.pideCine(),
    n = new Nubes(nadie);
  for (let h = 0; h < 24; h += 0.5)
    for (const k of [0, 0.7, 1]) {
      const l = overcast(daylight(h), k, { fog: k === 0.7 ? 1 : 0, storm: k === 1 ? 1 : 0 });
      post.hora(l);
      n.hora(l);
      const v = [...c.u.solE.value, ...c.u.cieloE.value, c.densidad, n.niebla, c.final.uniforms.bloomStrength.value];
      assert.ok(v.every((x) => Number.isFinite(x) && x >= 0), `${h} ${k} ${v}`);
      assert.ok(c.densidad < 0.004);
    }
});
test("la penumbra va sólo con el mapa crudo; el de siempre conserva sus cinco muestras", () => {
  makeSun(0xffffff, 1);
  const s = T.ShaderChunk.shadowmap_pars_fragment,
    pila = [],
    pcf = [];
  // Preprocesador mínimo: lo que ve un programa con SHADOWMAP_TYPE_PCF.
  for (const l of s.split("\n")) {
    const d = l.trim();
    if (d.startsWith("#if")) pila.push({ basic: d.includes("SHADOWMAP_TYPE_BASIC") && !d.includes("SHADOWMAP_TYPE_PCF"), sino: false });
    else if (d.startsWith("#else") || d.startsWith("#elif")) pila.at(-1).sino = true;
    else if (d.startsWith("#endif")) pila.pop();
    else if (!pila.some((p) => p.basic && !p.sino)) pcf.push(l);
  }
  assert.equal(pila.length, 0);
  assert.ok(!pcf.join("\n").includes("solSuave"));
  assert.ok(s.includes("solSuave( shadowMap, M"));
  assert.ok(pcf.join("\n").includes("vogelDiskSample( 4, 5, phi )"));
});
test("el cielo de main.js cambia sólo en Ultra", () => {
  const fs = "void main(){\n #if CLOUDS\n viejo;\n #endif\n c=1; }",
    m = cieloCine(new T.ShaderMaterial());
  const s = { uniforms: {}, fragmentShader: fs };
  m.onBeforeCompile(s);
  assert.equal(s.fragmentShader, fs);
  cine.on = true;
  m.onBeforeCompile(s);
  cine.on = false;
  assert.ok(s.fragmentShader.includes("nubeA") && !s.fragmentShader.includes("viejo") && s.fragmentShader.endsWith("c=1; }"));
});
