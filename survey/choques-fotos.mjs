// Secuencias de los choques en una hoja: una fila por escena, con la cámara quieta al costado.
//   GPU=1 PUERTO=5197 node survey/choques-fotos.mjs [semi,semiT,colectivo,camion,moto,motoT,estacionado,roce,frontal,vuelco] [salida.jpg] [lat,lon,rumbo]
// CALIDAD=alta|media|baja|muybaja, AUTO=gol:16756230, CUANDO=0,120,…  (ms desde el golpe), V=km/h.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [cuales = "semi,colectivo,moto,estacionado", salida = "survey/cache/choques.jpg", where = "-31.4095,-64.1860,0"] = process.argv.slice(2),
  [lat, lon, rumbo] = where.split(","),
  cuando = (process.env.CUANDO || "60,250,700,1500,3500,6500").split(",").map(Number);
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const filas = [];
try {
  const p = await browser.newPage({ viewport: { width: 640, height: 360 } }), seen = new Set();
  p.on("pageerror", (e) => !seen.has(e.message) && (seen.add(e.message), console.log("ERROR", e.stack.split("\n").slice(0, 5).join(" | "))));
  p.on("console", (m) => /CONTEXT_LOST|Shader Error|INVALID/.test(m.text()) && console.log(m.text().slice(0, 300)));
  await p.addInitScript((a) => localStorage.setItem("auto", a), process.env.AUTO || "gol:16756230");
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${process.env.CALIDAD || "alta"}&clima=despejado&blur=0&gente=1&hora=${process.env.HORA || 14}`);
  await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 100000 });
  await p.waitForTimeout(14000);
  await p.evaluate(() => {
    globalThis.__s0 = { x: __car.x, z: __car.z, h: __car.h };
    globalThis.__hitLog = [];
    globalThis.poner = (x, z, h, v, rumbo = h) => Object.assign(__car, { x, z, h, vx: Math.sin(rumbo) * v, vz: -Math.cos(rumbo) * v, yaw: 0, steer: 0, rb: null, wslip: null, gear: 3, damage: null, huecos: undefined });
    const E = __effects, era = E.update;
    E.update = function (...a) {
      const v = globalThis.__ver;
      if (v) {
        const s = Math.sin(v.h), c = Math.cos(v.h), o = v.o || (v.sigue && v.sigue()) || __car, y = __world.height(o.x, o.z);
        __camera.up.set(0, 1, 0);
        __camera.position.set(o.x + s * v.de[0] + c * v.de[1], y + v.de[2], o.z - c * v.de[0] + s * v.de[1]);
        __camera.lookAt(o.x, y + 0.7, o.z);
        __camera.fov = 50;
        __camera.updateProjectionMatrix();
        __camera.updateMatrixWorld(true);
      }
      return era.apply(this, a);
    };
  });
  for (let i = 0; i < 3; i++) await p.keyboard.press("KeyC");
  // Sólo la escena, sin los controles encima.
  await p.addStyleTag({ content: "body > *:not(canvas):not(:has(canvas)) { visibility: hidden !important } body > * > *:not(canvas) { visibility: hidden !important } body canvas:not([data-engine]) { visibility: hidden !important }" });
  for (const cual of cuales.split(",")) {
    await p.keyboard.press("KeyR");
    await p.waitForTimeout(2500);
    const que = await p.evaluate(([cual, kmh]) => {
      const s = __s0, S = Math.sin(s.h), K = Math.cos(s.h), T = __traffic, v = kmh / 3.6;
      __hitLog.length = 0;
      for (const c of T.cars) if (Math.hypot(c.x - s.x, c.z - s.z) < 70) c.remove = true;
      if (cual === "vuelco") return (globalThis.__ver = { h: s.h, de: [7, 4, 2.2] }), poner(s.x, s.z, s.h + 1.45, 32, s.h), "";
      if (cual === "estacionado") {
        const o = __world.obstacles(s.x, s.z, 120).filter((o) => o[5]?.slot).sort((a, b) => Math.hypot(a[0] - s.x, a[1] - s.z) - Math.hypot(b[0] - s.x, b[1] - s.z))[0];
        if (!o) return "no hay";
        const x = (o[0] + o[2]) / 2, z = (o[1] + o[3]) / 2, h = Math.atan2(o[2] - o[0], -(o[3] - o[1])), d = Math.sin(h - s.h) * 0 + 1;
        // Desde la calle, a 35° contra el costado de atrás.
        const lado = Math.sign((s.x - x) * Math.cos(h) + (s.z - z) * Math.sin(h)) || 1, a = h - lado * 0.6;
        globalThis.__ver = { h, o: { x, z }, de: [-2.5, 6 * lado, 2.6] };
        return poner(x - Math.sin(a) * 9 - Math.sin(h) * 0.8, z + Math.cos(a) * 9 + Math.cos(h) * 0.8, a, v), "";
      }
      const kinds = { semi: ["semi", "acoplado"], semiT: ["semi", "acoplado"], camion: ["truck"], colectivo: ["bus"], moto: ["moto"], motoT: ["moto"], roce: ["sedan", "hatch", "old"], frontal: ["sedan", "hatch", "old"] }[cual];
      let c = T.cars.find((c) => kinds.includes(c.kind) && !c.cop && !c.remove && c.slot?.g && c !== globalThis.__blanco && !c.tirada && !c.lift && !c.route[0].e.seg?.bridge);
      const otro = T.cars.find((c) => c.route && !c.lift && !c.route[0].e.seg?.bridge && Math.hypot(c.x - s.x, c.z - s.z) < 250);
      if (!c && otro) c = T.spawn({ ...otro.route[0] }, 5, { x: s.x + S * 60, z: s.z - K * 60, fx: -S, fz: K }, kinds[0]);
      if (!c) return "sin " + cual;
      globalThis.__blanco = c;
      const T1 = cual.endsWith("T"), h = T1 ? s.h + Math.PI / 2 : cual === "roce" || cual === "frontal" ? s.h + Math.PI : s.h,
        d = cual.startsWith("semi") ? (T1 ? 17 : 34) : 18, lat = cual === "roce" ? 1.62 : cual === "moto" ? 0.25 : 0.2;
      Object.assign(c, { x: s.x + S * d - K * lat, z: s.z - K * d - S * lat, h, vx: 0, vz: 0, v: 0, yaw: 0, lift: 0, state: "stunned", timer: 60, hurt: 0, sway: null, choque: null });
      if (T1) (c.x += Math.sin(h) * (c.tr ? 8 : 0)), (c.z -= Math.cos(h) * (c.tr ? 8 : 0));
      if (c.tr) {
        c.trState = {};
        const L = (c.art.L ?? 17) - c.shape.A - c.trShape.A;
        c.tr = { ...c.tr, x: c.x - Math.sin(h) * 6.5, z: c.z + Math.cos(h) * 6.5, h };
      }
      if (cual === "roce") (c.state = "drive"), (c.v = 0);
      globalThis.__ver = { h: s.h, de: cual.startsWith("moto") ? [3, -6.5, 2.4] : cual === "semi" ? [1.5, -6.2, 1.9] : cual === "semiT" ? [-3.5, -5.5, 2] : [2.5, -6.2, 2.1] };
      if (cual.startsWith("moto")) __ver.o = { x: s.x + S * 22, z: s.z - K * 22 };
      poner(s.x, s.z, s.h, v);
      return c.slot.g.mesh.name + (c.tr ? " remolque a " + Math.hypot(c.tr.x - s.x, c.tr.z - s.z).toFixed(1) : "");
    }, [cual, +(process.env.V || 70)]);
    const fila = [];
    const ok = await p.waitForFunction(() => __hitLog.some((g) => g.v > 1), undefined, { timeout: 6000, polling: "raf" }).then(() => 1, () => 0);
    const t0 = await p.evaluate(() => globalThis.__time);
    for (const ms of cuando) {
      await p.waitForFunction((t) => globalThis.__time >= t, t0 + ms / 1000, { timeout: 60000, polling: "raf" }).catch(() => 0);
      if (cual.startsWith("moto") && ms >= 250) await p.evaluate((para) => {
        // El auto se queda cerca y mirándolo: a más de 100 m se lo saca, y atrás de la cámara del juego no se dibuja la gente.
        if (para) poner(__s0.x + Math.sin(__s0.h) * 6, __s0.z - Math.cos(__s0.h) * 6, __s0.h, 0); const q = __choques.gente.find((q) => q.moto); if (q) __ver = { h: __ver.h, sigue: () => q, de: [1.8, -4, 1.7] }; }, ms >= 700 && ms < 1500);
      fila.push((await p.screenshot({ type: "jpeg", quality: 82 })).toString("base64"));
    }
    filas.push([cual, fila]);
    console.log(cual, que, ok ? "" : "NO CHOCÓ", await p.evaluate(() => JSON.stringify({ golpes: __hitLog.filter((g) => !g.sigue).slice(0, 4).map((g) => [g.v, g.abajo ? "abajo" : g.roce ? "roce" : g.parked ? "estacionado" : ""]), bajo: __car.huecos?.bajo && +__car.huecos.bajo.d.toFixed(2), huecos: (__car.huecos || []).map((e) => +e.d.toFixed(2)), copias: __choques.copias.filter((q) => q.c).map((q) => (q.est ? "est " : "") + q.chapa.golpes.length), motos: __choques.motos.length, gente: __choques.gente.map((q) => q.paso), piezas: __choques.restos.piezas.length, nivel: __choques.nivel, programas: __renderer.info.programs.length })));
  }
  const hoja = await browser.newPage({ viewport: { width: 420 * cuando.length, height: 240 * filas.length } });
  await hoja.setContent(`<style>body{margin:0;background:#111;color:#fff;font:16px sans-serif}div{display:flex;position:relative}img{width:420px;height:236px;margin-bottom:4px}b{position:absolute;left:6px;top:4px;text-shadow:0 0 4px #000}</style>${filas.map(([n, f]) => `<div>${f.map((q) => `<img src="data:image/jpeg;base64,${q}">`).join("")}<b>${n}</b></div>`).join("")}`);
  await hoja.waitForTimeout(500);
  fs.mkdirSync(salida.replace(/[^/\\]*$/, "") || ".", { recursive: true });
  await hoja.screenshot({ path: salida, type: "jpeg", quality: 85 });
} finally {
  await browser.close();
}
