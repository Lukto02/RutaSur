// Las pantallas de la interfaz en varios tamaños con una sola carga, y lo que se ve mal en cada una (textos cortados, tapados o afuera).
//   GPU=1 TURNOS_GPU=4 node survey/ui-fotos.mjs carpeta [lat,lon]      (PUERTO, HORA)
// TAMANOS=1280x720,1920x1080 · TEL=1: dedos en vez de mouse (844x390 y 390x844) · PANTALLAS=hud,taller,… · TALLER=1: entra al más cercano
// SIN=1: sin dibujar el mundo ni usar la placa; para mirar la maqueta alcanza. CON='…': algo que correr en la página antes de las fotos.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const E = process.env,
  [dir, q = "-34.6048,-58.3813"] = process.argv.slice(2),
  tel = !!E.TEL,
  tamanos = (E.TAMANOS || (tel ? "844x390,390x844" : "1280x720,1920x1080,2560x1440")).split(",").map((t) => t.split("x").map(Number)),
  TODAS = ["hud", "pausa", "mapa", "viajes", "rally", "picadas", "garaje", "taller", "ajustes", "controles", "creditos"],
  pantallas = E.PANTALLAS ? E.PANTALLAS.split(",") : TODAS;
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: E.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] }),
  cx = await b.newContext({ viewport: { width: tamanos[0][0], height: tamanos[0][1] }, ...(tel ? { hasTouch: true, isMobile: true } : {}) }),
  p = await cx.newPage();
// Sin GPU sale un rectángulo negro en el espejo vertical de cada panel opaco: es del dibujo por software, no de la interfaz.
if (!E.GPU) console.log("sin GPU: los rectángulos negros arriba de los paneles son de la captura");
if (E.SIN)
  await p.addInitScript(() => {
    let r;
    Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } });
    addEventListener("DOMContentLoaded", () => document.head.append(Object.assign(document.createElement("style"), { textContent: "#view{opacity:0} body{background:#8f8b82}" })));
  });
p.on("pageerror", (e) => console.log("ERROR", e.message));

// Lo que se ve mal, desde adentro de la página: cada texto suelto, si se corta, si otro lo tapa, si se va de la pantalla o si contrasta poco.
export function revisar() {
  const mal = [],
    raiz = document.querySelector("#menu[open] > section:not([hidden])") || document.querySelector("#hud"),
    lum = (c) => c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0),
    color = (s) => (s.match(/[\d.]+/g) || []).map(Number);
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode()); ) {
    const texto = n.textContent.trim(),
      e = n.parentElement;
    if (!texto || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest(".fuera, .nativo, .leaflet-tile-pane")) continue;
    const g = document.createRange();
    g.selectNodeContents(n);
    const r = g.getBoundingClientRect(),
      cs = getComputedStyle(e),
      dice = (que) => mal.push(`${que}: "${texto.slice(0, 40)}" (${e.id || e.className || e.tagName})`);
    if (!r.width) continue;
    // Lo que se corre con la barra no cuenta: sólo lo que está adentro del recuadro que lo recorta.
    let visible = true;
    for (let c = e; c && c !== raiz; c = c.parentElement) {
      const o = getComputedStyle(c),
        k = c.getBoundingClientRect();
      if (o.overflowX === "visible" && o.overflowY === "visible") continue;
      if (r.bottom <= k.top + 2 || r.top >= k.bottom - 2 || r.right <= k.left || r.left >= k.right) visible = false;
      else if (r.right > k.right + 1.5 || r.left < k.left - 1.5) dice(o.textOverflow === "ellipsis" ? "con puntos" : "cortado");
      if (!visible) break;
    }
    if (!visible) continue;
    if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) dice("afuera");
    for (const x of [r.left + 2, r.left + r.width / 2, r.right - 2]) {
      const t = document.elementFromPoint(x, r.top + r.height / 2);
      if (t && r.top >= 0 && r.bottom <= innerHeight && t.closest("#menu, #hud, #touch, #botones, #notice, footer") && !e.contains(t) && !t.contains(e)) {
        dice("tapado por " + (t.id || t.getAttribute("class") || t.tagName));
        break;
      }
    }
    let fondo = null;
    for (let c = e; c && !fondo; c = c.parentElement) {
      const q = color(getComputedStyle(c).backgroundColor);
      if (q.length === 3 || q[3] > 0.8) fondo = q.slice(0, 3);
      else if (getComputedStyle(c).backgroundImage !== "none") break;
    }
    if (fondo) {
      const a = lum(color(cs.color).slice(0, 3)),
        z = lum(fondo),
        k = (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05);
      if (k < 4.5) dice("contraste " + k.toFixed(1));
    }
  }
  return [...new Set(mal)];
}
const listo = () => p.waitForFunction(() => globalThis.__world && !document.body.matches(".cargando,.flying") && document.querySelector("#coords")?.textContent, undefined, { timeout: 150000 }),
  ir = (lat, lon) => p.goto(`http://localhost:${E.PUERTO || 5197}/?lat=${lat}&lon=${lon}&hora=${E.HORA || 14}${E.SIN ? "&calidad=baja&vuelo=0" : ""}${E.EXTRA || ""}`, { waitUntil: "commit" });
