// Aeropuertos desde el auto y desde arriba: GPU=1 node survey/aeropuerto-fotos.mjs carpeta lugar hora vista,vista...   (GPU=1 pasa por la fila)
import "./turno-gpu.mjs";
import fs from "node:fs"; import { VISTAS, LUGARES } from "./aeropuerto-vistas.mjs";
import { chromium } from "playwright";
while (fs.existsSync("C:/Users/lzarecki/Documents/MotoSim/RutaSur/survey/cache/PAUSA")) await new Promise((r) => setTimeout(r, 3000));
const [dir, lugar, hora, cuales] = process.argv.slice(2), L = LUGARES[lugar], T0 = Date.now();
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1200, height: 675 } });
p.on("pageerror", (e) => console.log("ERROR", e.stack.split("\n").slice(0, 5).join(" | ")));
p.on("console", (m) => /CONTEXT_LOST|Shader Error|lugar|aeropuerto|undefined/i.test(m.text()) && console.log(m.text().slice(0, 400)));
const rad = (L.rumbo * Math.PI) / 180, c = Math.cos(rad), s = Math.sin(rad), K = 111319.5;
const ll = (x, z) => { const e = x * c - z * s, n = -(x * s + z * c); return [L.lat + n / K, L.lon + e / K / Math.cos((L.lat * Math.PI) / 180)]; };
let cargado = false;
for (const n of cuales.split(",")) {
  const V = VISTAS[lugar][n]; if (!V) { console.log("no hay", n); continue; }
  const auto = V.auto || [V.x, V.z], a = ll(...auto), h = ((V.h ?? 0) + L.rumbo) * Math.PI / 180;
  const t1 = Date.now();
  // Cada auto distinto, otra carga; las de cámara libre comparten.
  const clave = a.join() + (V.h ?? "");
  if (clave !== cargado) {
    await p.goto(`http://localhost:${process.env.PUERTO || 5245}/?lat=${a[0].toFixed(6)}&lon=${a[1].toFixed(6)}&rumbo=${((h * 180 / Math.PI) % 360 + 360) % 360}&calidad=${process.env.CALIDAD || "alta"}&hora=${hora}&policia=0`, { waitUntil: "commit", timeout: 60000 });
    await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__car, undefined, { timeout: 150000 });
    await p.waitForFunction(() => __world.tile(__car.x, __car.z)?.ortho, undefined, { timeout: 25000 }).catch(() => console.log("sin ortofoto"));
    await p.waitForTimeout(+(process.env.ESPERA || 5000));
    await p.waitForFunction(() => { const v = globalThis.__hitos; return !v || (!v.armando && ![...v.vivos.values()].some((q) => q.cargando)); }, undefined, { timeout: 25000 }).catch(() => console.log("sin armar"));
    if (!process.env.HUD) await p.keyboard.press("KeyH");
    await p.waitForTimeout(400); cargado = V.x === undefined ? false : clave;
  }
  if (V.x === undefined) await p.screenshot({ path: `${dir}/${n}.jpg`, type: "jpeg", quality: 88 });
  else {
    const o = ll(V.x, V.z), m = ll(...V.mira);
    const url = await p.evaluate(async ([o, m, y, my, fov]) => {
      if (!globalThis.__quieto) { globalThis.__quieto = true; let n = -1, q = 0; while (q < 12) { await new Promise((r) => setTimeout(r, 300)); const m = __renderer.info.programs.length + (__scene.getObjectsByProperty("isLight", true).map((l) => +l.castShadow).join("") ? 0 : 0) + "," + __scene.getObjectsByProperty("isLight", true).map((l) => +l.castShadow); q = m === n ? q + 1 : 0; n = m; } globalThis.__raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => ((globalThis.__cb = f), 0); await new Promise((r) => setTimeout(r, 300)); }
      const C = __camera, W = __world, l0 = W.ll(0, 0), k = 111319.5, X = ([la, lo]) => [(lo - l0[1]) * k * Math.cos(l0[0] * Math.PI / 180), -(la - l0[0]) * k];
      const [x, z] = X(o), [u, v] = X(m), f0 = C.fov, base = W.height(x, z);
      W.cull(x, z, 2500); C.matrixAutoUpdate = true;
      C.position.set(x, base + y, z); C.up.set(0, 1, 0); C.lookAt(u, W.height(u, v) + my, v); C.fov = fov; C.far = 6000; C.updateProjectionMatrix(); C.updateMatrixWorld(true);
      if (globalThis.__hitos) { __hitos.t = 0; __hitos.update(1, W, C); }
      __coche.visible = false; for (let q = 0; q < 6; q++) try { __draw(); break; } catch { window.requestAnimationFrame = __raf; __raf(__cb); await new Promise((r) => setTimeout(r, 2500)); window.requestAnimationFrame = (f) => ((globalThis.__cb = f), 0); await new Promise((r) => setTimeout(r, 200)); C.matrixAutoUpdate = true; C.position.set(x, base + y, z); C.up.set(0, 1, 0); C.lookAt(u, W.height(u, v) + my, v); C.fov = fov; C.far = 6000; C.updateProjectionMatrix(); C.updateMatrixWorld(true); __coche.visible = false; } __renderer.info.reset(); __draw(); const d = __renderer.domElement.toDataURL("image/jpeg", 0.9); __coche.visible = true;
      const i = { ...__renderer.info.render }; C.fov = f0; C.far = 2800; C.updateProjectionMatrix();
      return [d, i.calls, i.triangles, y + base];
    }, [o, m, V.y, V.my ?? 5, V.fov ?? 55]);
    fs.writeFileSync(`${dir}/${n}.jpg`, Buffer.from(url[0].split(",")[1], "base64"));
    console.log("  dibujos", url[1], "tri", url[2]);
  }
  console.log(n, Date.now() - t1, "ms");
}
await b.close(); console.log("total", Date.now() - T0);
process.exit();
