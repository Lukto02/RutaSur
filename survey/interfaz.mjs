// La interfaz en pantalla: el viaje de entrada, manejando, cada solapa del menú y un viaje desde el mapa.
//   GPU=1 [ANCHO=1440 ALTO=810] node survey/interfaz.mjs [paso,paso...]   (entrada, manejo, menu, buscar, viaje, ruta)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const only = process.argv[2]?.split(","),
  do_ = (k) => !only || only.includes(k),
  dir = process.env.CARPETA || "survey/cache/interfaz",
  [w, h] = [+process.env.ANCHO || 1440, +process.env.ALTO || 810];
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await browser.newPage({ viewport: { width: w, height: h } });
const seen = new Set(),
  say = (t) => !seen.has(t) && (seen.add(t), console.log(t.slice(0, 600)));
p.on("pageerror", (e) => say("ERROR " + e.stack.split("\n").slice(0, 4).join(" | ")));
p.on("console", (m) => (/CONTEXT_LOST|Shader Error|WebGL.*INVALID|vuelo/.test(m.text()) || m.type() === "error") && say(m.type() + " " + m.text()));
const shot = (n) => p.screenshot({ path: `${dir}/${n}.jpg`, type: "jpeg", quality: 88 });
const base = `http://localhost:${process.env.PUERTO || 5197}/`;
const start = Date.now(),
  t = () => ((Date.now() - start) / 1000).toFixed(1);
await p.goto(base + (do_("entrada") ? (process.env.LUGAR || "?destino=C%C3%B3rdoba") : (do_("viaje") ? "?lat=-31.4095&lon=-64.186" : "?lat=-31.4095&lon=-64.186&calidad=alta")));
const ready = () => p.waitForFunction(() => document.querySelector("#coords").textContent && !document.body.classList.contains("flying"), undefined, { timeout: 90000 });
// Saca una foto cada vez que cambia lo que se ve del viaje.
async function follow(prefix, max = 60) {
  const end = Date.now() + max * 1000;
  for (let i = 0; Date.now() < end; i++) {
    const s = await p.evaluate(() => [document.querySelector("#flight").classList.contains("on"), document.body.classList.contains("flying"), document.querySelector("#flightStep").textContent, document.querySelector("#flightBar").style.width]).catch(() => null);
    console.log(prefix, i, t(), JSON.stringify(s));
    await shot(prefix + String(i).padStart(2, "0"));
    if (s && !s[1] && i > 1) break;
    await p.waitForTimeout(s?.[0] ? 900 : 250);
  }
}
if (do_("entrada")) await follow("entrada");
else await ready().then(() => p.waitForTimeout(6000));
if (do_("manejo")) {
  await p.waitForTimeout(1500);
  await p.keyboard.down("KeyW");
  await p.waitForTimeout(3500);
  await shot("manejo");
  await p.keyboard.up("KeyW");
}
if (do_("menu")) {
  for (const [key, name] of [["KeyM", "mapa"], [null, "garaje"], [null, "ajustes"], [null, "controles"], [null, "creditos"]]) {
    if (key) await p.keyboard.press(key);
    else await p.evaluate((n) => __menu.open(n), name);
    await p.waitForTimeout(name === "mapa" ? 5000 : 1300);
    await shot("menu-" + name);
    if (name === "garaje") for (const k of [2, 3]) { await p.waitForTimeout(6000); await shot("menu-garaje" + k); }
  }
  await p.evaluate(() => __menu.open("mapa"));
  await p.click("[data-layer=calles]");
  await p.waitForTimeout(3000);
  await shot("menu-calles");
  await p.click("[data-layer=satelite]");
  await p.keyboard.press("Escape");
}
if (do_("buscar")) {
  await p.keyboard.press("KeyM");
  await p.fill("#query", "san martin 700, mendoza");
  await p.waitForTimeout(3500);
  console.log("buscar", await p.evaluate(() => document.querySelector("#results").innerText.replace(/\n/g, " | ")));
  await shot("buscar");
  await p.fill("#query", "tilcara");
  await p.waitForTimeout(3000);
  await p.click("#results button");
  await p.waitForTimeout(4500);
  await shot("buscar-tilcara");
  if (!do_("viaje")) await p.keyboard.press("Escape");
}
if (do_("viaje")) {
  if (!do_("buscar")) {
    await p.keyboard.press("KeyM");
    await p.waitForTimeout(800);
    await p.click("#spots button:nth-child(6)");
    await p.waitForTimeout(2500);
  }
  await p.evaluate(() => document.querySelector("#go").click());
  await follow("viaje");
}
if (do_("ruta")) {
  for (let i = 0; i < 3; i++) await p.keyboard.press("KeyC");
  // Un destino a unas cuadras, con el camino marcado.
  await p.evaluate(() => { const [a, b] = __world.ll(__car.x + 420, __car.z + 330); __gps.set(a, b, "Prueba"); });
  await p.waitForTimeout(2500);
  await shot("ruta");
  console.log("ruta", await p.evaluate(() => document.querySelector("#route").innerText.replace(/\n/g, " | ")));
}
console.log("fin", t());
await browser.close();