let [lat, lon] = q.split(",");
await ir(lat, lon);
if (!E.PANTALLAS) {
  await p.waitForTimeout(3500);
  for (const [width, height] of tamanos) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(400);
    await p.screenshot({ path: `${dir}/carga-${width}.jpg`, type: "jpeg", quality: 88 });
  }
}
await listo();
if (E.TALLER) {
  // Las teselas de alrededor siguen llegando.
  await p.waitForFunction(() => [...__world.tiles.values()].some((t) => t.stations.some((s) => s.taller)), undefined, { timeout: 120000 });
  const s = await p.evaluate(() => {
    const c = __coche.position,
      s = [...__world.tiles.values()].flatMap((t) => t.stations.filter((s) => s.taller)).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0];
    return s && __world.ll(s.x, s.z);
  });
  console.log("taller", s.join());
  await ir(...s);
  await listo();
  await p.waitForTimeout(3000);
  await p.evaluate(() => (document.body.dataset.usa = "teclado"));
  await p.keyboard.press("KeyE");
  await p.waitForSelector('#menu[open] [data-pane="taller"]:not([hidden])', { timeout: 60000 });
}
await p.waitForTimeout(E.ESPERA ? +E.ESPERA : 6000);
if (E.CON) await p.evaluate(E.CON);
for (const t of pantallas) {
  if (t === "hud") await p.evaluate(() => document.querySelector("#menu").close());
  else if (!(E.TALLER && t === "taller")) await p.evaluate((t) => __menu.open(t), t);
  const tira = await p.evaluate((t) => (t === "hud" ? 0 : document.querySelector("#menu > section:not([hidden])").grupos ? document.querySelectorAll("#menu > section:not([hidden]) .tira button").length : 0), t);
  for (const [width, height] of tamanos) {
    await p.setViewportSize({ width, height });
    // El mapa se encuadra al abrirse.
    if (["mapa", "viajes", "rally"].includes(t)) await p.evaluate((t) => __menu.show(t), t);
    await p.waitForTimeout(["mapa", "viajes", "rally"].includes(t) ? 2500 : 900);
    for (let i = 0; i < Math.max(1, tira); i++) {
      const g = tira ? await p.evaluate((i) => {
        const s = document.querySelector("#menu > section:not([hidden])"),
          n = [...s.querySelectorAll(".tira button")][i].textContent;
        s.grupos.ir(n);
        return n;
      }, i) : "";
      await p.waitForTimeout(250);
      const n = [t, g, width].filter(Boolean).join("-");
      await p.screenshot({ path: `${dir}/${n}.jpg`, type: "jpeg", quality: 88 });
      const mal = await p.evaluate(revisar);
      if (mal.length) console.log(n + "\n  " + mal.join("\n  "));
    }
  }
}
await b.close();
