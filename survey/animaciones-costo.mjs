// Lo que cuestan las animaciones por cuadro en Alta, prendido y apagado intercalado (mediana de las diferencias, con readPixels para esperar a la placa):
//   GPU=1 PUERTO=5194 [LUGAR=lat,lon,rumbo] node survey/animaciones-costo.mjs
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [lat, lon, rumbo = 90] = (process.env.LUGAR || "-34.79873,-58.39416,90").split(",");
const b = await chromium.launch({ headless: false, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on("pageerror", (e) => console.log("error:", e.message));
await p.goto(`http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${process.env.CALIDAD || "alta"}&hora=15&gente=1&policia=0&vuelo=0&animales=1&tren=1&bicis=1&perros=1#${process.env.PARES || 45}`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(0, 0), undefined, { timeout: 120000 });
await p.waitForTimeout(15000);
console.log(JSON.stringify(await p.evaluate(async () => {
  const { vientoUniforms } = await import("/src/cielo/viento.js"), gl = __renderer.getContext(), px = new Uint8Array(4), cuadro = () => new Promise(requestAnimationFrame);
  let scene = null;
  const malla = (n) => { let r = null; scene.traverse((o) => o.name === n && (r = o)); return r; };
  const orig = __renderer.render.bind(__renderer);
  __renderer.render = (s, c) => ((scene = s.getObjectByName?.("pajaros") ? s : scene), orig(s, c));
  __draw(); __renderer.render = orig;
  // Una bandada y un tren adelante, para el peor caso: el auto, frente a la barrera más cercana.
  for (let i = 0; i < 600 && !__tren.pasos.some((q) => q.barrera); i++) await cuadro();
  const q = __tren.pasos.filter((q) => q.barrera).sort((a, b) => Math.hypot(a.x - __car.x, a.z - __car.z) - Math.hypot(b.x - __car.x, b.z - __car.z))[0];
  if (q) {
    const b = q.brazos[0], dx = -b.lz, dz = b.lx;
    Object.assign(__car, { x: b.estorbo.x - dx * 14, z: b.estorbo.z - dz * 14, h: Math.atan2(dx, -dz), vx: 0, vz: 0, yaw: 0, rb: null });
    for (let i = 0; i < 200; i++) await cuadro();
  }
  for (let i = 0; i < 1500 && !(__pajaros.lista.length && (__tren.tren || !__tren.pasos.some((q) => q.barrera))); i++) (__pajaros.miraEn = 0), (__tren.proximo = Math.min(0, __tren.proximo)), await cuadro();
  // Con el tren cruzando.
  for (let i = 0; i < 2500 && __tren.tren && !(__tren.tren.s > (q?.enVia ?? 0) + 15); i++) await cuadro();
  const mide = () => { const t = performance.now(); __draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
  const probar = async (pone, n = +location.hash.slice(1) || 45) => {
    const d = [], a = [];
    for (let i = 0; i < n; i++) {
      const orden = i % 2 ? [1, 0] : [0, 1], t = [];
      for (const on of orden) pone(!!on), mide(), (t[on] = mide());
      d.push(t[1] - t[0]); a.push(t[0]);
      if (i % 5 === 0) await cuadro();
    }
    pone(true);
    const m = (l) => +[...l].sort((x, y) => x - y)[l.length >> 1].toFixed(3);
    return { apagado: m(a), diferencia: m(d) };
  };
  const A = vientoUniforms.aire.value, y = A.y || 1, paj = malla("pajaros"), pn = malla("pasos a nivel"), r = {};
  r.viento = await probar((on) => (A.y = on ? y : 0));
  r.pajaros = { n: __pajaros.lista.length, ...(await probar((on) => (paj.visible = on))) };
  r.paso = { tren: __tren.tren?.tipo || null, pasos: __tren.pasos.length, ...(await probar((on) => (pn.visible = on))) };
  // Bicis, perros y banderas: que haya de los que tiene que haber y a la vista.
  for (let i = 0; i < 1500 && !(__bicis.lista.length >= 4 && __perros.lista.length >= 3); i++) (__bicis.miraEn = Math.min(__bicis.miraEn, __bicis.reloj)), (__perros.miraEn = Math.min(__perros.miraEn, __perros.reloj)), await cuadro();
  const todas = (n) => { const l = []; scene.traverse((o) => o.name === n && l.push(o)); return l; },
    bic = malla("ciclistas"), per = malla("perros"), ban = todas("banderas");
  for (const m of [bic, per]) if (m) m.frustumCulled = false;
  if (bic) r.bicis = { n: bic.count, ...(await probar((on) => (bic.visible = on))) };
  if (per) r.perros = { n: per.count, ...(await probar((on) => (per.visible = on))) };
  if (ban.length) r.banderas = { mallas: ban.length, n: ban.reduce((s, m) => s + m.count, 0), ...(await probar((on) => ban.forEach((m) => (m.visible = on)))) };
  const juntas = [paj, pn, bic, per, ...ban].filter(Boolean);
  // Todo junto contra un control que no cambia nada, intercalados: lo que dé el control es el error de la medición.
  const pone = (on) => (juntas.forEach((m) => (m.visible = on)), (A.y = on ? y : 0)), T = [], N = [], medio = (l) => { const s = [...l].sort((a, b) => a - b), k = s.length >> 2, q = s.slice(k, -k), m = q.reduce((a, b) => a + b, 0) / q.length; return +m.toFixed(2); };
  const t0 = performance.now();
  for (let i = 0; performance.now() - t0 < 60000; i++) {
    for (const [l, f] of [[T, pone], [N, () => pone(true)]]) { const o = i % 2 ? [1, 0] : [0, 1], t = []; for (const on of o) f(!!on), mide(), (t[on] = mide()); l.push(t[1] - t[0]); }
    if (i % 4 === 0) await cuadro();
  }
  pone(true);
  const partes = (l) => [0, 1, 2, 3].map((k) => medio(l.filter((_, i) => i % 4 === k)));
  r.todo = { pares: T.length, diferencia: medio(T), cuartos: partes(T), control: medio(N), cuartosControl: partes(N) };
  // Lo que se calcula en el procesador, por cuadro.
  const cpu = (f, n = 400) => { const t = performance.now(); for (let i = 0; i < n; i++) f(); return +((performance.now() - t) / n).toFixed(4); };
  r.cpu = { pajaros: cpu(() => __pajaros.tick(1e-6, { world: __world, graph: __police.city.graph, p: __car })), tren: cpu(() => __tren.tick(1e-6, { world: __world, graph: __police.city.graph, p: __car, on: false })) };
  const ojo = { x: __camera.position.x, z: __camera.position.z, fx: 0, fz: -1 }, piso = (x, z) => __gente.piso(x, z);
  const { lanePoint } = await import("/src/transito/city.js");
  r.cpu.bicis = cpu(() => __bicis.tick(1e-6, { world: __world, city: __police.city, p: __car, piso, lanePoint, lluvia: 0, ojo }));
  r.cpu.perros = cpu(() => __perros.tick(1e-6, { world: __world, graph: __police.city.graph, p: __car, cars: __police.city.cars, piso, ojo }));
  return r;
})));
await b.close();
