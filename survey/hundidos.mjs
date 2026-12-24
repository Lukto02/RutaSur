import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
// Autos hundidos o flotando: para cada auto del tránsito (city.js y el relevado de la 9 de Julio, traffic.js)
// compara su altura con lo que se dibuja debajo (un rayo para abajo, sin contar los autos) y con w.height.
//   PUERTO=5197 node survey/hundidos.mjs [lat lon] [segundos=20]
// Sin lat/lon, el lugar de aparición de siempre (Buenos Aires).
import { chromium } from "playwright";

const args = process.argv.slice(2);
const [lat, lon] = args.length >= 2 ? args : [];
const secs = +(args.length >= 2 ? args[2] : args[0]) || 20;
const port = process.env.PUERTO || 5194;
const browser = await chromium.launch({
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 640, height: 400 } });
  p.on("pageerror", (e) => console.error("ERR", e.message));
  const q = lat ? `?lat=${lat}&lon=${lon}` : "";
  await p.goto(`http://localhost:${port}/${q}`, { timeout: 180000 });
  await p.waitForFunction(() => globalThis.__world?.tiles?.size && document.querySelector("#coords")?.textContent, undefined, { timeout: 300000 });
  await p.waitForTimeout(secs * 1000);
  const out = await p.evaluate(() => {
    const w = globalThis.__world,
      scene = globalThis.__scene,
      ray = new globalThis.__Raycaster(),
      car = globalThis.__car;
    const V = globalThis.__camera.position.constructor;
    // Lo que no es piso: autos, motos, el auto propio, sus contactos y lo transparente.
    const skip = (o) => {
      for (let a = o; a; a = a.parent) {
        if (a.isInstancedMesh || a.userData?.parked || a.userData?.vehicle) return true;
        if (/auto|car|moto|veh|contact|sombra|shadow/i.test(a.name || "")) return true;
      }
      return o.material?.transparent && o.material.opacity < 0.5;
    };
    const floors = [];
    scene.traverse((o) => o.isMesh && o.visible && !skip(o) && floors.push(o));
    const under = (x, z) => {
      ray.set(new V(x, 400, z), new V(0, -1, 0));
      ray.far = 800;
      const h = ray.intersectObjects(floors, false)[0];
      return h ? { y: h.point.y, que: (h.object.name || h.object.material?.type || "?") + " " + (h.object.material?.color?.getHexString?.() || "") } : null;
    };
    const rows = [];
    for (const c of globalThis.__traffic.cars)
      rows.push({ de: "city", x: c.x, z: c.z, y: c.y });
    for (const t of w.tiles.values())
      for (const o of t.traffic?.vehicles || []) rows.push({ de: "9deJulio", x: o.x + t.mx, z: o.z + t.mz, y: 22.02 + (o.y || 0) });
    if (car && Number.isFinite(car.x)) rows.push({ de: "propio", x: car.x, z: car.z, y: car.y ?? NaN });
    return rows.map((r) => {
      const u = under(r.x, r.z);
      return { ...r, piso: u?.y ?? null, que: u?.que ?? "-", h: w.height(r.x, r.z), d: u ? r.y - u.y : null };
    });
  });
  out.sort((a, b) => (a.d ?? 0) - (b.d ?? 0));
  let malos = 0;
  for (const r of out) {
    const mal = r.d != null && (r.d < -0.25 || r.d > 0.6);
    if (mal) malos++;
    console.log(
      `${mal ? "MAL" : "ok "} ${r.de.padEnd(8)} x ${r.x.toFixed(1).padStart(8)} z ${r.z.toFixed(1).padStart(8)}  auto ${r.y.toFixed(2)}  dibujo ${r.piso == null ? "-" : r.piso.toFixed(2)}  terreno ${r.h.toFixed(2)}  dif ${r.d == null ? "-" : r.d.toFixed(2)}  (${r.que})`,
    );
  }
  console.log(`${malos} de ${out.length} autos hundidos (< -0,25 m) o flotando (> 0,6 m)`);
} finally {
  await browser.close();
}
