// Los dos caminos del sonido en un navegador de verdad, sin cargar el juego: con AudioWorklet y sin él (como por http en
// la red local). Comprueba que cargue lo grabado y que suene; con el servidor andando:
//   node survey/sonido-camino.mjs [--puerto 5197]
import { chromium } from "playwright";
const i = process.argv.indexOf("--puerto"),
  base = `http://localhost:${i > 0 ? process.argv[i + 1] : 5197}/`;
const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
let mal = 0;
try {
  for (const sin of [false, true]) {
    const p = await b.newPage();
    p.on("console", (m) => /sonido|motores/i.test(m.text()) && console.log("  consola:", m.text()));
    p.on("pageerror", (e) => console.log("  ERROR", e.message));
    if (sin) await p.addInitScript(() => Object.defineProperty(BaseAudioContext.prototype, "audioWorklet", { value: undefined }));
    await p.goto(base + "sonido/creditos.html");
    const r = await p.evaluate(async () => {
      const m = await import("/src/sonido/sound.js"),
        o = new m.Sonido(document.body);
      // Para saber cuándo llegó lo grabado.
      let llego;
      const cargado = new Promise((ok) => ((llego = ok), setTimeout(() => ok(0), 15000)));
      const f = window.fetch;
      window.fetch = async (u, ...a) => {
        const r = await f(u, ...a);
        if (String(u).includes("motores.bin")) setTimeout(() => llego(+r.headers.get("content-length")), 500);
        return r;
      };
      await o.iniciar();
      const c = o.ctx,
        an = c.createAnalyser(),
        x = new Float32Array((an.fftSize = 8192));
      o.master.gain.value = 1;
      o.master.connect(an);
      const medir = async (estado) => {
        o.nodo.port.postMessage({ estado });
        await new Promise((r) => setTimeout(r, 2500));
        an.getFloatTimeDomainData(x);
        return +(20 * Math.log10(Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length) + 1e-9)).toFixed(1);
      };
      const e = { auto: "gol", v: 0, corte: 6300, voces: [] };
      return { nodo: o.nodo.constructor.name, cargado: await cargado, ralenti: await medir({ ...e, rpm: 850, carga: 0 }), fondo: await medir({ ...e, rpm: 4500, carga: 1 }) };
    });
    console.log(sin ? "sin AudioWorklet" : "con AudioWorklet", JSON.stringify(r));
    if (!r.cargado || !(r.fondo > r.ralenti + 6)) mal = 1;
    await p.close();
  }
} finally {
  await b.close();
}
process.exitCode = mal;
