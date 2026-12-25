import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Post, makeSun } from "./post.js";
import { daylight } from "../cielo/daylight.js";
import { overcast } from "../cielo/rain.js";
import { cieloCine, crearCielo } from "../cielo/cielo.js";
import { Nubes } from "../cielo/nubes-volumen.js";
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
  const sobran = new Set(["proj", "projInv", "tBright", "upView", "ssr", "ssrDesde", "tAO", "aoStrength", "lift"]);
  for (const [m] of post.pideCine().pases()) assert.deepEqual(faltan(m).filter((k) => !sobran.has(k)), []);
  for (const [m] of new Nubes(nadie).pases()) assert.deepEqual(faltan(m), []);
});
/** Funciones con cuerpo que están dos veces con los mismos tipos: no compila. Las declaradas sin cuerpo y las sobrecargas valen. */
function repetidas(glsl) {
  const vistas = new Set(), out = [];
  for (const [, nombre, args] of glsl.replace(/\/\/.*$/gm, "").matchAll(/\b(?:void|bool|int|float|[iu]?vec[234]|mat[234])\s+(\w+)\s*\(([^()]*)\)\s*\{/g)) {
    const firma = `${nombre}(${args.split(",").map((x) => x.trim().replace(/^(?:const|in|out|inout|highp|mediump|lowp)\s+/, "").split(/\s+/)[0]).join()})`;
    vistas.has(firma) ? out.push(firma) : vistas.add(firma);
  }
  return out;
}
test("ningún pase define dos veces la misma función (el último de Ultra se arma con la cabeza del de siempre)", () => {
  const post = new Post(nadie),
    pases = [...Object.values(post).filter((m) => m?.isShaderMaterial), ...post.pideCine().pases().map(([m]) => m), ...new Nubes(nadie).pases().map(([m]) => m)];
  assert.ok(pases.includes(post.final) && pases.includes(post.cine.final));
  for (const m of pases) assert.deepEqual(repetidas(m.fragmentShader), []);
  // Que el buscador ve: la red de sano.js de más, como estuvo un rato el 24/12.
  assert.deepEqual(repetidas("vec3 sano(vec3 c){ return c; }\n" + post.cine.final.fragmentShader), ["sano(vec3)"]);
  assert.deepEqual(repetidas("float f(vec2 p); float f(vec2 p){ return 1.; } float f(vec3 p){ return 2.; }"), []);
});
test("los NaN se buscan por los bits: isnan() no sobrevive al compilador de Direct3D", () => {
  const post = new Post(nadie);
  for (const m of [post.prefilter, post.motion, post.final, post.pideCine().final]) {
    const s = m.fragmentShader.replace(/\/\/.*$/gm, "");
    assert.ok(s.includes("floatBitsToUint"));
    assert.ok(!/\bis(nan|inf)\s*\(/.test(s));
  }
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
test("el cielo cambia de color sólo en Ultra; las nubes son las mismas en todos los perfiles", () => {
  const m = cieloCine(new T.ShaderMaterial()),
    fs = crearCielo(new T.Vector3(0, 1, 0)).material.fragmentShader,
    s = { uniforms: {}, fragmentShader: fs };
  m.onBeforeCompile(s);
  assert.equal(s.fragmentShader, fs);
  assert.ok(fs.includes("nubesHacia(n)"));
  cine.on = true;
  m.onBeforeCompile(s);
  cine.on = false;
  assert.ok(s.uniforms.solTinte && s.fragmentShader.includes("solTinte") && !s.fragmentShader.includes("// ULTRA"));
});
