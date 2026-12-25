// Lo que cuesta la gente (y las bicis, los perros, los animales y los pájaros) en el cuadro, en la misma página: se apagan y se prenden de a ratos, así
// la carga de la PC le pega igual a las dos.   GPU=1 TURNOS_GPU=4 node survey/gente-costo.mjs -34.756,-58.6 -34.603709,-58.381627
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
for (const l of process.argv.slice(2)) {
  const [lat, lon] = l.split(","),
    p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 200)));
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=${process.env.CALIDAD || "alta"}&hora=14&policia=0&gente=1&bicis=1&perros=1&animales=1`, { waitUntil: "commit", timeout: 90000 });
  await p.waitForFunction(() => globalThis.__world && globalThis.__car && !__world.pending.size, undefined, { timeout: 200000 });
  await p.waitForTimeout(12000);
  const r = await p.evaluate(async () => {
    const gl = __renderer.info,
      es = (o) => /^(gente|ciclistas|perros?|correas|pajaros|animal|tropa)/i.test(o.name || ""),
      mias = [],
      detalle = {};
    __scene.traverse((o) => {
      if (!o.isInstancedMesh || !es(o)) return;
      mias.push(o);
    });
    for (const o of mias) detalle[o.name] = [(detalle[o.name]?.[0] || 0) + o.count, Math.round((o.geometry.index?.count || o.geometry.attributes.position.count) / 3)];
    let apaga = false;
    // Al dibujar, no en el recorrido: los que dibujan ponen visible en cada cuadro.
    const viejo = __renderer.render.bind(__renderer);
    __renderer.render = (s, c) => {
      const v = apaga ? mias.map((o) => o.visible) : null;
      if (v) for (const o of mias) o.visible = false;
      const n = viejo(s, c);
      if (v) mias.forEach((o, i) => (o.visible = v[i]));
      return n;
    };
    const T = { con: [], sin: [] }, tri = { con: [], sin: [] }, dib = { con: [], sin: [] };
    const cuadro = () => new Promise((ok) => requestAnimationFrame(ok));
    const G = { con: 0, sin: 0 };
    for (let k = 0; k < 24; k++) {
      apaga = !!(k % 2);
      const m = apaga ? "sin" : "con";
      for (let i = 0; i < 4; i++) await cuadro();
      for (let t = performance.now(), a = t; a - t < 1200; ) {
        await cuadro();
        const n = performance.now();
        T[m].push(n - a);
        a = n;
        tri[m].push(gl.render.triangles), dib[m].push(gl.render.calls);
      }
    }
    void G;
    const med = (l) => l.sort((x, y) => x - y)[l.length >> 1];
    return { detalle, gente: __gente.list.length, ms: [med(T.con), med(T.sin)].map((v) => +v.toFixed(2)), triangulos: [med(tri.con), med(tri.sin)], dibujos: [med(dib.con), med(dib.sin)] };
  });
  console.log(l, "[con, sin]", JSON.stringify(r));
  await p.close();
}
await b.close();
process.exit();
