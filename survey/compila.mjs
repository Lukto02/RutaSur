// Cuánto tarda la placa en compilar un sombreador, de a uno y con cambios: para saber qué parte lo hace lento.
//    GPU=1 TURNOS_GPU=5 [VUELTAS=3] node survey/compila.mjs variantes.mjs programa.frag ...
// `variantes.mjs` exporta por defecto { nombre: (frag, vert) => frag nuevo o [frag, vert] }. Los .frag (y el .vert de al lado) salen de survey/programas.mjs, DETALLE.
// Las variantes van alternadas y en cada vuelta cambia el orden: con la PC cargada los números suben todos juntos. Se dice la mediana y el mínimo, y el
// tamaño del HLSL, que no depende de la carga. Cada compilación lleva un comentario distinto: con el mismo texto la placa devuelve la guardada.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
const { VUELTAS = 3 } = process.env,
  [mod, ...archivos] = process.argv.slice(2),
  variantes = (await import(pathToFileURL(path.resolve(mod)))).default;
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }),
  p = await b.newPage();
await p.goto("about:blank");
await p.evaluate(() => {
  const gl = document.createElement("canvas").getContext("webgl2"), ext = gl.getExtension("KHR_parallel_shader_compile"), dbg = gl.getExtension("WEBGL_debug_shaders");
  for (const e of gl.getSupportedExtensions()) gl.getExtension(e);
  let n = Math.floor(Math.random() * 1e9);
  globalThis.compila = async (f, v) => {
    const q = gl.createProgram(), t = performance.now(), s = [];
    for (const [k, x] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const h = gl.createShader(k);
      gl.shaderSource(h, x + `\nfloat sinUso${n++}(float x){return x;}`), gl.compileShader(h), gl.attachShader(q, h), s.push(h);
    }
    gl.linkProgram(q);
    while (!gl.getProgramParameter(q, ext.COMPLETION_STATUS_KHR)) await new Promise((ok) => setTimeout(ok, 3));
    const ms = performance.now() - t, bien = gl.getProgramParameter(q, gl.LINK_STATUS), error = bien ? "" : (gl.getShaderInfoLog(s[1]) || gl.getProgramInfoLog(q) || "").slice(0, 300), hlsl = dbg?.getTranslatedShaderSource(s[1]).length;
    gl.deleteProgram(q);
    return { ms, bien, error, hlsl };
  };
});
for (const a of archivos) {
  const f = readFileSync(a, "utf8"), v = readFileSync(a.replace(/\.frag$/, ".vert"), "utf8"), T = new Map();
  let orden = Object.keys(variantes);
  for (let k = 0; k < +VUELTAS; k++, orden = [...orden.slice(1), orden[0]].reverse())
    for (const n of orden) {
      const r = variantes[n](f, v), [F, V] = Array.isArray(r) ? r : [r, v], x = await p.evaluate(([f, v]) => compila(f, v), [F, V]);
      T.has(n) || T.set(n, []), T.get(n).push(x);
    }
  console.log(`== ${path.basename(a)}`);
  for (const [n, l] of T) {
    const ms = l.map((x) => x.ms).sort((x, y) => x - y);
    console.log(`  ${ms[ms.length >> 1].toFixed(0).padStart(6)} ms (mín ${ms[0].toFixed(0).padStart(5)})  HLSL ${(l[0].hlsl / 1000).toFixed(0)} KB  ${n}${l[0].bien ? "" : "  NO COMPILA: " + l[0].error}`);
  }
}
await b.close();
process.exit();
