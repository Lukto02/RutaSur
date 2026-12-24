// Programas de shader que nacen y mueren manejando: cuáles son nuevos de verdad y cuáles se rehacen porque se soltó el último
// material que los usaba. GPU=1 PUERTO=5197 node survey/programas.mjs [lat,lon,rumbo] [segundos] [m/s]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [lat, lon, r] = (process.argv[2] || "-31.4201,-64.1888,0").split(","), secs = +process.argv[3] || 25, vel = +process.argv[4] || 33;
// Copiada de rendimiento.mjs.
function drive({ speed }) {
  const w = () => globalThis.__world;
  let last = performance.now(),
    stuck = 0,
    q = null,
    asked = 0;
  const step = (t) => {
    if (globalThis.__stopDrive) return;
    requestAnimationFrame(step);
    const p = globalThis.__car;
    if (!p) return;
    const dt = Math.min(0.25, (t - last) / 1000);
    last = t;
    const ax = p.x + Math.sin(p.h) * 15,
      az = p.z - Math.cos(p.h) * 15;
    // La calle de adelante cada 0,1 s: nearest con 40 m recorre todos los tramos de las teselas
    // (en cada cuadro eran 0,6 s de los 40 del recorrido, medidos como si fueran del juego).
    if (!q || t - asked > 100) {
      q = w().nearest(ax, az, 40);
      asked = t;
    }
    let h = p.h;
    if (q.seg) {
      const want = Math.atan2(q.x - p.x, -(q.z - p.z));
      let d = want - p.h;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      h = p.h + d * Math.min(1, dt * 3);
    } else if ((stuck += dt) > 2) {
      h = p.h + Math.PI / 2;
      stuck = 0;
    }
    const nx = p.x + Math.sin(h) * speed * dt,
      nz = p.z - Math.cos(h) * speed * dt;
    if (!w().tile(nx, nz)) {
      p.h = h + Math.PI;
      return;
    }
    Object.assign(p, { x: nx, z: nz, h, vx: 0, vz: 0, yaw: 0, steer: 0 });
  };
  requestAnimationFrame(step);
}
const b = await chromium.launch({ headless: !process.env.LIBRE, args: [...(process.env.LIBRE ? ["--disable-gpu-vsync", "--disable-frame-rate-limit"] : []), "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }),
  p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${r}&calidad=alta`);
await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__renderer, undefined, { timeout: 90000 });
await p.waitForTimeout(1000 * (process.env.ESPERA ?? 15));
await p.evaluate(drive, { seconds: secs, speed: vel });
const out = await p.evaluate(async ([secs, vel]) => {
  const R = globalThis.__renderer, car = globalThis.__car || globalThis.__player || null;
  const seen = new Map(R.info.programs.map((x) => [x.cacheKey, "inicio"])), log = [];
  let prev = new Map(R.info.programs.map((x) => [x.cacheKey, x]));
  const t0 = performance.now();
  // Dibujos lentos: qué programa y si era la primera vez que se dibujaba con él.
  const used = new WeakSet(), rb = R.renderBufferDirect;
  R.renderBufferDirect = function (cam, sc, geo, mat, obj, grp) {
    const a = performance.now();
    rb.call(this, cam, sc, geo, mat, obj, grp);
    const ms = performance.now() - a, pr = R.properties.get(mat).currentProgram;
    if (ms > 40) log.push(`${((a - t0) / 1000).toFixed(1)} DIBUJO ${Math.round(ms)} ms ${mat.type} prog ${pr?.id} ${used.has(pr) ? "ya usado" : "PRIMERA VEZ"} ${obj.name || obj.type} < ${obj.parent?.name || obj.parent?.type} ${obj.isInstancedMesh ? "inst " : ""}attrs ${Object.keys(geo.attributes)} obc ${String(mat.onBeforeCompile).replace(/\s+/g, " ").slice(0, 70)}`);
    if (pr) used.add(pr);
  };
  let last = t0, pos = null;
  return await new Promise((ok) => {
    const f = (t) => {
      const now = performance.now();
      if (now - last > 100) log.push(`${((now - t0) / 1000).toFixed(1)} CUADRO ${Math.round(now - last)} ms`);
      last = now;
      const cur = new Map(R.info.programs.map((x) => [x.cacheKey, x]));
      for (const [k, x] of cur) if (!prev.has(k)) { log.push(`${((now - t0) / 1000).toFixed(1)} ${seen.has(k) ? "REHECHO" : "nuevo"} ${x.name || ""} ${x.type || ""} usos ${x.usedTimes} ${k.length} ${k.replace(/\s+/g, " ").slice(-160)}`); seen.set(k, 1); }
      for (const [k, x] of prev) if (!cur.has(k)) log.push(`${((now - t0) / 1000).toFixed(1)} soltado ${x.name || ""} ${x.type || ""}`);
      prev = cur;
      if (now - t0 > secs * 1000) ok({ log, n: cur.size, car: !!car, x: car?.x, z: car?.z });
      else requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
}, [secs, vel]);
console.log(out.log.map((l) => l.slice(0, 260)).join("\n"));
console.log("programas", out.n, "auto", out.car, out.x, out.z);
await b.close();
