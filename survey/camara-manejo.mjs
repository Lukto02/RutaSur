// La cámara de seguimiento en una maniobra fija (acelerar, curva, derrape con freno de mano, frenar): capturas y suavidad cuadro a cuadro.
//    GPU=1 PUERTO=5245 node survey/camara-manejo.mjs carpeta lat,lon,rumbo [auto]
import { chromium } from "playwright"; import { mkdirSync } from "node:fs"; import "./turno-gpu.mjs";
const [dir, q, auto = 0] = process.argv.slice(2), [lat, lon, rumbo] = q.split(","); mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : [] });
const p = await b.newPage({ viewport: { width: 1000, height: 560 } }), errores = new Set();
p.on("pageerror", (e) => errores.add(e.message.slice(0, 200)));
await p.goto(`http://localhost:${process.env.PUERTO || 5245}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=alta&hora=16&policia=0&trafico=0`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(0, 0), undefined, { timeout: 100000 });
if (+auto) await p.evaluate((n) => __elegir(n), auto);
await p.waitForTimeout(3000);
for (let i = 0; i < 3; i++) { await p.keyboard.press("KeyC"); await p.waitForTimeout(120); }
await p.evaluate(() => { const L = (globalThis.__L = []); const f = (t) => { const c = __camera, a = __car, e = c.matrixWorld.elements; L.push([t, Math.atan2(-e[8], e[10]), a.h, Math.hypot(a.vx, a.vz), Math.hypot(c.position.x - a.x, c.position.z - a.z), c.fov, a.x, a.z, c.position.x, c.position.z]); requestAnimationFrame(f); }; requestAnimationFrame(f); });
const foto = (n) => p.screenshot({ path: `${dir}/${n}.jpg`, type: "jpeg", quality: 88 }), k = p.keyboard, w = (ms) => p.waitForTimeout(ms);
await foto("0-quieto");
await k.down("KeyW"); await w(900); await foto("1-sale"); await w(5200); await foto("2-rapido");
await k.down("KeyA"); await w(550); await foto("3-curva"); await k.up("KeyA"); await k.down("KeyD"); await w(500);
await k.down("Space"); await w(550); await foto("4-derrape"); await k.up("Space"); await w(250); await foto("5-derrape"); await k.up("KeyD"); await w(700);
await k.down("KeyX"); await w(200); await foto("6-atras"); await k.up("KeyX"); await k.up("KeyW"); await k.down("KeyS"); await w(500); await foto("7-frena"); await k.up("KeyS");
console.log(await p.evaluate(() => {
  const L = __L, giro = [], n = L.length; let salto = 0, atras = 0, ds = [], fov = [];
  for (let i = 2; i < n; i++) { const dt = (L[i][0] - L[i - 1][0]) / 1000, d = (a, b) => { let x = a - b; return x - 2 * Math.PI * Math.round(x / 2 / Math.PI); }; const r = d(L[i][1], L[i - 1][1]) / dt; if (Math.abs(r) < 20) giro.push(r); ds.push(L[i][4]); fov.push(L[i][5]); }
  const m = (a) => [Math.min(...a), Math.max(...a)].map((x) => x.toFixed(2)).join(" a ");
  return `${n} cuadros; giro de la cámara ${m(giro)} rad/s; distancia ${m(ds)} m; campo ${m(fov)}°; velocidad máxima ${(Math.max(...L.map((l) => l[3])) * 3.6).toFixed(0)} km/h`;
}), [...errores]);
await b.close();
