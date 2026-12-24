// Los talleres cercanos (¿se puede entrar?, ¿los tapa un edificio?) con foto, y las ruedas de la van dobladas.
//    GPU=1 PUERTO=5197 node survey/taller-y-van.mjs carpeta lat lon
import "./turno-gpu.mjs";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
const [dir, lat, lon] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1100, height: 640 } });
p.on("pageerror", (e) => console.log("ERROR", e.message));
await p.addInitScript(() => localStorage.setItem("auto", "furgon:" + 0xb01020));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=alta&hora=14`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__ownModel, undefined, { timeout: 150000 });
await p.waitForTimeout(12000);
await p.screenshot({ path: `${dir}/calle.jpg`, quality: 88, type: "jpeg" });
const r = await p.evaluate(() => {
  const W = __world, c = __car, out = [];
  for (const t of W.tiles.values())
    for (const s of t.stations || []) {
      if (!s.taller || s.pista) continue;
      const golpes = [];
      // Camino de entrada: del cordón a la boca, a lo ancho del auto. __world.obstacles: lo que choca.
      for (let q = s.ad + 2; q > 1; q -= 1) for (const u of [-4.6, -3.75, -2.9]) {
        const [x, z] = s.point(u, q);
        if (W.district.hits?.(x, z)) golpes.push([u, q]);
      }
      out.push({ d: Math.round(Math.hypot(s.x - c.x, s.z - c.z)), x: s.x, z: s.z, h: s.angle, a: s.arrival(), centro: W.district.covers(s.x, s.z), tapado: golpes.length });
    }
  return out.sort((a, b) => a.d - b.d);
});
console.log(JSON.stringify(r.slice(0, 5)));
// Foto con una cámara propia (sin post-proceso).
const foto = async (nombre, pos, mira) => {
  const d = await p.evaluate(([a, m]) => {
    const T = __T, c = new T.PerspectiveCamera(50, 1100 / 640, 0.1, 900);
    c.position.set(...a); c.lookAt(...m); c.updateMatrixWorld();
    __renderer.setRenderTarget(null); __renderer.render(__scene, c);
    return __renderer.domElement.toDataURL("image/jpeg", 0.9);
  }, [pos, mira]);
  writeFileSync(`${dir}/${nombre}.jpg`, Buffer.from(d.split(",")[1], "base64"));
};
await p.keyboard.down("KeyD");
await p.waitForTimeout(900);
{
  const c = await p.evaluate(() => [__car.x, __rigid.y ?? __world.height(__car.x, __car.z), __car.z, __car.h]);
  const [x, y, z, h] = c, f = [Math.sin(h), -Math.cos(h)], l = [Math.cos(h), Math.sin(h)];
  await foto("van", [x + f[0] * 4.4 + l[0] * 2.6, y + 1.3, z + f[1] * 4.4 + l[1] * 2.6], [x + f[0] * 0.8, y + 0.5, z + f[1] * 0.8]);
}
await p.keyboard.up("KeyD");
const s = r[0];
for (const [n, dist] of [["lejos", 24], ["cerca", 14]]) {
  if (!s) break;
  await p.evaluate(([s, d]) => {
    const c = __car, dx = -Math.sin(s.h), dz = Math.cos(s.h), ux = Math.cos(s.h), uz = Math.sin(s.h);
    c.x = s.x + dx * d - ux * 3.75; c.z = s.z + dz * d - uz * 3.75; c.h = s.a.h; c.vx = c.vz = 0; c.rigid = null;
  }, [s, dist]);
  await p.waitForTimeout(3500);
  await p.screenshot({ path: `${dir}/taller-${n}.jpg`, quality: 88, type: "jpeg" });
  console.log(n, await p.evaluate(() => { for (const t of __world.tiles.values()) for (const s of t.stations) if (s.taller) return s.puerta; }), await p.evaluate(() => document.querySelector("#prompt").hidden));
}
await p.keyboard.down("KeyW"); await p.waitForTimeout(2600); await p.keyboard.up("KeyW"); await p.keyboard.down("Space"); await p.waitForTimeout(1500);
await p.screenshot({ path: `${dir}/taller-adentro.jpg`, quality: 88, type: "jpeg" });
console.log("cartel oculto:", await p.evaluate(() => document.querySelector("#prompt").hidden));
await b.close();
