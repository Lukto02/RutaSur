// Varias hojas del auto propio con un solo navegador (y un solo turno de la placa), como survey/propio.mjs:
//   [GPU=1] [PUERTO=5197] [ANTES=1] node survey/propio-lote.mjs carpeta hojas.json|'JSON'
// hojas: { nombre: { tomas: [...], w, h, col } } o { nombre: [tomas] }. "auto":"*" son los ocho.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
import { PROPIOS } from "../src/vehiculos/garaje.js";
const [carpeta, crudo] = process.argv.slice(2),
  E = process.env,
  OCHO = PROPIOS,
  hojas = JSON.parse(crudo.trim().startsWith("{") ? crudo : fs.readFileSync(crudo, "utf8"));
fs.mkdirSync(carpeta, { recursive: true });
const b = await chromium.launch(E.GPU ? { headless: false, args: ["--headless=new", "--use-angle=d3d11", "--ignore-gpu-blocklist"] } : { args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 500)));
  p.on("console", (m) => ["error", "warning"].includes(m.type()) && !/GPU stall|ReadPixels|404/.test(m.text()) && console.log(m.text().slice(0, 900)));
  await p.goto(`http://localhost:${E.PUERTO || 5197}/survey/vitrina/propio.html?${E.ANTES ? "antes=1&" : ""}${E.MODELOS ? "modelos=" + E.MODELOS : ""}`);
  await p.waitForFunction(() => document.title === "listo", undefined, { timeout: 180000 });
  // El servidor de medir no mira los cambios de survey/ (vite-medir.config.mjs): lo que se abre y lo que se pide aparte (`pose`: código que
  // corre con el auto ya puesto) se agrega acá, sin depender de la copia de propio.js que tenga guardada.
  await p.evaluate(() => {
    __coche.userData.apuro = true; // el interior, entero en el momento (car.js lo arma de a pedazos)
    const V = __coche.userData.vestidor,
      anda = V.anda,
      foto = __foto;
    let t = {};
    V.anda = function (...a) {
      for (const k of ["capo", "puertaI", "puertaD"]) V.aberturas?.pone(k, t.abre?.[k] || 0);
      if (t.pose) new Function("car", "T", t.pose)(__coche, __T);
      return anda.apply(this, a);
    };
    // `ojos`: desde donde mira el que maneja (en grados, para dónde gira la cabeza); `lluvia`: 0 a 1; `abre.motor`: lo tocado que está.
    let acomoda = __coche.userData.acomoda;
    __coche.userData.acomoda = (p, dt, o) => {
      acomoda(p, dt, { ...o, adentro: t.ojos !== undefined, lluvia: t.lluvia || 0 });
      if (t.ojos === undefined) return;
      const c = new __T.PerspectiveCamera();
      __coche.userData.ojos(c, (t.ojos * Math.PI) / 180, 9);
      t.vista = [c.position.toArray(), c.getWorldDirection(new __T.Vector3()).add(c.position).toArray()];
    };
    globalThis.__foto = (q, ...a) => ((t = q), foto(q, ...a));
  });
  for (const [nombre, h] of Object.entries(hojas)) {
    const { tomas, w = 560, h: alto = 350, col = 3 } = Array.isArray(h) ? { tomas: h } : h,
      T = tomas.flatMap((t) => (t.auto === "*" ? OCHO.map((auto) => ({ ...t, auto })) : [t]));
    const { url, info } = await p.evaluate(([t, a, c, d]) => __hoja(t, a, c, d), [T, w, alto, col]);
    fs.writeFileSync(`${carpeta}/${nombre}.jpg`, Buffer.from(url.split(",")[1], "base64"));
    console.log(nombre, info.map((i) => `${i.modelo}:${i.dibujos}/${i.tris}`).join(" "));
  }
} finally {
  await b.close();
}
process.exit();
