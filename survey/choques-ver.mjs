// Los choques en pantalla, con la cámara quieta al costado: secuencia de cada uno y lo que costó el cuadro del impacto.
//   GPU=1 PUERTO=5197 node survey/choques-ver.mjs [frontal,vuelco,cadena,poste] [lat,lon,rumbo]
// MEDIR=1: cuatro frontales a 80 sin capturas (una captura frena el cuadro) y el cuadro más largo de cada uno; DANO=0, con el daño apagado.
// GENTE=1: la última captura, del conductor que se bajó. AUTO=gol:16756230, CALIDAD=alta|media|baja, HORA, CARPETA.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [cuales = "frontal,vuelco", where = "-31.4095,-64.1860,0"] = process.argv.slice(2),
  [lat, lon, rumbo] = where.split(","),
  dir = process.env.CARPETA || "survey/cache/choques";
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } }),
    seen = new Set();
  p.on("pageerror", (e) => !seen.has(e.message) && (seen.add(e.message), console.log("ERROR", e.stack.split("\n").slice(0, 5).join(" | "))));
  p.on("console", (m) => /NUEVO|CONTEXT_LOST|Shader Error|INVALID/.test(m.text()) && !seen.has(m.text()) && (seen.add(m.text()), console.log(m.text().slice(0, 500))));
  await p.addInitScript((a) => localStorage.setItem("auto", a), process.env.AUTO || "gol:16756230");
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${process.env.CALIDAD || "alta"}&clima=despejado&blur=0${process.env.GENTE ? "&gente=1" : ""}${process.env.HORA ? "&hora=" + process.env.HORA : ""}`);
  await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 100000 });
  await p.waitForTimeout(12000);
  await p.evaluate(() => {
    const s = (globalThis.__salida = { x: __car.x, z: __car.z, h: __car.h });
    globalThis.poner = (x, z, h, v, rumbo = h) => Object.assign(__car, { x, z, h, vx: Math.sin(rumbo) * v, vz: -Math.cos(rumbo) * v, yaw: 0, steer: 0, rb: null, wslip: null, gear: 3, damage: null });
    globalThis.__hitLog = [];
    // Cada cuadro: cuánto tardó y cuánto fue de choques.js.
    globalThis.__cuadros = [];
    let t = performance.now();
    const mide = () => {
      const a = performance.now();
      const I = __renderer.info;
      __cuadros.push([a - t, __choques.ms || 0, __hitLog.length, I.programs.length, I.memory.geometries, globalThis.__dibujo?.toFixed(0)]);
      t = a;
      requestAnimationFrame(mide);
    };
    mide();
    // Lo que tarda three en dibujar (con compilar y subir incluido) y qué programas nuevos hizo.
    const R = __renderer, dibuja = R.render;
    let suma = 0;
    R.render = function (...x) {
      const a = performance.now(), n = R.info.programs.length;
      dibuja.apply(this, x);
      suma += performance.now() - a;
      if (R.info.programs.length > n) console.log("NUEVO", R.info.programs.slice(n).map((q) => q.name + " " + q.cacheKey.slice(-120)).join(" || "));
    };
    const vuelta = () => ((globalThis.__dibujo = suma), (suma = 0), requestAnimationFrame(vuelta));
    vuelta();
    globalThis.blancoEn = (dist, h, lado = 0) => {
      const c = __traffic.cars.filter((c) => !["moto", "semi", "bus", "truck", "acoplado"].includes(c.kind) && !c.tr && !c.cop && c.slot?.g).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0];
      globalThis.blanco = c;
      Object.assign(c, { x: s.x + Math.sin(s.h) * dist + Math.cos(s.h) * lado, z: s.z - Math.cos(s.h) * dist + Math.sin(s.h) * lado, h, vx: 0, vz: 0, v: 0, state: "stunned", timer: 60, hurt: 0 });
      return c.slot.g.mesh.name;
    };
  });
  // La cámara de la prueba: desde [adelante, derecha, alto] del auto propio, en los ejes de cuando empezó; se cuelga del último paso antes de dibujar.
  await p.evaluate(() => {
    const E = __effects, era = E.update;
    E.update = function (...a) {
      const v = globalThis.__ver;
      if (v) {
        const s = Math.sin(v.h), c = Math.cos(v.h), o = v.quien ? globalThis.blanco : __car, y = __world.height(o.x, o.z);
        __camera.up.set(0, 1, 0);
        __camera.position.set(o.x + s * v.de[0] + c * v.de[1], y + v.de[2], o.z - c * v.de[0] + s * v.de[1]);
        __camera.lookAt(o.x + s * (v.a || 0), y + 0.6, o.z - c * (v.a || 0));
        __camera.fov = 50;
        __camera.updateProjectionMatrix();
        __camera.updateMatrixWorld(true);
      }
      return era.apply(this, a);
    };
  });
  for (let i = 0; i < 3; i++) await p.keyboard.press("KeyC");
  if (process.env.DANO === "0") await p.evaluate(() => document.querySelector("#setDano").click());
  if (process.env.MEDIR) {
    for (let i = 0; i < 4; i++) {
      await p.keyboard.press("KeyR");
      await p.waitForTimeout(1500);
      await p.evaluate(() => {
        const s = __salida;
        for (const c of __traffic.cars) if (c === globalThis.blanco) c.remove = true;
        blancoEn(24, s.h + Math.PI, 0.35);
        __hitLog.length = __cuadros.length = 0;
        poner(s.x, s.z, s.h, 22.2);
      });
      await p.waitForTimeout(3000);
      console.log(await p.evaluate(() => {
        const f = __cuadros, i = f.findIndex((q) => q[2] > 0), n = f.map((q) => q[0]).sort((a, b) => a - b), t = f.slice(Math.max(0, i - 1), i + 12);
        return JSON.stringify({ chocó: i > 0, mediana: +n[n.length >> 1].toFixed(0), p95: +n[Math.floor(n.length * 0.95)].toFixed(0), impacto: Math.max(...t.map((q) => q[0])).toFixed(0), choques: Math.max(...t.map((q) => q[1])).toFixed(1), cuadros: t.map((q) => q[0].toFixed(0) + "/" + q[1].toFixed(1) + "/d" + q[5] + "/p" + q[3] + "/g" + q[4]).join(" ") });
      }));
    }
  } else for (const cual of cuales.split(",")) {
    await p.keyboard.press("KeyR");
    await p.waitForTimeout(700);
    const que = await p.evaluate((cual) => {
      const s = __salida;
      __hitLog.length = __cuadros.length = 0;
      __choques.peor = 0;
      globalThis.__ver = { h: s.h, de: cual === "vuelco" ? [7, 4, 2] : [6.5, -4.5, 2.2], a: cual === "vuelco" ? 0 : 2 };
      if (cual === "vuelco") for (const c of __traffic.cars) if (Math.hypot(c.x - s.x, c.z - s.z) < 90) Object.assign(c, { x: c.x + 400, z: c.z + 400, remove: true });
      if (cual === "vuelco") __world.obstacles = () => [];
      if (cual === "vuelco") return void poner(s.x, s.z, s.h + 1.45, 32, s.h);
      if (cual === "poste") {
        const o = __world.obstacles(s.x, s.z, 80).filter((o) => !o[5] && Math.hypot(o[2] - o[0], o[3] - o[1]) < 0.5).sort((a, b) => Math.hypot(a[0] - s.x, a[1] - s.z) - Math.hypot(b[0] - s.x, b[1] - s.z))[0];
        const h = Math.atan2(o[0] - s.x, -(o[1] - s.z));
        return poner(o[0] - Math.sin(h) * 7, o[1] + Math.cos(h) * 7, h, 22), "poste";
      }
      const n = blancoEn(16, cual === "frontal" ? s.h + Math.PI : s.h, 0.35);
      if (cual === "cadena") {
        const b = __traffic.cars.filter((c) => c !== blanco && !c.tr && c.slot?.g && c.kind !== "moto" && c.kind !== "bus")[0];
        if (b) Object.assign(b, { x: s.x + Math.sin(s.h) * 22, z: s.z - Math.cos(s.h) * 22, h: s.h, vx: 0, vz: 0, v: 0, state: "stunned", timer: 60 });
      }
      poner(s.x, s.z, s.h, cual === "cadena" ? 28 : 22.2);
      return n;
    }, cual);
    const foto = (n) => p.screenshot({ path: `${dir}/${cual}-${n}.jpg`, type: "jpeg", quality: 88 });
    if (cual === "vuelco") {
      for (const n of [1, 2, 3, 4, 5, 6]) await p.waitForTimeout(n === 6 ? 2500 : 260), await foto(n);
    } else {
      await p.waitForFunction(() => __hitLog.some((g) => g.v > 3), undefined, { timeout: 5000 }).catch(() => console.log("no chocó"));
      await foto(1);
      await p.waitForTimeout(350);
      await foto(2);
      await p.waitForTimeout(3500);
      await foto(3);
      for (const [n, de, a, quien] of [[4, [4.2, -2, 1.7], 1], [5, [-4.5, 3, 1.8], 0], [6, [4.6, 2.4, 1.6], 0, true]]) {
        if (quien && cual === "poste") continue;
        await p.evaluate(([de, a, quien]) => (globalThis.__ver = { h: (quien ? blanco : __car).h, de, a, quien }), [de, a, quien]);
        await p.waitForTimeout(n === 6 ? 2500 : 400);
        // El conductor: parado un poco adelante de él, del lado de la calle.
        if (n === 6 && process.env.GENTE)
          for (const k of [7, 8]) {
            await p.waitForTimeout(k === 8 ? 5000 : 0);
            console.log(await p.evaluate(() => {
              const q = __choques.gente[0];
              if (!q) return "nadie bajó";
              const c = q.auto, s = Math.sin(c.h), u = Math.cos(c.h), a = (q.x - c.x) * s - (q.z - c.z) * u, l = (q.x - c.x) * u + (q.z - c.z) * s;
              globalThis.blanco = c;
              globalThis.__ver = { h: c.h, de: [a + 2.5, l - 3, 1.7], a, quien: true };
              return q.paso + " " + JSON.stringify([a, l, q.y].map((x) => +x.toFixed(2)));
            }));
            await p.waitForTimeout(300);
            await foto(k);
          }
        await foto(n);
      }
    }
    console.log(cual, que || "", await p.evaluate(() => {
      const f = __cuadros,
        i = f.findIndex((q) => q[2] > 0),
        med = f.map((q) => q[0]).sort((a, b) => a - b)[f.length >> 1],
        g = __hitLog.slice().sort((a, b) => b.v - a.v)[0];
      return JSON.stringify({ golpe: g?.v, mediana: +med.toFixed(1), alrededor: i < 0 ? null : f.slice(Math.max(0, i - 2), i + 10).map((q) => q[0].toFixed(0) + "/" + q[1].toFixed(1)), peorChoques: +(__choques.peor || 0).toFixed(1), copias: __choques.copias.filter((q) => q.c).length, bases: __choques.bases.size, piezas: __choques.restos.piezas.length, colgadas: __choques.colgadas.length, chicos: __choques.restos.chicos.filter(Boolean).length, conductores: __choques.gente.map((q) => q.paso), dano: __car.damage, huecos: (__car.huecos || []).map((e) => +e.d.toFixed(2)), vidrios: __choques.propio.chapa?.vidrios, sueltas: [...(__choques.propio.chapa?.sueltas || [])], blanco: globalThis.blanco && { estado: blanco.state, hurt: blanco.hurt } });
    }));
  }
} finally {
  await browser.close();
}
