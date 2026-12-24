// ¿Se ve nítido el viaje por satélite de la pantalla de carga? Sin placa: el juego no dibuja, el satélite sí (es un lienzo 2D).
//   PUERTO=5197 [IGN=cuelga|error] [OTRA=1: segunda visita, con lo guardado] [FOTOS=carpeta] node survey/viaje-nitido.mjs nombre,lat,lon ...
// Muestra, por tramo de zoom, cuánto se estira en promedio cada píxel de la foto (1 = nítido, 4 o más = pixelado).
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }),
  { PUERTO = 5197, IGN, FOTOS, MAX = 50 } = process.env;
if (FOTOS) mkdirSync(FOTOS, { recursive: true });
await Promise.all(process.argv.slice(2).map(async (q) => {
  const [nombre, lat, lon] = q.split(","),
    cx = await b.newContext({ viewport: { width: 1400, height: 800 } }),
    p = await cx.newPage();
  let ign = 0, eox = 0;
  const cuenta = (r, ok) => (/imagenes\.ign/.test(r.url()) ? (ign += ok) : /maps\.eox/.test(r.url()) && (eox += ok));
  p.on("requestfinished", (r) => cuenta(r, 1));
  if (IGN) await cx.route(/imagenes\.ign\.gob\.ar/, async (r) => {
    if (IGN === "cuelga") await new Promise((ok) => setTimeout(ok, 60000));
    await r.fulfill({ status: 503, body: "" }).catch(() => {});
  });
  await p.addInitScript(() => {
    let r;
    Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } });
  });
  for (const vuelta of process.env.OTRA ? [1, 2] : [1]) {
  ign = eox = 0;
  const t0 = Date.now(), m = [];
  await p.goto(`http://localhost:${PUERTO}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14&policia=0&vuelo=1`, { waitUntil: "commit" });
  let foto = 0;
  while (Date.now() - t0 < MAX * 1000) {
    await new Promise((ok) => setTimeout(ok, 200));
    let v = null;
    for (const w of p.workers()) if (/swoop/.test(w.url())) v = await Promise.race([w.evaluate(() => self.__nitidez || null).catch(() => null), new Promise((ok) => setTimeout(ok, 1500, null))]);
    if (v) m.push({ t: (Date.now() - t0) / 1000, ...v });
    const s = (Date.now() - t0) / 1000;
    if (FOTOS && v && s > foto * 4 + 4) await p.screenshot({ path: `${FOTOS}/${nombre}-${++foto}.jpg`, type: "jpeg", quality: 80, timeout: 5000 }).catch(() => {});
    if (m.length > 5 && (await p.evaluate(() => !document.getElementById("flight").classList.contains("on")).catch(() => false))) break;
  }
  const tramos = [[0, 9], [9, 13], [13, 15], [15, 16], [16, 20]].map(([a, z]) => {
    const l = m.filter((v) => v.z >= a && v.z < z);
    return l.length ? `z${a}-${z}: ${(l.reduce((s, v) => s + v.x, 0) / l.length).toFixed(1)}x (${l.length})` : null;
  }).filter(Boolean);
  if (process.env.SERIE) console.log(m.filter((v, i) => i < 24).map((v) => `${v.t.toFixed(1)}s z${v.z.toFixed(1)} ${v.x.toFixed(1)}x`).join(" · "));
  const claro = m.find((v) => v.z > 13 && v.x < 2.2);
  console.log(`${nombre}${vuelta > 1 ? " (otra vez)" : ""} · ${m.length} muestras en ${((Date.now() - t0) / 1000).toFixed(0)} s · estirado ${tramos.join(" · ")} · pixelado (>4x) ${Math.round((100 * m.filter((v) => v.x > 4).length) / m.length)} % del viaje · llegando nítido a los ${claro ? claro.t.toFixed(1) + " s" : "NUNCA"} · bajó ${eox} EOX y ${ign} IGN`);
  }
  await cx.close();
}));
await b.close();
