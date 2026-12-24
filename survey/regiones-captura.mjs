// Captura paciente para revisar los estilos regionales (agente regiones): como captura.mjs, pero espera
// mucho más (la carga de datos de una ciudad nueva puede pasar los 5 minutos con el 5197 ocupado) y, si la
// página avisa "No se pudo cargar la zona", aprieta M para reintentar, hasta 3 veces.
// Uso: PUERTO=5197 GPU=1 node survey/regiones-captura.mjs salida.jpg lat lon rumbo [x,y ...]
// Cada x,y (píxel de la captura de 1100 × 640) tira un rayo desde la cámara e imprime qué hay: objeto,
// material, color por vértice (los shaders de calle eligen la rama por ese color) y la casa de suburb.js
// más cercana al punto (alto, pisos medidos, techo y color medidos).
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";

const [out, lat, lon, rumbo = 0, ...px] = process.argv.slice(2);
const browser = await chromium.launch({
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1100, height: 640 } });
p.on("pageerror", (e) => console.error("ERROR", e.message, (e.stack || "").split("\n").slice(1, 3).join(" | ")));
// Si la GPU pierde el contexto (pasa con varias capturas con GPU=1 a la vez), al recuperarlo las
// texturas no vuelven: paredes negras, árboles sin hojas, suelo de colores planos. La captura no sirve.
let lost = false;
p.on("console", (m) => /Context Lost/.test(m.text()) && (lost = true));
// Errores de compilación de sombreadores (three los manda a console.error): un onBeforeCompile roto.
p.on("console", (m) => m.type() === "error" && /THREE|shader|ERROR:/i.test(m.text()) && console.error(m.text().slice(0, 1200)));
const t0 = Date.now(),
  seg = () => Math.round((Date.now() - t0) / 1000) + " s";
await p.goto(`http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}`, { timeout: 300000 });
let ok = false;
for (let k = 0; k < 4 && !ok; k++) {
  ok = await p
    .waitForFunction(
      () => document.querySelector("#coords")?.textContent || /No se pudo/.test(document.querySelector("#notice")?.textContent || ""),
      undefined,
      { timeout: 420000 },
    )
    .then(() => p.evaluate(() => !!document.querySelector("#coords")?.textContent))
    .catch(() => false);
  if (!ok) {
    console.error("reintento", k + 1, seg(), await p.evaluate(() => document.querySelector("#notice")?.textContent));
    await p.keyboard.press("KeyM");
  }
}
if (!ok) {
  console.error("no cargó", seg());
  await browser.close();
  process.exit(1);
}
await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 240000 }).catch(() => {});
await p.waitForTimeout(8000);
await p.keyboard.press("KeyH");
await p.waitForTimeout(800);
await p.screenshot({ path: out, type: "jpeg", quality: 88 });
console.log(out, lost ? "NO SIRVE: la GPU perdió el contexto (paredes negras); repetir" : "ok", seg());
if (px.length) {
  const res = await p.evaluate((px) => {
    const ray = new globalThis.__Raycaster(),
      cam = globalThis.__camera,
      w = globalThis.__world;
    return px.map((s) => {
      const [x, y] = s.split(",").map(Number);
      ray.setFromCamera({ x: (x / 1100) * 2 - 1, y: 1 - (y / 640) * 2 }, cam);
      const h = ray.intersectObjects(globalThis.__scene.children, true).filter((h) => h.object.visible)[0];
      if (!h) return s + " nada";
      const o = h.object,
        m = Array.isArray(o.material) ? o.material[h.face?.materialIndex || 0] : o.material,
        chain = [];
      for (let a = o; a && chain.length < 4; a = a.parent) chain.push(a.name || a.type);
      const col = h.face && o.geometry.attributes.color,
        vc = col ? [0, 1, 2].map((j) => +col.getComponent(h.face.a, j).toFixed(3)) : null;
      // Casa más cercana al punto en las celdas de suburb.js.
      let casa = null,
        best = 12;
      for (const t of w.tiles.values())
        for (const c of t.neighborhood?.cells?.values() || [])
          for (const hs of c.houses || []) {
            const d = Math.hypot(hs.x - h.point.x, hs.z - h.point.z);
            if (d < best) {
              best = d;
              casa = { d: +d.toFixed(1), h: hs.h, levels: hs.levels, roof: hs.roof, paint: hs.paint, pitch: hs.pitch, front: hs.frontStrip };
            }
          }
      // Sin color por vértice: el color del material, la textura y quién la armó (userData).
      const extra = vc ? "" : ` color=${m?.color?.getHexString()} mapa=${m?.map?.image?.src?.slice(-40) || m?.map?.image?.width || ""} datos=${Object.keys(o.userData).join("+")} nombreMat=${m?.name || ""} transp=${m?.transparent} orden=${o.renderOrder}`;
      return `${s} d=${h.distance.toFixed(1)} y=${h.point.y.toFixed(2)} ${chain.join("<")} ${m?.type}${extra} uv=${!!o.geometry.attributes.uv} regional=${!!m?.userData?.regional} vc=${vc} casa=${JSON.stringify(casa)}`;
    });
  }, px);
  for (const r of res) console.log(r);
}
await browser.close();
