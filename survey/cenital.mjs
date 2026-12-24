// Vista cenital del juego al lado de la ortofoto del IGN, con el norte arriba y la misma escala,
// para revisar cruces, rotondas, empalmes y tréboles. Varios puntos con un solo Chromium:
//   GPU=1 PUERTO=5197 node survey/cenital.mjs carpeta nombre,lat,lon[,radio_m=60] ...
// o, como antes, uno solo a survey/cache/cenital/: node survey/cenital.mjs nombre lat lon [radio_m=60]
// Escribe <carpeta>/<nombre>.jpg (ortofoto a la izquierda, juego a la derecha).
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { orthoLayers } from "../src/mapa/ortho.js";

const args = process.argv.slice(2),
  varios = args[1]?.includes(",");
const dir = varios ? args[0] : "survey/cache/cenital",
  puntos = varios ? args.slice(1).map((a) => a.split(",")) : [args];
mkdirSync(dir, { recursive: true });

// Ortofoto: recorte cuadrado de 2r de lado en EPSG:3857 (escala corregida por la latitud).
async function ortho(lat, lon, r) {
  const R = 6378137,
    mx = (R * lon * Math.PI) / 180,
    my = R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)),
    d = r / Math.cos((lat * Math.PI) / 180);
  const i = Math.floor(((lon + 180) / 360) * 16384),
    j = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 16384);
  const url =
    "https://imagenes.ign.gob.ar/geoserver/ows?service=WMS&version=1.1.1&request=GetMap&layers=" +
    orthoLayers(i, j).join(",") +
    "&styles=&srs=EPSG:3857&bbox=" +
    [mx - d, my - d, mx + d, my + d].map((v) => v.toFixed(2)).join(",") +
    "&width=760&height=760&format=image/jpeg";
  return Buffer.from(await (await fetch(url)).arrayBuffer());
}

const browser = await chromium.launch({
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
for (const [name, lat, lon, radius = 60] of puntos) try {
  const r = +radius;
  const p = await browser.newPage({ viewport: { width: 760, height: 760 } });
  p.on("pageerror", (e) => console.error(e.message));
  await p.goto(`http://localhost:${process.env.PUERTO || (process.env.GPU ? 5197 : 5194)}/?lat=${lat}&lon=${lon}&rumbo=0`, { timeout: 120000 });
  await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 150000 });
  await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 1000 * (process.env.ORTO || 60) }).catch(() => console.log(name, "SIN ORTOFOTO"));
  await p.evaluate((r) => (globalThis.cenital = r), r);
  await p.addStyleTag({ content: "vite-error-overlay{display:none}" }); // errores de otro agente
  await p.keyboard.press("KeyH");
  await p.waitForTimeout(7000);
  const game = await p.screenshot({ type: "jpeg", quality: 88 });
  // El auto aparece sobre la calle más cercana (a veces a decenas de metros del punto pedido) y la
  // cámara lo sigue: la ortofoto se centra donde quedó la cámara, no en el punto pedido.
  const [la, lo] = await p.evaluate(() => globalThis.__world.ll(globalThis.__camera.position.x, globalThis.__camera.position.z));
  const photo = await ortho(la, lo, r);
  // Las dos lado a lado en una página en blanco.
  const both = await browser.newPage({ viewport: { width: 1530, height: 760 } });
  const src = (b) => "data:image/jpeg;base64," + b.toString("base64");
  await both.setContent(
    `<body style="margin:0;background:#000;display:flex;gap:10px">
      <img src="${src(photo)}" width=760 height=760><img src="${src(game)}" width=760 height=760>
      <div style="position:fixed;left:6px;top:4px;color:#ff0;font:12px sans-serif">ORTOFOTO IGN · ${2 * r} m</div>
      <div style="position:fixed;left:776px;top:4px;color:#ff0;font:12px sans-serif">JUEGO</div></body>`,
  );
  await both.waitForTimeout(300);
  writeFileSync(`${dir}/${name}.jpg`, await both.screenshot({ type: "jpeg", quality: 85 }));
  console.log(name, "ok", la.toFixed(6), lo.toFixed(6), r);
  await both.close();
  await p.close();
} catch (e) {
  console.log(name, "FALLÓ", e.message.split("\n")[0]);
}
await browser.close();
