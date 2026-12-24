// Los lotes sin edificio (linea.js, lotes.js) vistos de frente, y una esquina: uno de cada tipo, el más cercano al punto.
//   GPU=1 PUERTO=5197 node survey/cuadras-lotes.mjs carpeta nombre,lat,lon ...
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [dir, ...puntos] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const punto of puntos) {
  const [nombre, lat, lon] = punto.split(","),
    p = await b.newPage({ viewport: { width: 1100, height: 640 } });
  p.on("pageerror", (e) => console.log("ERROR", e.message));
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=alta&hora=14&policia=0`, { waitUntil: "commit", timeout: 60000 });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && __world.tile(__car.x, __car.z)?.cover, undefined, { timeout: 120000 });
  await p.waitForTimeout(9000);
  const lista = await p.evaluate(() => {
    const c = __car,
      lotes = [];
    for (const t of __world.tiles.values()) for (const q of t.neighborhood?.cells.values() || []) lotes.push(...(q.lotes || []));
    const cerca = (f) => lotes.filter((l) => l.tipo === f && Math.hypot(l.x - c.x, l.z - c.z) < 190).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0];
    const n = {};
    for (const l of lotes) if (Math.hypot(l.x - c.x, l.z - c.z) < 190) n[l.tipo] = (n[l.tipo] || 0) + 1;
    const mira = ["playon", "obra", "tapia", "reja"].map(cerca).filter(Boolean).map((l) => ({ que: l.tipo, x: (l.p[0][0] + l.p[1][0]) / 2, z: (l.p[0][1] + l.p[1][1]) / 2, nx: l.n[0], nz: l.n[1] }));
    // La esquina (tres tramos o más) más cercana, vista desde el medio del cruce hacia una de sus ochavas.
    const nudos = {};
    for (const t of __world.tiles.values()) for (const r of t.roads || []) for (const [x, z, a, b] of [[r[0], r[1], r[2], r[3]], [r[2], r[3], r[0], r[1]]]) if (r[4] < 14) (nudos[Math.round(x) + "," + Math.round(z)] ??= { x, z, v: [] }).v.push([(a - x) / Math.hypot(a - x, b - z), (b - z) / Math.hypot(a - x, b - z)]);
    const k = Object.values(nudos).filter((q) => q.v.length > 3).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0];
    if (k) {
      const o = k.v.find((q) => Math.abs(q[0] * k.v[0][0] + q[1] * k.v[0][1]) < 0.5) || [0, 1],
        d = [k.v[0][0] + o[0], k.v[0][1] + o[1]],
        l = Math.hypot(...d);
      mira.push({ que: "esquina", x: k.x + (d[0] / l) * 8, z: k.z + (d[1] / l) * 8, nx: -d[0] / l, nz: -d[1] / l });
    }
    return { n, mira };
  });
  console.log(nombre, JSON.stringify(lista.n));
  for (const m of lista.mira) {
    const url = await p.evaluate(({ x, z, nx, nz }) => {
      const k = __camera,
        y = __world.height(x, z);
      k.position.set(x + nx * 11 - nz * 5, y + 2.6, z + nz * 11 + nx * 5);
      k.up.set(0, 1, 0);
      k.lookAt(x, y + 1.9, z);
      k.updateMatrixWorld();
      __draw();
      return __renderer.domElement.toDataURL("image/jpeg", 0.88);
    }, m);
    fs.writeFileSync(`${dir}/${nombre}-${m.que}.jpg`, Buffer.from(url.split(",")[1], "base64"));
  }
  // Y desde el aire, a 45 grados y a 90 m, con el auto en el medio.
  const aire = await p.evaluate(() => {
    const k = __camera,
      c = __car,
      y = __world.height(c.x, c.z);
    k.position.set(c.x, y + 80, c.z + 65);
    k.lookAt(c.x, y, c.z);
    k.updateMatrixWorld();
    __draw();
    return [__renderer.domElement.toDataURL("image/jpeg", 0.88), __world.ll(c.x, c.z), c.h];
  });
  console.log(JSON.stringify(aire.slice(1)));
  fs.writeFileSync(`${dir}/${nombre}-aire.jpg`, Buffer.from(aire[0].split(",")[1], "base64"));
  await p.close();
}
await b.close();
