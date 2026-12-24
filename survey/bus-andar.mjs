// El Metrobús andando, SEG segundos: con el auto propio quieto a un costado se cuenta cuántas veces paran los colectivos en las estaciones y
// el que más tiempo estuvo trabado. POLI=1: el auto recorre el carril exclusivo a 45 km/h, perseguido (sin colectivos, que lo atravesaría):
// cuántos móviles llegan, a qué distancia y cuánto estuvieron quietos lejos.
//   GPU=1 PUERTO=5197 [POLI=1] node survey/bus-andar.mjs nombre,lat,lon ...
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of process.argv.slice(2)) {
  const [n, lat, lon] = l.split(","), p = await b.newPage({ viewport: { width: 640, height: 360 } });
  p.on("pageerror", (e) => console.error(n, e.stack));
  await p.goto(`http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&rumbo=0&calidad=baja&hora=14.5&gente=1&policia=${process.env.POLI ? 1 : 0}`, { timeout: 120000 });
  await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 170000 });
  await p.waitForTimeout(6000);
  console.log(n, JSON.stringify(await p.evaluate(async ([seg, poli]) => {
    const cuadro = () => new Promise(requestAnimationFrame), car = () => __car, T = __traffic, bus = [...__world.tiles.values()].filter((t) => t.bus).flatMap((t) => t.bus.cadenas.map((c) => ({ b: t.bus, c })));
    let mejor = null;
    for (const { b, c } of bus) { const q = b.en(c, 0), f = b.en(c, c.L), d = Math.min(Math.hypot(q.x - car().x, q.z - car().z), Math.hypot(f.x - car().x, f.z - car().z)); if (c.L > 250 && !q.r.bridge && (!mejor || d < mejor.d)) mejor = { d, b, c }; }
    if (!mejor) return "sin corredor";
    if (poli) (T.metrobus.tick = () => {}), T.cars.forEach((c) => c.exclusivo && (c.gone = true)), T.police.offence("prueba", 2);
    const medio = mejor.b.en(mejor.c, mejor.c.L / 2);
    let s = 5, t0 = T.clock, ult = t0, paradas = 0, trabado = 0, cerca = Infinity, moviles = 0, quietos = 0, bajaron = 0;
    const antes = new Map(), quieto = new Map();
    while (T.clock - t0 < seg) {
      await cuadro();
      const dt = T.clock - ult; ult = T.clock;
      s += 12.5 * dt; if (s > mejor.c.L - 5) (s = 5), bajaron++;
      const q = mejor.b.en(mejor.c, s), p = car();
      if (poli) Object.assign(p, { x: q.x, z: q.z, h: Math.atan2(q.dx, -q.dz), vx: q.dx * 12.5, vz: q.dz * 12.5 });
      else Object.assign(p, { x: medio.x - medio.dz * 28, z: medio.z + medio.dx * 28, vx: 0, vz: 0 });
      const caza = T.cars.filter((c) => c.state === "chase"); moviles = Math.max(moviles, caza.length);
      for (const c of caza) { cerca = Math.min(cerca, Math.hypot(c.x - p.x, c.z - p.z)); if (Math.hypot(c.vx, c.vz) < 1 && Math.hypot(c.x - p.x, c.z - p.z) > 25) quietos += dt; }
      for (const c of T.cars) if (c.exclusivo) { const n = c.served?.size || 0; if (n > (antes.get(c) || 0)) paradas++; antes.set(c, n); const k = c.v < 0.3 && c.why !== "semáforo" && !c.dwell ? (quieto.get(c) || 0) + dt : 0; quieto.set(c, k); if (k > trabado) (trabado = k), (globalThis.__why = c.why); }
      if (poli && T.police.level < 2) T.police.offence("prueba", 2);
    }
    return { corredor: Math.round(mejor.c.L), vueltas: bajaron, colectivos: antes.size, paradas, trabado: +trabado.toFixed(1), por: globalThis.__why, moviles, cerca: Math.round(cerca), movilQuieto: +quietos.toFixed(1), errores: 0 };
  }, [+(process.env.SEG || 60), !!process.env.POLI])));
  await p.close();
}
await b.close();
