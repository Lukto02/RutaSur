// Lo que cuesta la montaña (roca y piedras) prendida y apagada (?montana=0), intercalado, quieto en un lugar: ms de placa por cuadro
// (dibujo entero más la espera), dibujos, triángulos y MB de la tesela.
//   GPU=1 PUERTO=5197 node survey/montana-costo.mjs lat,lon,rumbo [calidad]      (PUERTO_ANTES: otra versión en vez de ?montana=0; CAPA=cultivos: apaga otra capa)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [lugar, calidad = "alta"] = process.argv.slice(2),
  [lat, lon, rumbo = 0] = lugar.split(",");
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const c = await b.newContext({ viewport: { width: 1100, height: 640 } });
const pag = {};
for (const k of ["no", "si"]) {
  const p = (pag[k] = await c.newPage());
  await p.goto(`http://localhost:${(k === "no" && process.env.PUERTO_ANTES) || process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${calidad}${k === "no" ? `&${process.env.CAPA || "montana"}=0` : ""}`, { timeout: 60000 });
  await p.waitForFunction(() => globalThis.__world?.tile(0, 0), undefined, { timeout: 120000 });
  await p.waitForTimeout(20000);
  // Una vez cargado, el juego se frena: sólo dibuja lo que mide esta herramienta.
  await p.evaluate(() => { globalThis.requestAnimationFrame = () => 0; });
}
const T = { no: [], si: [] };
for (let v = 0; v < 6; v++)
  for (const k of v % 2 ? ["si", "no"] : ["no", "si"]) {
    await pag[k].bringToFront();
    const r = await pag[k].evaluate(() => {
      const R = __renderer, g = R.getContext(), px = new Uint8Array(4), t = [];
      R.setRenderTarget(null);
      // De a diez cuadros por lectura: la espera de readPixels viene en saltos de ~15 ms y tapaba la diferencia.
      for (let n = 0; n < 7; n++) {
        const a = performance.now();
        for (let q = 0; q < 10; q++) (R.info.reset(), R.render(__scene, __camera));
        g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
        if (n) t.push((performance.now() - a) / 10);
      }
      t.sort((x, y) => x - y);
      let mb = 0;
      __world.tile(0, 0).group.traverse((o) => { if (/aflor|derrumbe|sueltas|cantos|vados|contenci/.test(o.name)) { if (o.instanceMatrix) mb += o.instanceMatrix.array.byteLength + (o.instanceColor?.array.byteLength || 0); else for (const q of Object.values(o.geometry.attributes)) mb += q.array.byteLength; } });
      return { ms: t[t.length >> 1], dib: R.info.render.calls, tri: R.info.render.triangles, mb: mb / 1e6 };
    });
    T[k].push(r);
  }
for (const k of ["no", "si"]) { const m = T[k].map((r) => r.ms).sort((x, y) => x - y); console.log(k, "ms", ((m[2] + m[3]) / 2).toFixed(2), "(" + m.map((x) => x.toFixed(1)).join(" ") + ")", "dibujos", T[k].at(-1).dib, "triángulos", T[k].at(-1).tri, "MB", T[k].at(-1).mb.toFixed(2)); }
await b.close();
