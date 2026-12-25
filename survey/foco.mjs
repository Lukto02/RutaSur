// ¿Se ven los focos prendidos de los semáforos? Pone la cámara del juego frente a uno, a varias distancias, y busca su color en la pantalla donde
// tiene que estar.   GPU=1 [HORA=22] [CALIDAD=alta] node survey/foco.mjs carpeta lat,lon
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const [dir, lugar] = process.argv.slice(2), [lat, lon] = lugar.split(","), { PUERTO = 5197, RAIZ = "/", CALIDAD = "alta", HORA = 22 } = process.env;
mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1600, height: 900 } });
p.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 200)));
await p.goto(`http://localhost:${PUERTO}${RAIZ}?lat=${lat}&lon=${lon}&calidad=${CALIDAD}&hora=${HORA}&policia=0&trafico=0`, { waitUntil: "commit", timeout: 90000 });
await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car && document.querySelector("#coords")?.textContent && !__world.pending.size, undefined, { timeout: 280000, polling: 300 });
await p.waitForTimeout(5000);
// EN=x,z,nx,nz: el semáforo de ese lugar y ese frente (los imprime la otra corrida), para mirar el mismo en dos versiones que pusieron distinta cantidad.
const r = await p.evaluate(async (EN) => {
  const W = __world, c = __car, cuadro = () => new Promise((ok) => requestAnimationFrame(ok)), R = __renderer, gl = R.getContext(), out = [], fotos = [];
  const focos = () => { const L = []; for (const t of W.tiles.values()) t.group.traverse((o) => { if (o.isInstancedMesh && o.material.toneMapped === false && o.material.map && o.geometry.type === "PlaneGeometry") { const a = o.instanceMatrix.array; for (let k = 0; k < o.count; k++) if (Math.abs(a[k * 16 + 5]) > 0.01) L.push({ p: [a[k * 16 + 12], a[k * 16 + 13], a[k * 16 + 14]], n: [a[k * 16 + 8], a[k * 16 + 10]], color: o.material.color.getHexString(), visible: o.visible, capas: o.layers.mask, lado: a[k * 16 + 5] }); } }); return L; };
  const L = focos().sort((a, z) => Math.hypot(a.p[0] - c.x, a.p[2] - c.z) - Math.hypot(z.p[0] - c.x, z.p[2] - c.z));
  out.push(`focos prendidos ${L.length}, visibles ${L.filter((f) => f.visible && f.capas).length}, lado ${L[0]?.lado.toFixed(2)}`);
  if (EN) {
    const [x, z, nx, nz] = EN, va = (f) => (f.n[0] * nx + f.n[1] * nz) / Math.hypot(...f.n) > 0.9 && Math.hypot(f.p[0] - x, f.p[2] - z) < 25;
    L.splice(0, L.length, ...L.filter(va).sort((a, b) => Math.hypot(a.p[0] - x, a.p[2] - z) - Math.hypot(b.p[0] - x, b.p[2] - z)));
    if (!L.length) out.push("en esa esquina no hay ninguno que mire para ese lado");
  }
  let hechos = 0;
  // El mismo semáforo en las dos versiones: el orden es por distancia al lugar pedido y no depende del código.
  for (const f of L) {
    if (hechos >= 3) break;
    const m = Math.hypot(...f.n), nx = f.n[0] / m, nz = f.n[1] / m, q = W.nearest(f.p[0] + nx * 40, f.p[2] + nz * 40, 8);
    if (!q || q.d > 6) continue;
    hechos++;
    out.push(`foco ${hechos}: EN=${[f.p[0], f.p[2], nx, nz].map((v) => v.toFixed(2)).join(",")}, a ${f.p[1].toFixed(1)} m de alto`);
    for (const d of [25, 45, 80, 110]) {
      const pon = () => Object.assign(c, { x: f.p[0] + nx * d, z: f.p[2] + nz * d, h: Math.atan2(-nx, nz), vx: 0, vz: 0, yaw: 0, steer: 0 });
      for (let k = 0; k < 90; k++) pon(), await cuadro();
      __draw(); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const cam = __camera, v = cam.position.clone().set(...f.p).project(cam), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, X = Math.round((v.x * 0.5 + 0.5) * w), Y = Math.round((v.y * 0.5 + 0.5) * h), l = 9, px = new Uint8Array(l * l * 4);
      gl.readPixels(X - 4, Y - 4, l, l, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let mejor = [0, 0, 0], s = -1;
      for (let i = 0; i < px.length; i += 4) { const e = Math.max(px[i], px[i + 1], px[i + 2]) - Math.min(px[i], px[i + 1], px[i + 2]); if (e > s) (s = e), (mejor = [...px.slice(i, i + 3)]); }
      const ahora = focos().find((g) => Math.hypot(g.p[0] - f.p[0], g.p[2] - f.p[2]) < 0.3);
      out.push(`foco ${hechos} a ${d} m: ${ahora?.color || "ninguno"} en pantalla ${X},${h - Y}, color más vivo ${mejor}`);
      if (hechos === 1) { const k = document.createElement("canvas"); k.width = k.height = 240; k.getContext("2d").drawImage(R.domElement, X - 60, h - Y - 60, 120, 120, 0, 0, 240, 240); fotos.push([d, k.toDataURL("image/png")]); }
    }
  }
  return { out, fotos };
}, process.env.EN?.split(",").map(Number));
console.log(r.out.join("\n"));
for (const [d, u] of r.fotos) writeFileSync(`${dir}/foco-${process.env.NOMBRE || "ahora"}-${HORA}h-${d}m.png`, Buffer.from(u.split(",")[1], "base64"));
await b.close();
console.log("fin");
process.exit();
