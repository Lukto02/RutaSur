// Ficha pareja de cada auto, para revisarlos todos con la misma lista (README, "Revisión pareja de los autos"):
//   GPU=1 PUERTO=5273 node survey/revision-autos.mjs carpeta [nombres|propios|transito] [ANTES=1] [MODELOS=carpeta] [VISTAS=...]
// Una hoja por auto: <nombre>.jpg (los manejables) y <nombre>-t.jpg (el liviano del tránsito). Usa survey/vitrina/propio.html.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [dir, cuales = "todos"] = process.argv.slice(2),
  E = process.env,
  PROPIOS = ["gol", "p208", "r12", "uno", "corolla", "hilux", "p504", "furgon"],
  LIVIANOS = [...PROPIOS, "ka", "taxi", "patrullero", "o405"].map((n) => n + "-t");
const lista = cuales === "todos" ? [...PROPIOS, ...LIVIANOS] : cuales === "propios" ? PROPIOS : cuales === "transito" ? LIVIANOS : cuales.split(",");
// tope 1: la rueda arriba del todo con el auto a -70 mm; tope 0 y +50: colgando.
const PROPIO = [
  { vista: "t34" }, { vista: "frente" }, { vista: "lado" }, { vista: "cola" },
  { vista: "c34" }, { vista: "techo", fov: 28 }, { vista: "faro" }, { vista: "farol" },
  { vista: "rueda", altura: -70, tope: 1, giro: 1, texto: "a tope, -70 mm, doblada" }, { vista: "ruedat", altura: -70, tope: 1, texto: "atrás a tope, -70 mm" }, { vista: "rueda", altura: 50, texto: "+50 mm" }, { vista: "lado", cebra: 1, texto: "cebra" },
  { vista: "vidrio" }, { vista: "adentro" }, { vista: "puesto", texto: "conductor" }, { vista: "t34", cebra: 1, texto: "cebra" },
  { vista: "tres4", noche: 1, texto: "noche" }, { vista: "atras", noche: 1, freno: 1, guino: 1, texto: "noche, freno y guiño" }, { vista: "faro", noche: 1, guino: -1, texto: "faro de noche" }, { vista: "farol", freno: 1, texto: "freno de día" },
];
const LIVIANO = [
  { vista: "t34" }, { vista: "frente" }, { vista: "lado" }, { vista: "cola" },
  { vista: "c34" }, { vista: "techo", fov: 28 }, { vista: "faro" }, { vista: "farol" },
  { vista: "rueda" }, { vista: "vidrio" }, { vista: "lado", cebra: 1, texto: "cebra" }, { vista: "t34", cebra: 1, texto: "cebra" },
  { vista: "tres4", noche: 1, texto: "noche" }, { vista: "atras", noche: 1, freno: 1, guino: 1, texto: "noche, freno y guiño" }, { vista: "frente", noche: 1, guino: -1, texto: "guiño" }, { vista: "atras", freno: 1, texto: "freno de día" },
];
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ headless: false, args: ["--headless=new", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
try {
  const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 500)));
  p.on("console", (m) => ["error", "warning"].includes(m.type()) && !/GPU stall|ReadPixels/.test(m.text()) && console.log(m.text().slice(0, 900)));
  await p.goto(`http://localhost:${E.PUERTO || 5194}/survey/vitrina/propio.html?${E.ANTES ? "antes=1&" : ""}${E.MODELOS ? "modelos=" + E.MODELOS : ""}`);
  await p.waitForFunction(() => document.title === "listo", undefined, { timeout: 120000 });
  for (const n of lista) {
    const liviano = n.endsWith("-t"),
      auto = n.replace(/-t$/, ""),
      quiero = E.VISTAS?.split(","),
      tomas = (liviano ? LIVIANO : PROPIO).filter((t) => !quiero || quiero.includes(t.vista)).map((t) => ({ texto: t.vista, ...t, auto, liviano, ...(E.COLOR ? { color: +E.COLOR } : {}) }));
    const { url, info } = await p.evaluate(([t, w, h, c]) => __hoja(t, w, h, c), [tomas, +(E.W || 480), +(E.H || 300), +(E.COL || 4)]);
    fs.writeFileSync(`${dir}/${n}.jpg`, Buffer.from(url.split(",")[1], "base64"));
    console.log(n, info[0].dibujos, "dibujos", info[0].tris, "triángulos");
  }
} finally {
  await b.close();
}
process.exit();
