// ¿El primer choque de la partida arruga igual que los demás? Sin placa: cuánto se corrió la chapa propia en cada calidad.
//   PUERTO=5197 node survey/primer-choque.mjs [baja,alta,...]
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
for (const cal of (process.argv[2] || "baja,alta").split(",")) {
  const p = await b.newPage({ viewport: { width: 240, height: 140 } });
  p.on("pageerror", (e) => console.log("ERROR", e.stack.split("\n").slice(0, 3).join(" | ")));
  await p.addInitScript(() => { localStorage.setItem("auto", "gol:16756230"); let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=-31.4095&lon=-64.1860&rumbo=0&calidad=${cal}&policia=0&clima=despejado`, { waitUntil: "commit" });
  await p.waitForFunction(() => globalThis.__traffic?.cars.length > 3 && globalThis.__choques && globalThis.__car && document.querySelector("#coords").textContent, undefined, { timeout: 150000 });
  await p.waitForTimeout(6000);
  for (let i = 0; i < 3; i++) {
    await p.keyboard.press("KeyR");
    await p.waitForTimeout(2500);
    console.log(cal, "#" + i, await p.evaluate(async () => {
      const s = (globalThis.__s0 ||= { x: __car.x, z: __car.z, h: __car.h }), S = Math.sin(s.h), K = Math.cos(s.h), T = __traffic;
      for (const c of T.cars) if (Math.hypot(c.x - s.x, c.z - s.z) < 70) c.remove = true;
      const c = T.cars.find((c) => ["sedan", "hatch", "old"].includes(c.kind) && !c.cop && !c.remove && c.slot?.g && c !== globalThis.__b);
      if (!c) return "sin auto";
      globalThis.__b = c;
      Object.assign(c, { x: s.x + S * 18 - K * 0.2, z: s.z - K * 18 - S * 0.2, h: s.h + Math.PI, vx: 0, vz: 0, v: 0, yaw: 0, state: "stunned", timer: 60, hurt: 0, sway: null, choque: null });
      Object.assign(__car, { x: s.x, z: s.z, h: s.h, vx: S * 19.4, vz: -K * 19.4, yaw: 0, steer: 0, rb: null, wslip: null, gear: 3, damage: null, huecos: undefined });
      await new Promise((f) => setTimeout(f, 6000));
      const P = __choques.propio, ch = P.chapa, mide = (q) => { const o = q.sana.position, a = q.g.attributes.position.array, l = o.array || o; let m = 0, n = 0; for (let i = 0; i < a.length; i += 3) { const d = Math.hypot(a[i] - l[i], a[i + 1] - l[i + 1], a[i + 2] - l[i + 2]); if (d > 0.03) n++; if (d > m) m = d; } return [+m.toFixed(2), +(n / (a.length / 30)).toFixed(1) + " %"]; };
      return JSON.stringify({ huecos: (__car.huecos || []).map((e) => +e.d.toFixed(2)), golpes: ch?.golpes.length, listo: ch?.lista?.(), mallas: ch?.mallas.filter((q) => q.sana).map(mide), misma: P.mesh === ch?.mallas[0].m, enEscena: ch?.mallas[0].g === P.mesh.geometry });
    }));
  }
  await p.close();
}
await b.close();
