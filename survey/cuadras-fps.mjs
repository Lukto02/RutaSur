// Fps, dibujos y triángulos de dos servidores en el mismo rato: carga las dos páginas y las mide de a ratos cortos, una y una (la carga
// ajena de la PC cambia los fps al doble de un minuto al otro: medidas una detrás de otra no se pueden comparar).
//   GPU=1 node survey/cuadras-fps.mjs puertoA,puertoB nombre,lat,lon,rumbo ...      (CALIDAD=alta, VUELTAS=8; un puerto
// puede llevar parámetros: 5197,5197?linea=0)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [puertos, ...qs] = process.argv.slice(2),
  abiertos = [],
  abrir = async () => (abiertos.push(await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"] })), abiertos.at(-1));
const medio = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
for (const lugar of qs) {
  const [n, lat, lon, rumbo = 0] = lugar.split(","),
    paginas = [];
  for (const puerto of puertos.split(",")) {
    const [q, extra] = puerto.split("?"),
      // Un navegador por página: juntas comparten proceso y se caen al llegar a los 4 GB.
      p = await (await abrir()).newPage({ viewport: { width: 1280, height: 720 } });
    p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 200)));
    await p.goto(`http://localhost:${q}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}${/calidad=/.test(extra || "") ? "" : "&calidad=" + (process.env.CALIDAD || "alta")}&hora=14&trafico=0&policia=0${extra ? "&" + extra : ""}`, { waitUntil: "commit" });
    await p.waitForFunction(() => document.querySelector("#coords")?.textContent && !!globalThis.__world?.tile(0, 0), undefined, { timeout: 240000 });
    await p.waitForFunction(() => !__world.pending.size, undefined, { timeout: 90000 }).catch(() => console.log(puerto, "con teselas pendientes"));
    await p.waitForFunction(() => !!__world.tile(0, 0).ortho, undefined, { timeout: 40000 }).catch(() => {});
    await p.waitForTimeout(12000);
    paginas.push({ puerto, p, ms: [], p95: [], c: 0, k: 0 });
  }
  for (let v = 0; v < (process.env.VUELTAS || 8); v++)
    for (const a of v % 2 ? [...paginas].reverse() : paginas) {
      await a.p.bringToFront();
      const [ms, p95, c, k] = await a.p.evaluate(
        () =>
          new Promise((ok) => {
            const t = [],
              R = globalThis.__renderer.info.render;
            let l = performance.now(),
              c = 0,
              k = 0;
            const t0 = l,
              gl = globalThis.__renderer.getContext(),
              px = new Uint8Array(4),
              f = (now) => {
                // Esperar a la placa: sin esto, con la mitad del trabajo todavía en la cola, daba 345 fps en la sierra.
                gl.bindFramebuffer(gl.FRAMEBUFFER, null), globalThis.__renderer.resetState(), gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
                if (now - t0 > 700) t.push(now - l), (c = Math.max(c, R.calls)), (k = Math.max(k, R.triangles));
                l = now;
                if (now - t0 < 3200) return requestAnimationFrame(f);
                t.sort((a, b) => a - b);
                ok([t[t.length >> 1], t[Math.floor(t.length * 0.95)], c, k]);
              };
            requestAnimationFrame(f);
          }),
      );
      a.ms.push(ms), a.p95.push(p95), (a.c = Math.max(a.c, c)), (a.k = Math.max(a.k, k));
    }
  for (const a of paginas) console.log(n, a.puerto, `${medio(a.ms).toFixed(1)} ms (${(1000 / medio(a.ms)).toFixed(1)} fps), p95 ${medio(a.p95).toFixed(0)} ms, ${a.c} dibujos, ${(a.k / 1e6).toFixed(2)} M`, "|", a.ms.map((q) => q.toFixed(1)).join(" "));
  for (const a of paginas) await a.p.close();
}
await Promise.all(abiertos.map((x) => x.close()));
process.exit();
