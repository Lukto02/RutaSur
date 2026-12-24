// Todos los autos manejables, de cerca y con la luz del juego: de tres cuartos adelante, de atrás y una rueda.
//    GPU=1 node survey/salon.mjs carpeta [nombres,separados]      (una sola carga del mundo; ~1 min)
import "./turno-gpu.mjs";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";
const [dir, lista] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 820, height: 480 } });
p.on("pageerror", (e) => console.log("ERROR", e.message));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=-34.5795&lon=-61.0915&calidad=alta&hora=15`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__ownModel, undefined, { timeout: 150000 });
await p.waitForTimeout(5000);
const autos = lista ? lista.split(",") : ["gol", "p208", "r12", "uno", "corolla", "hilux", "ka", "p504", "furgon"];
for (const n of autos) {
  await p.evaluate((n) => __elegir(n), n);
  await p.waitForTimeout(1200);
  const d = await p.evaluate(() => {
    const T = __T, c = new T.PerspectiveCamera(38, 820 / 480, 0.05, 900), g = __coche, m = g.matrixWorld;
    const v = (x, y, z) => new T.Vector3(x, y, z).applyMatrix4(m), out = [];
    // Sin lo instanciado (pasto, arbustos, tránsito): un yuyo pegado a la cámara tapaba el auto. No recortar
    // con el plano cercano: a esta distancia corta la trompa.
    const fuera = [];
    __scene.traverse((o) => o.isInstancedMesh && o.visible && fuera.push(o));
    for (const o of fuera) o.visible = false;
    for (const [a, l] of [[[3.6, 1.5, -5], [0, 0.6, 0]], [[-3.9, 1.7, 5.2], [0, 0.6, 0]], [[2.6, 0.55, -1.9], [0.7, 0.35, -1.25]]]) {
      c.position.copy(v(...a)); c.lookAt(v(...l));
      c.updateMatrixWorld();
      __renderer.setRenderTarget(null); __renderer.render(__scene, c); out.push(__renderer.domElement.toDataURL("image/jpeg", 0.92));
    }
    for (const o of fuera) o.visible = true;
    return out;
  });
  d.forEach((x, k) => writeFileSync(`${dir}/${n}-${k}.jpg`, Buffer.from(x.split(",")[1], "base64")));
}
await b.close();
// La hoja: una fila por auto.
await sharp({ create: { width: 3 * 820, height: autos.length * 480, channels: 3, background: "#000" } })
  .composite(autos.flatMap((n, i) => [0, 1, 2].map((k) => ({ input: `${dir}/${n}-${k}.jpg`, left: 820 * k, top: 480 * i }))))
  .jpeg({ quality: 88 })
  .toFile(`${dir}/hoja.jpg`);
