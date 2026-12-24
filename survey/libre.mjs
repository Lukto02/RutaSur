// El modo libre en pantalla: velocidad con y sin desenfoque, choques (con el tránsito, un estacionado y una
// pared), los climas y la foto. Deja las capturas en survey/cache/libre y dice qué abolló.
//   GPU=1 PUERTO=5197 node survey/libre.mjs [lat,lon,rumbo] [paso,paso...]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [where = "-31.4095,-64.1860,0", only] = process.argv.slice(2),
  [lat, lon, rumbo] = where.split(","),
  dir = process.env.CARPETA || "survey/cache/libre",
  do_ = (k) => !only || only.split(",").includes(k);
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await browser.newPage({ viewport: { width: 1100, height: 640 } });
const seen = new Set();
p.on("pageerror", (e) => !seen.has(e.message) && (seen.add(e.message), console.log("ERROR", e.stack.split("\n").slice(0, 4).join(" | "))));
p.on("console", (m) => /CONTEXT_LOST|Shader Error|WebGL.*INVALID/.test(m.text()) && !seen.has(m.text()) && (seen.add(m.text()), console.log(m.text().slice(0, 700))));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=alta&clima=despejado&blur=0.6${process.env.HORA ? "&hora=" + process.env.HORA : ""}`);
await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 90000 });
await p.waitForTimeout(9000);
// La cámara de seguimiento (arranca en el capó).
for (let i = 0; i < (process.env.CAPO ? 0 : 3); i++) await p.keyboard.press("KeyC");
console.log("avisos al cargar:", seen.size);
seen.clear();
const shot = (n) => p.screenshot({ path: `${dir}/${n}.jpg`, type: "jpeg", quality: 90 });
// Pone el auto propio en (x, z) con rumbo h y velocidad v.
await p.evaluate(() => {
  globalThis.poner = (x, z, h, v) => {
    const c = globalThis.__car;
    Object.assign(c, { x, z, h, vx: Math.sin(h) * v, vz: -Math.cos(h) * v, yaw: 0, steer: 0, rb: null, wslip: null, gear: 3 });
  };
  globalThis.__hitLog = [];
});
const golpes = () => p.evaluate(() => {
  const l = globalThis.__hitLog.splice(0).filter((g) => g.v > 1).sort((a, b) => b.v - a.v)[0],
    d = globalThis.__car.damage;
  return JSON.stringify({ fuerte: l, daño: d && { motor: d.engine, faros: d.lamps, dents: d.dents }, particulas: globalThis.__effects.list.length });
});
const start = await p.evaluate(() => ({ x: __car.x, z: __car.z, h: __car.h }));
const back = () => p.keyboard.press("KeyR");
if (do_("velocidad")) {
  await p.evaluate((s) => poner(s.x, s.z, s.h, 30), start);
  await p.keyboard.down("KeyW");
  await p.waitForTimeout(700);
  await shot("velocidad");
  await p.keyboard.up("KeyW");
}
if (do_("transito")) {
  // Detrás del auto más cercano que venga andando, a 16 m/s más que él.
  const ok = await p.evaluate(() => {
    const c = __traffic.cars.filter((c) => !["moto", "semi", "bus"].includes(c.kind) && !c.tr).sort((a, b) => Math.hypot(a.x - __car.x, a.z - __car.z) - Math.hypot(b.x - __car.x, b.z - __car.z))[0];
    if (!c) return null;
    globalThis.blanco = c;
    poner(c.x - Math.sin(c.h) * 9, c.z + Math.cos(c.h) * 9, c.h, c.v + 16);
    return c.kind;
  });
  await p.waitForFunction(() => __hitLog.some((g) => g.v > 3), undefined, { timeout: 4000 }).catch(() => {});
  await shot("transito-golpe");
  await p.waitForTimeout(2500);
  await shot("transito-despues");
  console.log("tránsito", ok, await p.evaluate(() => JSON.stringify({ estado: blanco.state, hurt: blanco.hurt, dent: [...(blanco.slot?.g?.mesh.geometry.attributes.dent?.array.slice(4 * blanco.slot.i, 4 * blanco.slot.i + 4) || [])].map((x) => +x.toFixed(2)) })), await golpes());
}
if (do_("estacionado")) {
  await back();
  await p.waitForTimeout(400);
  const ok = await p.evaluate(() => {
    const o = __world.obstacles(__car.x, __car.z, 90).filter((o) => o[5]?.slot && o[5].kind !== "moto").sort((a, b) => Math.hypot(a[0] - __car.x, a[1] - __car.z) - Math.hypot(b[0] - __car.x, b[1] - __car.z))[0];
    if (!o) return null;
    const x = (o[0] + o[2]) / 2, z = (o[1] + o[3]) / 2, h = Math.atan2(o[2] - o[0], -(o[3] - o[1])) + 0.45;
    poner(x - Math.sin(h) * 6.5, z + Math.cos(h) * 6.5, h, 15);
    return o[5].kind;
  });
  await p.waitForFunction(() => __hitLog.some((g) => g.v > 3), undefined, { timeout: 4000 }).catch(() => {});
  await p.waitForTimeout(60);
  await shot("estacionado-golpe");
  await p.waitForTimeout(2000);
  await shot("estacionado-despues");
  console.log("estacionado", ok, await golpes());
}
if (do_("trompa")) {
  // De frente contra una pared a 60 km/h y la trompa vista de adelante, en modo foto.
  await back();
  await p.waitForTimeout(300);
  await p.evaluate(() => {
    const c = __car, o = __world.obstacles(c.x, c.z, 60).filter((o) => !o[5] && o[4] < 0.2 && Math.hypot(o[2] - o[0], o[3] - o[1]) > 5).sort((a, b) => Math.hypot((a[0] + a[2]) / 2 - c.x, (a[1] + a[3]) / 2 - c.z) - Math.hypot((b[0] + b[2]) / 2 - c.x, (b[1] + b[3]) / 2 - c.z))[0];
    const x = (o[0] + o[2]) / 2, z = (o[1] + o[3]) / 2, l = Math.hypot(o[2] - o[0], o[3] - o[1]);
    // Perpendicular a la pared, desde el lado de la calle.
    let nx = (o[3] - o[1]) / l, nz = -(o[2] - o[0]) / l;
    if (nx * (x - c.x) + nz * (z - c.z) < 0) (nx = -nx), (nz = -nz);
    poner(x - nx * 3.6, z - nz * 3.6, Math.atan2(nx, -nz), 17);
  });
  await p.waitForFunction(() => __hitLog.some((g) => g.v > 3), undefined, { timeout: 4000 }).catch(() => {});
  console.log("trompa", await golpes());
  // Se lo lleva a la calle, para verlo sin la pared encima.
  await p.evaluate((s) => poner(s.x, s.z, s.h, 0), start);
  await p.waitForTimeout(3500);
  await p.keyboard.press("KeyP");
  await p.mouse.move(100, 300);
  await p.mouse.down();
  await p.mouse.move(560, 300, { steps: 6 });
  await p.mouse.wheel(0, -500);
  await p.waitForTimeout(500);
  await shot("trompa");
  await p.mouse.up();
  await p.keyboard.press("KeyP");
}
if (do_("vuelco")) {
  // Cruzado a 115 km/h.
  await back();
  await p.waitForTimeout(300);
  await p.evaluate((s) => { poner(s.x, s.z, s.h, 0); const h = s.h + 1.45; __car.h = h; __car.vx = Math.sin(s.h) * 32; __car.vz = -Math.cos(s.h) * 32; }, start);
  for (const k of [1, 2, 3]) {
    await p.waitForTimeout(k === 3 ? 2500 : 420);
    await shot("vuelco" + k);
  }
  console.log("vuelco", await golpes());
}
if (do_("policia")) {
  await back();
  await p.waitForTimeout(300);
  await p.evaluate(() => {
    __police.on = true;
    for (const [k, d] of [[0, 45], [1, 75]]) {
      const x = __car.x - Math.sin(__car.h) * d, z = __car.z + Math.cos(__car.h) * d;
      const e = [...__traffic.graph.near(x, z, 15)].sort((a, b) => Math.abs((x - a.ax) * a.uz - (z - a.az) * a.ux) - Math.abs((x - b.ax) * b.uz - (z - b.az) * b.ux))[0];
      if (e) { const t = Math.max(3, Math.min(e.len - 3, (x - e.ax) * e.ux + (z - e.az) * e.uz)), dir = e.ux * Math.sin(__car.h) - e.uz * Math.cos(__car.h) > 0 ? 1 : -1; __traffic.spawnCop({ e, dir, lane: 0, t0: 0, t1: e.len }, dir > 0 ? t : e.len - t); }
    }
    __police.offence("velocidad", 2);
    for (const c of __police.cops) __police.engage(c);
  });
  const estado = () => p.evaluate(() => JSON.stringify({ nivel: __police.level, ve: __police.seen, perdido: +__police.lost.toFixed(1), arresto: +__police.arrest.toFixed(1), yo: Math.round(Math.hypot(__car.vx, __car.vz) * 3.6), patrulleros: __police.cops.map((c) => [c.state, Math.round(Math.hypot(c.x - __car.x, c.z - __car.z)), Math.round(c.v * 3.6)]) }));
  await p.keyboard.down("KeyW");
  for (const k of [1, 2, 3, 4]) {
    await p.waitForTimeout(1500);
    // Giro la cámara para atrás en las dos del medio.
    if (k === 2) { await p.mouse.move(100, 300); await p.mouse.down(); await p.mouse.move(610, 300, { steps: 4 }); }
    if (k === 2 || k === 3) await p.waitForTimeout(250);
    console.log("policía", k, await estado());
    await shot("policia" + k);
    if (k === 3) { await p.mouse.up(); await p.keyboard.up("KeyW"); await p.keyboard.down("KeyS"); await p.waitForTimeout(1500); await p.keyboard.up("KeyS"); }
  }
  await p.waitForTimeout(3500);
  console.log("policía fin", await estado(), await p.evaluate(() => document.querySelector("#notice").textContent));
  await shot("policia5");
}
if (do_("persecucion")) {
  // Piloto automático por las calles (aprieta las teclas de verdad) con un patrullero atrás; después se esconde.
  await back();
  await p.waitForTimeout(300);
  const datos = await p.evaluate(async () => {
    const { route, smooth, clear, nearestEdge } = await import("/src/policia/police.js");
    const g = __traffic.graph, C = __car;
    __police.on = true;
    // Destino: la calle más lejana dentro de 700 m a la que se llega.
    const ends = [...g.near(C.x, C.z, 700)].filter((e) => !e.narrow).sort((a, b) => Math.hypot(b.ax - C.x, b.az - C.z) - Math.hypot(a.ax - C.x, a.az - C.z));
    let path = null;
    for (const e of ends.slice(0, 40)) if ((path = route(g, C.x, C.z, e.ax, e.az))) break;
    path = smooth(path);
    const far = path[Math.min(path.length - 1, 4)];
    poner(path[2][0], path[2][1], Math.atan2(far[0] - path[2][0], -(far[1] - path[2][1])), 12);
    const q = nearestEdge(g, path[0][0], path[0][1]);
    const cop = __traffic.spawnCop({ e: q.e, dir: 1, lane: 0, t0: 0, t1: q.e.len }, Math.max(3, q.t * q.e.len - 10));
    __police.offence("velocidad", 1);
    __police.engage(cop);
    const press = (code, on) => dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code, key: code, bubbles: true }));
    globalThis.__auto = setInterval(() => {
      let i = 0, bd = 1e9;
      path.forEach((q, k) => { const d = Math.hypot(q[0] - C.x, q[1] - C.z); if (d < bd) [bd, i] = [d, k]; });
      const v = Math.hypot(C.vx, C.vz), t = path[Math.min(path.length - 1, i + 2 + Math.round(v / 7))];
      const a = Math.atan2(t[0] - C.x, -(t[1] - C.z)) - C.h, e = Math.atan2(Math.sin(a), Math.cos(a)), end = i > path.length - 8;
      press("KeyA", e < -0.05); press("KeyD", e > 0.05);
      const goal = end ? 0 : Math.abs(e) > 0.25 ? 8 : 17;
      press("KeyW", v < goal); press("KeyS", v > goal + 3);
    }, 50);
    const wall = (() => { let n = 0, no = 0; for (const e of g.near(C.x, C.z, 160)) { const x = (e.ax + e.bx) / 2, z = (e.az + e.bz) / 2; if (Math.hypot(x - C.x, z - C.z) < 60) continue; n++; clear(__traffic.world, C.x, C.z, x, z) || no++; } return [no, n]; })();
    return { puntos: path.length, "calles tapadas por casas": wall };
  });
  console.log("persecución", JSON.stringify(datos));
  for (let k = 1; k <= 9; k++) {
    await p.waitForTimeout(3000);
    if (k === 2) { await p.mouse.move(100, 300); await p.mouse.down(); await p.mouse.move(610, 300, { steps: 4 }); await p.waitForTimeout(250); }
    console.log(k, await p.evaluate(() => JSON.stringify({ nivel: __police.level, ve: __police.seen, perdido: +__police.lost.toFixed(1), yo: Math.round(Math.hypot(__car.vx, __car.vz) * 3.6), patr: __police.cops.map((c) => [c.state, !!c.hunt, Math.round(Math.hypot(c.x - __car.x, c.z - __car.z)), Math.round(c.v * 3.6)]), aviso: document.querySelector("#notice").textContent })));
    if ([1, 2, 4, 6].includes(k)) await shot("pers" + k);
    if (k === 2) await p.mouse.up();
  }
  // Escondido a cinco cuadras.
  await p.evaluate(() => {
    clearInterval(__auto);
    for (const code of ["KeyA", "KeyD", "KeyW", "KeyS"]) dispatchEvent(new KeyboardEvent("keyup", { code, key: code, bubbles: true }));
    const e = [...__traffic.graph.near(__car.x, __car.z, 420)].filter((e) => e.len > 20 && !e.narrow && Math.hypot(e.ax - __car.x, e.az - __car.z) > 330)[0];
    if (e) poner((e.ax + e.bx) / 2, (e.az + e.bz) / 2, Math.atan2(e.ux, -e.uz), 0);
    __police.offence("velocidad", 1);
  });
  for (let k = 1; k <= 4; k++) {
    await p.waitForTimeout(k === 1 ? 4000 : 9000);
    console.log("escondido", await p.evaluate(() => JSON.stringify([__police.level, __police.seen, +__police.lost.toFixed(1), document.querySelector("#notice").textContent])));
    if (k === 1) await shot("escondido");
  }
}
if (do_("foto")) {
  await p.keyboard.press("KeyP");
  await p.mouse.move(550, 300);
  await p.mouse.down();
  await p.mouse.move(120, 300, { steps: 6 });
  await p.mouse.wheel(0, -350);
  await p.waitForTimeout(400);
  await shot("foto");
  await p.mouse.up();
  await p.keyboard.press("KeyP");
}
await back();
for (const id of ["nublado", "tormenta", "niebla"])
  if (do_(id)) {
    await p.evaluate((id) => (__weather.set(id, true), poner(...Object.values(globalThis.__inicio ??= { x: __car.x, z: __car.z, h: __car.h }), 20)), id);
    await p.keyboard.down("KeyW");
    await p.waitForTimeout(1300);
    await shot(id);
    await p.keyboard.up("KeyW");
  }
if (do_("ajustes")) {
  await p.keyboard.press("KeyO");
  await p.waitForTimeout(300);
  await shot("ajustes");
}
console.log(seen.size ? seen.size + " errores" : "sin errores");
await browser.close();
