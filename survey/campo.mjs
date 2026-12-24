// Capturas del campo trabajado (rural.js): espera a que los lotes estén armados e imprime qué salió en la tesela.
//   GPU=1 PUERTO=5197 node survey/campo.mjs carpeta nombre,lat,lon,rumbo[,hora[,mes[,extra]]] ...
// extra: lo que se suma a la dirección (cultivos=0, clima=lluvia...). ALTO=1 suma <nombre>-alto.jpg desde la cámara aérea; MIRA=1, <nombre>-maquina.jpg
// con el ojo a 25 m de la primera máquina de la tesela (cámara propia, sin mover el auto).
// QUE=cascos o QUE=bolsas: en vez de la máquina, el primer casco o silobolsa.
// MIDE=1 (clases: cuartil bajo, mediana y cuartil alto, en ms): costo por cuadro con lo de rural.js y los aerogeneradores a la vista y escondidos, en tandas intercaladas; dibujos, triángulos y MB.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";

const [dir, ...puntos] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", ...(process.env.MIDE ? ["--disable-gpu-vsync", "--disable-frame-rate-limit"] : [])] : ["--enable-unsafe-swiftshader"] });
const contexto = await browser.newContext({ viewport: { width: 1100, height: 640 } });
for (const punto of puntos) {
  const [n, lat, lon, rumbo = 0, hora, mes, extra] = punto.split(","),
    t0 = Date.now(),
    p = await contexto.newPage(),
    vistos = new Set();
  const dice = (s) => !vistos.has(s) && vistos.add(s) && console.log(n, s.slice(0, 600));
  p.on("pageerror", (e) => dice("ERROR " + e.stack.split("\n").slice(0, 4).join(" | ")));
  p.on("console", (m) => /^campo|CONTEXT_LOST|Shader Error|THREE\.WebGLProgram|rural/.test(m.text()) && dice(m.text()));
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${process.env.CALIDAD || "alta"}${hora ? "&hora=" + hora : ""}${mes ? "&mes=" + mes : ""}${extra ? "&" + extra : ""}`, { timeout: 60000 });
    await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 120000 });
    const listo = await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.biome?.ready, undefined, { timeout: 90000 }).then(() => true, () => false);
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 1000 * (process.env.ORTO || 15) }).catch(() => {});
    await p.waitForTimeout(6000);
    await p.keyboard.press("KeyH");
    await p.waitForTimeout(500);
    const foto = (s) => p.screenshot({ path: `${dir}/${n}${s}.jpg`, type: "jpeg", quality: 88 });
    await foto("");
    console.log(n, listo ? "ok" : "SIN CAMPO", Math.round((Date.now() - t0) / 1000) + " s", await p.evaluate(() => JSON.stringify([...__world.tiles.values()].map((t) => t.biome?.stats?.rural)) + " eólicos " + (__world.eolicos?.cercanos.length ?? "-") + " " + Math.round(__world.eolicos?.cercanos[0]?.d ?? 0)));
    if (process.env.MIDE)
      console.log(n, "costo", JSON.stringify(await p.evaluate(async () => {
        const mallas = [...__world.tiles.values()].flatMap((t) => t.rural?.mallas || []),
          todo = [...mallas, __world.eolicos?.malla].filter(Boolean),
          cuadro = () => new Promise((ok) => requestAnimationFrame(ok)),
          gl = document.querySelector("canvas").getContext("webgl2"),
          px = new Uint8Array(4);
        const tanda = async (on, cuales = todo) => {
          for (const m of cuales) m.traverse((q) => (on ? q.layers.enable(0) : q.layers.disable(0)));
          for (let k = 0; k < 4; k++) await cuadro();
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          const t = performance.now();
          for (let k = 0; k < 20; k++) await cuadro();
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          return (performance.now() - t) / 20;
        };
        // Quién dibuja: por malla, en el cuadro y en las sombras.
        const quien = {};
        for (const m of todo) m.traverse((q) => {
          if (!q.isMesh) return;
          const n = q.name || (q.userData.plantas ? "plantas" : q.userData.cultivo ? "manto" : q.isInstancedMesh ? "inst:" + (q.geometry.type + q.geometry.attributes.position.count) : "obra"),
            suma = (d) => {
              quien[n + d] = (quien[n + d] || 0) + 1 / 20;
              quien.triangulos = (quien.triangulos || 0) + ((q.geometry.index?.count || q.geometry.attributes.position.count) / 3) * (q.isInstancedMesh ? q.count : (q.geometry.instanceCount ?? 1)) / 20;
            },
            [r, h] = [q.onBeforeRender, q.onBeforeShadow];
          q.onBeforeRender = function (...a) { suma(""); r.apply(this, a); };
          q.onBeforeShadow = function (...a) { suma(" sombra"); h.apply(this, a); };
        });
        for (let k = 0; k < 20; k++) await cuadro();
        for (const k in quien) quien[k] = +quien[k].toFixed(1);
        const foto = JSON.parse(JSON.stringify(quien));
        const si = [], no = [], med = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
        for (let k = 0; k < 14; k++) k % 2 ? (no.push(await tanda(false)), si.push(await tanda(true))) : (si.push(await tanda(true)), no.push(await tanda(false)));
        // Y cada clase por separado, contra todo prendido.
        const clases = {}, de = (q) => (q.userData.plantas ? "plantas" : q.userData.cultivo ? "manto" : q.isInstancedMesh ? "montes" : "obra");
        for (const c of ["obra", "manto", "plantas", "montes"]) {
          const hojas = [];
          for (const m of todo) m.traverse((q) => q.isMesh && de(q) === c && hojas.push(q));
          if (!hojas.length) continue;
          const l = [];
          for (let k = 0; k < 14; k++) {
            const a = await tanda(k % 2 === 0, hojas), b = await tanda(k % 2 === 1, hojas);
            l.push(k % 2 ? b - a : a - b);
          }
          await tanda(true, hojas);
          l.sort((a, b) => a - b);
          clases[c] = [l[3], l[7], l[10]].map((v) => +v.toFixed(2));
        }
        const bytes = (g) => Object.values(g.attributes).reduce((s, a) => s + a.array.byteLength, 0) + (g.index?.array.byteLength || 0),
          MB = (l) => +(l.reduce((s, m) => s + (m.isMesh ? (m.userData.shared || (m.isInstancedMesh && m.geometry.userData.shared) ? 0 : bytes(m.geometry)) + (m.instanceMatrix?.array.byteLength || 0) + (m.instanceColor?.array.byteLength || 0) : 0), 0) / 1e6).toFixed(2);
        return { clases, quien: foto, msCon: +med(si).toFixed(2), msSin: +med(no).toFixed(2), dif: +med(si.map((v, k) => v - no[k])).toFixed(2),
          MBporTesela: [...__world.tiles.values()].map((t) => MB(t.rural?.mallas || [])) };
      })));
    if (process.env.ALTO) {
      await p.keyboard.press("KeyF");
      await p.mouse.move(550, 320);
      for (let k = 0; k < 3; k++) await p.mouse.wheel(0, -300);
      await p.waitForTimeout(2500);
      await foto("-alto");
      await p.keyboard.press("KeyF");
    }
    if (process.env.MIRA) {
      // El auto se muda al lado: lejos de él no se dibuja casi nada.
      const donde = await p.evaluate((q) => [...__world.tiles.values()].flatMap((t) => t.biome?.stats?.rural?.[q] || [])[0], process.env.QUE || "trabajos");
      if (donde) {
        await p.goto(p.url().replace(/lat=[^&]*/, "lat=" + donde[0]).replace(/lon=[^&]*/, "lon=" + donde[1]), { timeout: 60000 });
        await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.biome?.ready && document.querySelector("#coords").textContent, undefined, { timeout: 150000 });
        await p.waitForTimeout(6000);
        await p.keyboard.press("KeyH");
      }
      const hay = await p.evaluate((punto) => {
        const N = 16384,
          fijo = punto && { x: (((punto[1] + 180) / 360) * N - __world.x) * __world.size, z: (((1 - Math.asinh(Math.tan((punto[0] * Math.PI) / 180)) / Math.PI) / 2) * N - __world.z) * __world.size },
          lejos = punto ? 2.4 : 1;
        const q = fijo || [...__world.tiles.values()].flatMap((t) => t.rural?.labores.lista || []).map((l) => l.piezas[0]).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
        if (!q) return false;
        const R = __renderer.render.bind(__renderer);
        __renderer.render = (s, c) => {
          if (c.isPerspectiveCamera && s === __scene) {
            const y = __world.height(q.x, q.z);
            c.position.set(q.x + 19 * lejos, y + (punto?.[2] || 5 * lejos), q.z + 15 * lejos);
            c.lookAt(q.x, y + 1.5, q.z);
            c.updateMatrixWorld();
          }
          R(s, c);
        };
        return true;
      }, process.env.QUE ? [...donde.slice(0, 2), process.env.QUE === "cascos" ? 45 : 0] : null);
      await p.waitForTimeout(2500);
      if (hay) await foto("-maquina");
      else console.log(n, "sin máquinas");
    }
  } catch (e) {
    console.log(n, "FALLÓ", e.message.split("\n")[0]);
  }
  await p.close();
}
await browser.close();
