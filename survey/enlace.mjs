import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
// Qué programa de shader no enlaza y cuándo se pierde el contexto WebGL, con las fuentes del primero que falla:
//   GPU=1 PUERTO=5197 node survey/enlace.mjs lat lon [salida.txt]
// Para capturas con casas negras y "Shader Error … VALIDATE_STATUS false" con el log vacío: separa un shader
// que la placa rechaza (falla con el contexto vivo) de una pérdida de contexto (todo falla después).
import fs from "node:fs";
import { chromium } from "playwright";

const [lat, lon, salida = "survey/cache/salud/enlace.txt"] = process.argv.slice(2);
const browser = await chromium.launch({
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1100, height: 640 } });
await p.addInitScript(() => {
  const log = (globalThis.__enlace = { fallas: [], perdido: null, programas: 0, t0: performance.now() });
  const fuentes = new WeakMap();
  for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) {
    const attach = C.prototype.attachShader;
    C.prototype.attachShader = function (prog, sh) {
      const l = fuentes.get(prog) || [];
      l.push(sh);
      fuentes.set(prog, l);
      return attach.call(this, prog, sh);
    };
    const link = C.prototype.linkProgram;
    C.prototype.linkProgram = function (prog) {
      const r = link.call(this, prog);
      log.programas++;
      if (!this.getProgramParameter(prog, this.LINK_STATUS) && log.fallas.length < 4) {
        const shs = (fuentes.get(prog) || []).map((s) => ({
          tipo: this.getShaderParameter(s, this.SHADER_TYPE) === this.VERTEX_SHADER ? "vertex" : "fragment",
          ok: this.getShaderParameter(s, this.COMPILE_STATUS),
          log: this.getShaderInfoLog(s),
          fuente: this.getShaderSource(s),
        }));
        log.fallas.push({
          t: Math.round(performance.now() - log.t0),
          nro: log.programas,
          perdido: this.isContextLost(),
          error: this.getError(),
          logPrograma: this.getProgramInfoLog(prog),
          shs,
        });
      }
      return r;
    };
  }
  addEventListener(
    "webglcontextlost",
    () => (log.perdido ??= { t: Math.round(performance.now() - log.t0), programas: log.programas }),
    true,
  );
});
await p.goto(`http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&calidad=alta`, { timeout: 180000 });
await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 300000 }).catch(() => {});
await p.waitForTimeout(10000);
const r = await p.evaluate(() => globalThis.__enlace);
console.log(`programas: ${r.programas}  contexto perdido: ${r.perdido ? JSON.stringify(r.perdido) : "no"}  fallas: ${r.fallas.length}`);
let txt = "";
for (const f of r.fallas) {
  const cab = `falla en el programa ${f.nro} a los ${f.t} ms; contexto perdido: ${f.perdido}; getError: ${f.error}; log: ${f.logPrograma || "(vacío)"}`;
  console.log(cab);
  txt += cab + "\n";
  for (const s of f.shs) {
    console.log(`  ${s.tipo}: compila ${s.ok}; log: ${(s.log || "(vacío)").slice(0, 300)}; ${s.fuente.length} caracteres`);
    txt += `--- ${s.tipo} (compila ${s.ok}) log: ${s.log}\n${s.fuente}\n`;
  }
}
fs.writeFileSync(salida, txt);
await browser.close();
