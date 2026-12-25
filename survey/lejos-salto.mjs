// ¿Se nota el cambio de forma de semáforos y columnas (Cercanas, graficos/instancing.js)? El auto avanza por la calle hacia un semáforo, de a
// `paso` metros. En cada punto dibuja dos veces el mismo instante: como va en el juego y con todo en la forma de cerca. Lo que difiere es
// sólo el cambio de forma. Imprime cuántos puntos de la pantalla cambian y guarda pares (juego | todo de cerca | diferencia x4).
//   FRENTE=1: sólo un semáforo que mire al auto, con la luz prendida de frente.
//   GPU=1 PUERTO=5197 [RAIZ=...] [CALIDAD=alta] [HORA=14] node survey/lejos-salto.mjs carpeta lat,lon [pasos=24] [paso=3]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const [dir, lugar, pasos = 24, paso = 3] = process.argv.slice(2), [lat, lon] = lugar.split(","), { PUERTO = 5197, RAIZ = "/", CALIDAD = "alta", HORA = 14 } = process.env;
mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1600, height: 900 } });
const errores = new Set();
p.on("pageerror", (e) => errores.add(e.message));
p.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errores.add(m.text().slice(0, 300)));
await p.goto(`http://localhost:${PUERTO}${RAIZ}?lat=${lat}&lon=${lon}&calidad=${CALIDAD}&hora=${HORA}&policia=0&trafico=0`, { waitUntil: "commit", timeout: 90000 });
await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car && document.querySelector("#coords")?.textContent && !__world.pending.size, undefined, { timeout: 280000, polling: 300 });
await p.waitForTimeout(6000);
const r = await p.evaluate(async ({ pasos, paso, frente }) => {
  const W = __world, c = __car, R = __renderer, cuadro = () => new Promise((ok) => requestAnimationFrame(ok)), out = [], fotos = [];
  // El semáforo más cercano que tenga un tramo recto por donde llegar.
  const lejos = pasos * paso + 25, sem = [];
  for (const t of W.tiles.values())
    for (const s of t.roads || []) {
      const L = Math.hypot(s[2] - s[0], s[3] - s[1]);
      if (["primary", "secondary", "tertiary", "trunk", "minor"].includes(s[5])) sem.push({ s, L });
    }
  const luces = [];
  for (const t of W.tiles.values()) for (const o of t.group.children) if (o.isInstancedMesh && o.material.toneMapped === false) for (let k = 0; k < o.count; k++) { const a = o.instanceMatrix.array; if (a[k * 16 + 5] > 0.01) luces.push([a[k * 16 + 12], a[k * 16 + 14], a[k * 16 + 8] / Math.hypot(a[k * 16 + 8], a[k * 16 + 10]), a[k * 16 + 10] / Math.hypot(a[k * 16 + 8], a[k * 16 + 10])]); }
  luces.sort((a, z) => Math.hypot(a[0] - c.x, a[1] - c.z) - Math.hypot(z[0] - c.x, z[1] - c.z));
  let via = null;
  for (const [x, z, nx, nz] of luces.slice(0, 200)) {
    for (let k = 0; k < 16 && !via; k++) {
      const h = (k / 16) * 2 * Math.PI, dx = Math.sin(h), dz = -Math.cos(h);
      const q = W.nearest(x - dx * 15, z - dz * 15, 14);
      if (!q?.seg) continue;
      const s = q.seg, L = Math.hypot(s[2] - s[0], s[3] - s[1]), sg = Math.sign((s[2] - s[0]) * dx + (s[3] - s[1]) * dz), ux = (sg * (s[2] - s[0])) / L, uz = (sg * (s[3] - s[1])) / L;
      if (frente && ux * nx + uz * nz > -0.94) continue; // la cara del foco prendido, hacia el auto
      const puntos = Array.from({ length: 8 }, (_, i) => W.nearest(q.x - ux * (lejos * i) / 7, q.z - uz * (lejos * i) / 7, 12));
      if (puntos.every((v) => v && v.d < 4)) via = { x: q.x, z: q.z, ux, uz, h: Math.atan2(ux, -uz) };
    }
    if (via) break;
  }
  if (!via) return { error: "ningún semáforo con tramo recto", luces: luces.length };
  const pone = (d) => Object.assign(c, { x: via.x - via.ux * d, z: via.z - via.uz * d, h: via.h, vx: 0, vz: 0, yaw: 0, steer: 0 }), C = () => W.cercanas;
  const gl = R.getContext(), lee = () => { const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, a = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); return { w, h, a }; };
  // El mismo instante, sin que nada avance: se dibuja a mano, dos veces, adentro del cuadro.
  const G = globalThis.__draw, dibuja = () => { R.shadowMap.needsUpdate = true; G(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return lee(); };
  for (let k = 0; k < pasos; k++) {
    const d = lejos - k * paso;
    for (let i = 0; i < (k ? 12 : 200); i++) pone(d), await cuadro();
    const radio = C()?.radio.bind(C());
    if (!radio) return { error: "esta versión no tiene Cercanas" };
    const x = c.x, z = c.z, reparte = (r) => { C().radio = r; for (const t of W.tiles.values()) for (const o of t.group.children) if (o.userData.lejos) { o.visible = true; C().mira(o, x, z); } C().fin(x, z); };
    dibuja();
    const juego = dibuja(), otra = dibuja();
    reparte(() => 1e5);
    const cerca = dibuja();
    reparte(radio);
    delete C().radio;
    const mide = (A, B) => { let n = 0, max = 0, sum = 0; for (let i = 0; i < A.a.length; i += 4) { const e = Math.max(Math.abs(A.a[i] - B.a[i]), Math.abs(A.a[i + 1] - B.a[i + 1]), Math.abs(A.a[i + 2] - B.a[i + 2])); if (e > 8) n++, (sum += e); if (e > max) max = e; } return { n, max, medio: n ? Math.round(sum / n) : 0 }; };
    out.push({ d, ruido: mide(juego, otra), cambia: mide(juego, cerca) });
    if (k % 6 === 0 || k === pasos - 1) {
      const lien = document.createElement("canvas"), { w, h } = juego; (lien.width = w * 3), (lien.height = h);
      const g = lien.getContext("2d"), pinta = (f, x0) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let i = 0; i < w * 4; i++) im.data[y * w * 4 + i] = (i & 3) === 3 ? 255 : f((h - 1 - y) * w * 4 + i); g.putImageData(im, x0, 0); };
      pinta((i) => juego.a[i], 0), pinta((i) => cerca.a[i], w), pinta((i) => Math.min(255, 4 * Math.abs(juego.a[i] - cerca.a[i])), 2 * w);
      fotos.push([d, lien.toDataURL("image/jpeg", 0.93)]);
    }
  }
  return { out, fotos, total: gl.drawingBufferWidth * gl.drawingBufferHeight, donde: W.ll(via.x, via.z) };
}, { pasos: +pasos, paso: +paso, frente: !!process.env.FRENTE });
if (r.error) console.log(r.error, r.luces ?? "");
else {
  console.log(`semáforo en ${r.donde.map((v) => v.toFixed(5))}, ${r.total} puntos de pantalla`);
  for (const o of r.out) console.log(`a ${String(o.d).padStart(3)} m: cambian ${String(o.cambia.n).padStart(6)} (media ${o.cambia.medio}, máx ${o.cambia.max}) · ruido de dibujar dos veces ${o.ruido.n}`);
  for (const [d, u] of r.fotos) writeFileSync(`${dir}/${CALIDAD}-${HORA}h-${process.env.FRENTE ? "frente-" : ""}${d}m.jpg`, Buffer.from(u.split(",")[1], "base64"));
}
console.log(errores.size ? "errores: " + [...errores].join("\n") : "sin errores");
await b.close();
process.exit();
