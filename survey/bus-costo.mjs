// Costo del Metrobús (bus.js, bus-transito.js): prendido y apagado intercalados en la misma página, y si algún auto común anda por el carril.
//   GPU=1 PUERTO=5197 [CALIDAD=alta] node survey/bus-costo.mjs nombre,lat,lon,rumbo ...
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
for (const l of process.argv.slice(2)) {
  const [n, lat, lon, rumbo] = l.split(","), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on("pageerror", (e) => console.error(n, e.message));
  await p.goto(`http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${process.env.CALIDAD || "alta"}&hora=${process.env.HORA || 14.5}`, { timeout: 120000 });
  await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 170000 });
  await p.waitForTimeout(9000);
  console.log(n, process.env.CALIDAD || "alta", JSON.stringify(await p.evaluate(async () => {
    const R = __renderer, bus = [], gl = R.getContext(), draw = R.render.bind(R);
    let calls = 0, tris = 0, prendido = true;
    R.render = (s, c) => { draw(s, c); calls += R.info.render.calls; tris += R.info.render.triangles; };
    const poner = (v) => { bus.length = 0; __scene.traverse((o) => o.isMesh && /^bus/.test(o.material?.name || "") && bus.push(o)); for (const o of bus) o.layers.mask = v ? 1 : 0; prendido = v; };
    const res = { on: [], off: [], c: [0, 0], t: [0, 0] }, cuadro = () => new Promise(requestAnimationFrame);
    let intrusos = 0, muestras = 0;
    const dist = (x, z, r) => { const dx = r[2] - r[0], dz = r[3] - r[1], t = Math.max(0, Math.min(1, ((x - r[0]) * dx + (z - r[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - r[0] - t * dx, z - r[1] - t * dz); };
    const roads = [...__world.tiles.values()].flatMap((t) => t.roads.filter((r) => r.bus && !r.bridge)), otras = [...__world.tiles.values()].flatMap((t) => t.roads.filter((r) => !r.bus && r[5] !== "service"));
    for (let k = 0; k < 48; k++) {
      poner(k % 4 === 0 || k % 4 === 3); // sí, no, no, sí: la deriva se cancela
      for (let i = 0; i < 4; i++) await cuadro();
      calls = tris = 0;
      const t0 = performance.now(), N = 14;
      for (let i = 0; i < N; i++) await cuadro();
      gl.finish();
      const q = prendido ? 0 : 1;
      (q ? res.off : res.on).push((performance.now() - t0) / N);
      res.c[q] = Math.round(calls / N); res.t[q] = Math.round(tris / N);
      for (const c of __traffic.cars) if (!c.exclusivo && c.state === "drive" && !(c.lift > 1)) { muestras++; if (roads.some((r) => dist(c.x, c.z, r) < r[4] / 2 - 0.9) && !otras.some((r) => dist(c.x, c.z, r) < r[4] / 2 + 0.3)) intrusos++; }
    }
    poner(true);
    const med = (l) => +[...l].sort((a, b) => a - b)[l.length >> 1].toFixed(2);
    const dif = res.on.map((v, i) => v - res.off[i]);
    return { ms: [med(res.on), med(res.off)], diferencia: med(dif), cuartos: [[...dif].sort((a, b) => a - b)[6], [...dif].sort((a, b) => a - b)[17]].map((v) => +v.toFixed(2)), llamadas: res.c, triangulos: res.t, mallas: bus.length, transito: +__traffic.ms.toFixed(2), colectivos: __traffic.cars.filter((c) => c.exclusivo).length, parados: __traffic.cars.filter((c) => c.exclusivo && c.dwell > 0).length, gente: __gente?.list?.filter((g) => g.ring).length, intrusos, muestras };
  })));
  await p.close();
}
await b.close();
