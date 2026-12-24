// Capturas y cuentas del Metrobús (bus.js) en varios lugares, en un solo Chromium.
//   GPU=1 PUERTO=5197 node survey/bus.mjs carpeta "nombre,lat,lon,rumbo[,alto,atras]" ...     (HORA=22 de noche; CALIDAD=media; ESPERA=8)
// Con `alto`, la cámara va a esa altura y `atras` metros detrás del punto, mirándolo; sin él, la del auto. ESTACION=1: en vez del punto, la
// estación más cercana, vista desde el carril (alto y atras valen desde ahí). Imprime lo que armó cada tesela.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [dir, ...lugares] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
for (const l of lugares) {
  const [n, lat, lon, rumbo = 0, alto, atras = 12] = l.split(",");
  const p = await b.newPage({ viewport: { width: 1000, height: 580 } });
  p.on("pageerror", (e) => console.error(n, e.message));
  p.on("console", (m) => (m.type() === "error" || m.type() === "warning") && !/GPU stall|404|preload/.test(m.text()) && console.error(n, m.type(), m.text().slice(0, 300)));
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${process.env.CALIDAD || "alta"}&hora=${process.env.HORA || 14.5}${process.env.EXTRA || ""}`, { timeout: 120000 });
    await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 170000 });
    await p.waitForTimeout(1000 * (process.env.ESPERA || 7));
    const r = await p.evaluate(([lat, lon, rumbo, alto, atras, est]) => {
      const w = __world, N = 16384, out = [];
      const X = (((lon + 180) / 360) * N - w.x) * w.size, Z = (((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N - w.z) * w.size;
      let mejor = null;
      for (const t of w.tiles.values()) if (t.bus) {
        out.push({ tile: t.i + "-" + t.j, est: t.bus.estaciones.length, sinLugar: t.bus.sinLugar, rellenos: t.bus.rellenos, carteles: t.bus.carteles.length, km: +(t.bus.cadenas.reduce((s, c) => s + c.L, 0) / 1000).toFixed(1), pintado: +(t.bus.pintadas.reduce((s, c) => s + c.L, 0) / 1000).toFixed(1), tris: t.bus.tris, P: t.bus.estaciones.map((e) => +e.P.toFixed(1)).join(" ") });
        for (const e of t.bus.estaciones) { const [x, z, q] = t.bus.borde(e, (e.s0 + e.s1) / 2, 0), d = Math.hypot(x - X, z - Z); if (!mejor || d < mejor.d) mejor = { d, x, z, q, e, L: e.s1 - e.s0 }; }
      }
      if (alto != null) {
        const a = (rumbo * Math.PI) / 180;
        let dx = Math.sin(a), dz = -Math.cos(a), x = X, z = Z;
        if (est && mejor) (dx = mejor.q.dx), (dz = mejor.q.dz), (x = mejor.x), (z = mejor.z);
        const de = est ? 1.2 * mejor.e.lado : 0, ex = x - dx * atras + dz * de, ez = z - dz * atras - dx * de, y = w.height(ex, ez), R = __renderer, cam = __camera, draw = R.render.bind(R);
        R.render = (s, c) => { if (c === cam) { c.position.set(ex, y + alto, ez); c.up.set(0, 1, 0); c.lookAt(x + dx * 6, w.height(x, z) + 1.2, z + dz * 6); c.updateMatrixWorld(); globalThis.__sky?.position.copy(c.position); } draw(s, c); };
      }
      return { out, cerca: mejor && { d: Math.round(mejor.d), n: mejor.e.nombre, L: Math.round(mejor.L), P: +mejor.e.P.toFixed(1) }, gente: __gente.list.filter((g) => g.ring).length + "/" + __gente.list.length, autos: __traffic.cars.length, bus: __traffic.cars.filter((c) => c.kind === "bus").map((c) => c.exclusivo ? "E" + c.v.toFixed(0) : "c").join(" "), ms: __traffic.ms?.toFixed(2) };
    }, [+lat, +lon, +rumbo, alto ? +alto : null, +atras, !!process.env.ESTACION]);
    console.log(n, JSON.stringify(r));
    await p.keyboard.press("KeyH");
    await p.waitForTimeout(1800);
    await p.screenshot({ path: `${dir}/${n}.jpg`, type: "jpeg", quality: 85 });
  } catch (e) {
    console.error(n, String(e).slice(0, 300));
  }
  await p.close();
}
await b.close();
