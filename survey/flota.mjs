// Qué hay en un punto de la pantalla frente al taller más cercano (y las caras del mismo edificio), y fotos de la cuadra.
//    GPU=1 node survey/flota.mjs carpeta lat lon px py
import "./turno-gpu.mjs";
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
const [dir, lat, lon, px, py] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1100, height: 640 } });
p.on("pageerror", (e) => console.log("ERROR", e.message));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=alta&hora=14`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent, undefined, { timeout: 150000 });
await p.waitForTimeout(13000);
const base = await p.evaluate(() => [__car.x, __world.height(__car.x, __car.z), __car.z, __car.h]);
const foto = async (n, a, m) => {
  const d = await p.evaluate(([a, m]) => { const T = __T, c = new T.PerspectiveCamera(60, 1100 / 640, 0.1, 900); c.position.set(...a); c.lookAt(...m); c.updateMatrixWorld(); __renderer.setRenderTarget(null); __renderer.render(__scene, c); return __renderer.domElement.toDataURL("image/jpeg", 0.9); }, [a, m]);
  writeFileSync(`${dir}/${n}.jpg`, Buffer.from(d.split(",")[1], "base64"));
};
const [x, y, z] = base;
await foto("sf-n", [x, y + 5, z], [x - 25, y + 7, z - 25]);
await foto("sf-s", [x, y + 5, z], [x - 25, y + 7, z + 25]);
await foto("sf-frente", [x + 6, y + 6, z + 2], [x - 6, y + 7, z - 20]);
await foto("sf-aerea", [x + 10, y + 75, z + 60], [x - 60, y, z - 10]);
if (px) {
  await p.evaluate(() => {
    let s, best = 1e9;
    for (const t of __world.tiles.values()) for (const q of t.stations) { const d = Math.hypot(q.x - __car.x, q.z - __car.z); if (q.taller && d < best) (best = d), (s = q); }
    const c = __car, dx = -s.s, dz = s.c;
    c.x = s.x + dx * 14 - s.c * 3.75; c.z = s.z + dz * 14 - s.s * 3.75; c.h = s.arrival().h; c.vx = c.vz = 0; c.rigid = null;
  });
  await p.waitForTimeout(3500);
  await p.screenshot({ path: `${dir}/flota.jpg`, quality: 88, type: "jpeg" });
  console.log(JSON.stringify(await p.evaluate(([px, py]) => {
    const T = __T, R = new T.Raycaster(); R.setFromCamera(new T.Vector2((px / 1100) * 2 - 1, 1 - (py / 640) * 2), __camera);
    const hits = [];
    __scene.traverseVisible((o) => { if (o.isMesh && /Centro/.test(o.name)) for (const i of R.intersectObject(o, false)) hits.push({ d: +i.distance.toFixed(1), n: o.name, p: i.point.toArray().map((v) => +v.toFixed(1)), idx: i.face.a, skin: [...o.geometry.attributes.skin.array.slice(i.face.a * 4, i.face.a * 4 + 4)], pos: [0, 1, 2, 3].map((k) => [...o.geometry.attributes.position.array.slice((i.face.a + k) * 3, (i.face.a + k) * 3 + 3)].map((v) => +v.toFixed(1))) }); });
    return { raiz: __world.district.root.position.toArray(), hits: hits.sort((a, b) => a.d - b.d).slice(0, 4) };
  }, [+px, +py])));
}
await b.close();
