import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
// Trancas: el auto propio (rígido, rigid.js) maneja solo por muchas cuadras alrededor de un punto y se
// anota cada vez que, con el acelerador apretado, pierde más de 9 km/h en 0,3 s (un golpe, un escalón
// o el "rebote" de main.js cuando sobre un puente no encuentra calle). Para cada tranca dice la causa:
//   pared   un obstáculo de world.obstacles (y si hay algo dibujado ahí: si no, pared invisible);
//   rebote  main.js deshizo el paso (fuera de la tesela, o en altura sin calle debajo);
//   piso    nada de eso: las ruedas pegaron contra un escalón del piso (alto de cada rueda en el cuadro).
// Uso: PUERTO=5197 [GPU=1] node survey/trancas.mjs [lat lon] [tramos=60] [carpeta]
// Sin lat/lon, la aparición de siempre (Buenos Aires). Con GPU=1 saca una captura de cada tranca en
// la carpeta (survey/cache/trancas/ si no se da). Sin tránsito, para que no se cruce.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const [lat, lon] = args.length >= 2 && !isNaN(+args[0]) && !isNaN(+args[1]) && Math.abs(+args[0]) > 10 ? args : [];
const rest = lat ? args.slice(2) : args;
const N = +rest[0] || 60;
const dir = rest[1] || new URL("./cache/trancas/", import.meta.url).pathname.replace(/^\/(\w:)/, "$1");
mkdirSync(dir, { recursive: true });
const port = process.env.PUERTO || 5194;
const browser = await chromium.launch({
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 640, height: 360 } });
  p.on("pageerror", (e) => console.error("ERR", e.message));
  const q = lat ? `?lat=${lat}&lon=${lon}&calidad=baja` : "?calidad=baja";
  await p.goto(`http://localhost:${port}/${q}`, { timeout: 180000 });
  await p.waitForFunction(() => globalThis.__world?.tiles?.size && globalThis.__car && document.querySelector("#coords")?.textContent, undefined, { timeout: 300000 });
  await p.waitForTimeout(12000);
  await p.evaluate(
    ({ N, shots }) => {
      const w = globalThis.__world,
        city = globalThis.__traffic,
        p0 = globalThis.__car;
      const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      Object.defineProperty(city, "max", { get: () => 0, set() {}, configurable: true });
      for (const c of city.cars) c.gone = true;
      const gl = globalThis.__renderer,
        render = gl.render.bind(gl);
      const S = (globalThis.__trancas = { drawing: false, events: [], done: false, k: 0, shots: [], tested: 0 });
      gl.render = (...a) => S.drawing && render(...a);
      // Tramos: aristas del grafo del tránsito (calles a nivel y ramas) a menos de 350 m, mezcladas con
      // una semilla fija; de cada una se arranca en el primer cuarto.
      const cx = p0.x,
        cz = p0.z;
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const edges = [...city.graph.edges.values()].filter((e) => e.len > 25 && Math.hypot((e.ax + e.bx) / 2 - cx, (e.az + e.bz) / 2 - cz) < 350);
      for (let i = edges.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [edges[i], edges[j]] = [edges[j], edges[i]];
      }
      const plan = edges.slice(0, N);
      globalThis.__hitLog = [];
      const down = {};
      const press = (code, on) => {
        if (!!down[code] === on) return;
        down[code] = on;
        window.dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code }));
      };
      let cur = null,
        hist = [],
        last = -1,
        cool = 0;
      const start = () => {
        if (S.k >= plan.length) {
          S.done = true;
          press("KeyW", false);
          press("KeyA", false);
          press("KeyD", false);
          return;
        }
        const e = plan[S.k++];
        const rev = e.oneway < 0;
        const [ax, az, bx, bz] = rev ? [e.bx, e.bz, e.ax, e.az] : [e.ax, e.az, e.bx, e.bz];
        const t = 0.2,
          x = ax + (bx - ax) * t,
          z = az + (bz - az) * t,
          h = Math.atan2(bx - ax, -(bz - az));
        const lift = (e.prof?.size ? 0 : 0) || 0;
        const p = globalThis.__car;
        const n = w.nearest(x, z, 4, e.ramp ? 99 : 0);
        Object.assign(p, { x, z, h, vx: Math.sin(h) * 11, vz: -Math.cos(h) * 11, yaw: 0, steer: 0, rb: null, lift: n.lift || lift });
        cur = { e, t0: globalThis.__time || 0, dur: Math.min(5, Math.max(2, (e.len * 0.75) / 11)), kind: e.kind, ramp: e.ramp };
        hist = [];
        cool = 0.6;
        S.tested++;
      };
      const tick = () => {
        if (S.done) return;
        requestAnimationFrame(tick);
        const p = globalThis.__car,
          t = globalThis.__time || 0;
        if (t === last) return;
        const dt = t - last;
        last = t;
        if (!cur || t - cur.t0 > cur.dur) return start();
        const v = Math.hypot(p.vx, p.vz);
        const n = w.nearest(p.x, p.z, 12, p.lift || 0);
        // Acelerador a 40 km/h y el volante siguiendo el eje de la calle.
        press("KeyW", v < 11);
        let hr = n.angle ?? p.h;
        if (Math.abs(wrap(hr - p.h)) > Math.PI / 2) hr += Math.PI;
        const off = n.seg ? (p.x - n.x) * Math.cos(hr) + (p.z - n.z) * Math.sin(hr) : 0;
        const want = hr - Math.max(-0.25, Math.min(0.25, 0.12 * off));
        const u = wrap(want - p.h) - 0.3 * (p.yaw || 0);
        press("KeyD", u > 0.012);
        press("KeyA", u < -0.012);
        const hits = globalThis.__hitLog.splice(0);
        hist.push({ t, v, x: p.x, z: p.z, lift: p.lift || 0, hits, e: p.rb?.wheels?.map((h) => +(h.e ?? 0).toFixed(3)), on: p.rb?.wheels?.map((h) => (h.on ? 1 : 0)).join(""), H: globalThis.__hits ? { ...globalThis.__hits } : null, gy: p.rb?.P?.[1] });
        while (hist.length && hist[0].t < t - 0.3) hist.shift();
        cool -= dt;
        if (cool > 0 || hist.length < 2) return;
        const drop = Math.max(...hist.map((h) => h.v)) - v;
        if (drop * 3.6 < 9) return;
        // Tranca: ¿qué pasó en estos 0,3 s?
        const golpes = hist.flatMap((h) => h.hits);
        const moved = hist.some((h, i) => i && Math.hypot(h.x - hist[i - 1].x, h.z - hist[i - 1].z) < 1e-4 && hist[i - 1].v > 3);
        const ev = {
          tramo: S.k,
          calle: cur.e.seg?.name || "",
          tipo: cur.kind + (cur.ramp ? " (rama)" : ""),
          x: +p.x.toFixed(1),
          z: +p.z.toFixed(1),
          rx: +(p.x - cx).toFixed(1),
          rz: +(p.z - cz).toFixed(1),
          de: +(Math.max(...hist.map((h) => h.v)) * 3.6).toFixed(0),
          a: +(v * 3.6).toFixed(0),
          lift: +(p.lift || 0).toFixed(2),
          nlift: +(n.lift || 0).toFixed(2),
          nd: +(n.d ?? -1).toFixed(2),
          nw: +(n.w ?? 0).toFixed(1),
          golpes: golpes.slice(0, 4),
          rueda: hist.map((h) => h.on).join(" "),
          gy: hist.map((h) => +(h.gy ?? 0).toFixed(2)).join(" "),
          suelo: +w.height(p.x, p.z).toFixed(2),
          quieto: moved,
        };
        ev.causa = golpes.some((g) => g.auto) ? "auto" : golpes.length ? "pared" : moved ? "rebote" : "piso";
        if (shots && S.events.length < 25) {
          S.drawing = true;
          globalThis.__draw();
          const name = "tranca-" + String(S.events.length).padStart(2, "0");
          S.shots.push([name, gl.domElement.toDataURL("image/jpeg", 0.8)]);
          // Y desde arriba, a 40 m, con la trompa del auto hacia arriba de la imagen.
          const cam = globalThis.__camera,
            pos = cam.position.clone(),
            quat = cam.quaternion.clone(),
            up = cam.up.clone();
          cam.up.set(Math.sin(p.h), 0, -Math.cos(p.h));
          cam.position.set(p.x, (p.rb?.P?.[1] ?? w.height(p.x, p.z)) + 40, p.z);
          cam.lookAt(p.x, 0, p.z);
          globalThis.__draw();
          S.shots.push([name + "-arriba", gl.domElement.toDataURL("image/jpeg", 0.8)]);
          cam.position.copy(pos);
          cam.quaternion.copy(quat);
          cam.up.copy(up);
          S.drawing = false;
        }
        S.events.push(ev);
        // Siguiente tramo (que no se cuente lo mismo dos veces).
        cur = null;
      };
      requestAnimationFrame(tick);
    },
    { N, shots: !!process.env.GPU },
  );
  const t0 = Date.now();
  while (!(await p.evaluate(() => globalThis.__trancas.done)) && Date.now() - t0 < 25 * 60000) await p.waitForTimeout(2000);
  const r = await p.evaluate(() => {
    const S = globalThis.__trancas;
    return { events: S.events, shots: S.shots.splice(0), tested: S.tested, done: S.done };
  });
  for (const [name, url] of r.shots) writeFileSync(`${dir}/${name}.jpg`, Buffer.from(url.split(",")[1], "base64"));
  const by = {};
  for (const e of r.events) by[e.causa] = (by[e.causa] || 0) + 1;
  for (const [i, e] of r.events.entries())
    console.log(
      `#${String(i).padStart(2, "0")} ${e.causa.padEnd(6)} ${e.de}→${e.a} km/h  rel (${e.rx}, ${e.rz})  ${e.tipo} ${e.calle}  lift ${e.lift}/${e.nlift}  calle d ${e.nd} de ${e.nw}  ruedas ${e.rueda}  y ${e.gy}  ${e.golpes.length ? JSON.stringify(e.golpes) : ""}`,
    );
  console.log(`${r.tested} tramos${r.done ? "" : " (no terminó)"}, ${r.events.length} trancas: ${JSON.stringify(by)}`);
  writeFileSync(`${dir}/trancas.json`, JSON.stringify(r.events, null, 1));
} finally {
  await browser.close();
}
