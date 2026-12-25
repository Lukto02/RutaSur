// Que se haga de noche manejando: cuándo cambian las sombras del sol a las de los faros, qué cuadros se alargan y cómo se ve en el medio.
//   enseguida: llega con el sol por ponerse y la hora corre como en el juego (un día en 48 minutos).   golpe: llega de día y pasa a las 22.
//   lluvia: llega de día y se larga a llover ya.
//   GPU=1 [RAIZ=...] [CALIDAD=alta] [CAPTURAS=carpeta] [SEG=100] node survey/anochecer.mjs lat,lon enseguida golpe lluvia
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { daylight } from "../src/cielo/daylight.js";
import { mesDelJuego } from "../src/campo/cultivos.js";
const { PUERTO = 5197, RAIZ = "/", CALIDAD = "alta", CAPTURAS, SEG = 100 } = process.env,
  [lugar, ...casos] = process.argv.slice(2),
  [lat, lon] = lugar.split(",").map(Number),
  quien = RAIZ.split("/").at(-2) || "actual";
if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
// El sol todavía arriba del horizonte: faltan unos 25 s de juego para el cambio.
let h0 = 14;
while (daylight(h0, { lat, lon, mes: mesDelJuego("") }).night < 0.15) h0 += 1 / 60;
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const caso of casos) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 200)));
  p.on("console", (m) => /shader error|program info/i.test(m.text()) && console.log("SOMBREADOR", m.text().slice(0, 300)));
  try {
    const t0 = Date.now();
    await p.goto(`http://localhost:${PUERTO}${RAIZ}?lat=${lat}&lon=${lon}&calidad=${CALIDAD}&hora=${caso === "enseguida" ? h0.toFixed(3) : 14}&policia=0`, { waitUntil: "commit", timeout: 90000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car && document.querySelector("#coords")?.textContent, undefined, { timeout: 280000, polling: 50 });
    const llega = (Date.now() - t0) / 1000;
    await p.evaluate(({ caso, seg }) => {
      const S = (globalThis.__anochecer = { largos: [], cambio: null, fin: false, ms: [] }), W = __world, c = __car, cuadro = () => new Promise(requestAnimationFrame);
      let foco = null;
      W.scene.traverse((o) => o.isSpotLight && o.shadow?.mapSize.x > 0 && (foco ??= o));
      (async () => {
        let { x, z, h } = c, antes = await cuadro();
        const era = foco.castShadow, de = antes;
        if (caso === "golpe") __setHour(22);
        if (caso === "lluvia") __weather.set("lluvia");
        let puesta = antes;
        while (antes - de < seg * 1000) {
          const t = await cuadro(), d = t - antes, m = 22 * Math.min(d, 250) / 1000, n = Math.max(1, Math.ceil(m / 0.5));
          antes = t;
          S.ms.push(d);
          if (d > 150) S.largos.push(`${((t - de) / 1000).toFixed(1)} s: ${d.toFixed(0)} ms`);
          if (caso === "enseguida" && t - puesta > 200) __setHour(__hora + ((t - puesta) / 1000) * (24 / (48 * 60)), false), (puesta = t);
          if (S.cambio === null && foco.castShadow !== era) S.cambio = [(t - de) / 1000, __hora, __coche.userData.night];
          for (let k = 0; k < n; k++) {
            const q = W.nearest(x + Math.sin(h) * 15, z - Math.cos(h) * 15, 40);
            if (q?.seg) { const g = Math.atan2(q.x - x, -(q.z - z)) - h; h += Math.atan2(Math.sin(g), Math.cos(g)) * 0.05; }
            const nx = x + (Math.sin(h) * m) / n, nz = z - (Math.cos(h) * m) / n;
            if (!W.tile(nx, nz)) { h += Math.PI; break; }
            (x = nx), (z = nz);
          }
          Object.assign(c, { x, z, h, vx: Math.sin(h) * 22, vz: -Math.cos(h) * 22, yaw: 0, steer: 0 });
        }
        S.fin = true;
      })();
    }, { caso, seg: +SEG });
    for (let k = 0; !(await p.evaluate(() => __anochecer.fin)); k++) {
      if (CAPTURAS && k < 12) await p.screenshot({ path: `${CAPTURAS}/${quien}-${caso}-${String(k).padStart(2, "0")}.jpg`, type: "jpeg", quality: 85 });
      await p.waitForTimeout(6000);
    }
    const s = await p.evaluate(() => __anochecer), ms = [...s.ms].sort((x, y) => x - y);
    console.log(`${lugar} ${caso} ${quien} (hora ${h0.toFixed(2)}): llegó a los ${llega.toFixed(1)} s · ${s.cambio ? `las sombras cambiaron a los ${s.cambio[0].toFixed(1)} s, a las ${s.cambio[1].toFixed(2)}, noche ${s.cambio[2].toFixed(2)}` : "las sombras no cambiaron"} · cuadro ${(ms.reduce((x, y) => x + y, 0) / ms.length).toFixed(1)}, p95 ${ms[Math.floor(ms.length * 0.95)].toFixed(0)}, peor ${ms.at(-1).toFixed(0)} ms · de más de 150 ms: ${s.largos.join(", ") || "ninguno"}`);
  } catch (e) { console.log(caso, "FALLÓ", e.message.slice(0, 200)); }
  await p.close();
}
await b.close();
process.exit();
