// ¿Un estacionado sin golpes muestra un bollo? Los que no traen el atributo `dent` leen el valor suelto que haya en esa posición del
// programa: tiene que ser (0, 0, 0, 1). Lista, por perfil, qué valor leen y quién lo ensucia.  GPU=1 PUERTO=… node survey/bollo-viejo.mjs
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  for (const cal of (process.env.CALIDAD || "alta,ultra,baja").split(",")) {
    const p = await browser.newPage({ viewport: { width: 640, height: 360 } });
    p.on("pageerror", (e) => console.log("ERROR", e.message));
    await p.addInitScript(() => {
      const G = WebGL2RenderingContext.prototype;
      globalThis.__sucio = {};
      for (const n of ["vertexAttrib1fv", "vertexAttrib2fv", "vertexAttrib3fv", "vertexAttrib4fv"]) {
        const f = G[n];
        G[n] = function (l, v) {
          const k = n + " loc " + l + " = " + [...v].join();
          if (!__sucio[k]) __sucio[k] = { n: 0, quien: globalThis.__renderer?.__dibuja || "" };
          __sucio[k].n++;
          return f.call(this, l, v);
        };
      }
    });
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${process.argv[2] || "-31.4095"}&lon=${process.argv[3] || "-64.1860"}&rumbo=0&calidad=${cal}&clima=despejado&blur=0&gente=1`);
    await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 100000 });
    await p.waitForTimeout(9000);
    console.log(cal, JSON.stringify(await p.evaluate(() => {
      const gl = __renderer.getContext(), out = [], vistos = new Set();
      __scene.traverse((o) => {
        for (const m of [].concat(o.material || [])) {
          for (const P of __renderer.properties.get(m).programs?.values?.() || []) {
            if (!P.program || vistos.has(P.program)) continue;
            vistos.add(P.program);
            for (const a of ["dent", "brake"]) {
              const l = gl.getAttribLocation(P.program, a);
              if (l >= 0) out.push([a, l, o.name || m.name || m.type, !!o.geometry.attributes[a], [...gl.getVertexAttrib(l, gl.CURRENT_VERTEX_ATTRIB)].join()].join(" "));
            }
          }
        }
      });
      const usos = {};
      const est = [];
      __scene.traverse((o) => { if (o.userData.lod?.near === o && o.visible) est.push(!!o.geometry.attributes.dent); });
      return { sucio: __sucio, out, estacionados: est.length, conDent: est.filter(Boolean).length };
    }), null, 1));
    await p.close();
  }
} finally { await browser.close(); }
