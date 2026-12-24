// Foto parado sobre la autopista, mirando en su sentido: GPU=1 [ALTO=3] node survey/autopista-foto.mjs carpeta nombre,lat,lon[,calidad] …
import "./turno-gpu.mjs"; import { chromium } from "playwright"; import { mkdirSync } from "node:fs";
const [dir, ...L] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of L) {
  const [n, lat, lon, cal = "alta"] = l.split(","), p = await b.newPage({ viewport: { width: 1000, height: 560 } });
  p.on("pageerror", (e) => console.log(n, "ERR", e.message.slice(0, 200)));
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=${cal}&hora=15&clima=despejado&policia=0`, { waitUntil: "commit", timeout: 90000 });
  await p.waitForFunction(() => globalThis.__world && globalThis.__coche && !__world.pending.size, undefined, { timeout: 60000 }).catch(() => console.log(n, "sin terminar"));
  await p.waitForFunction(() => globalThis.__noche?.fase !== undefined, undefined, { timeout: 40000 }).catch(() => {});
  await p.addStyleTag({ content: "body>*:not(canvas):not(:has(canvas)){visibility:hidden!important}" });
  console.log(n, await p.evaluate(async ([lat, lon, alto]) => {
    const { deckAt } = await import("/src/calles/bridges.js"), { closest } = await import("/src/fisica/physics.js"), c = __coche.position, [a0, o0] = __world.ll(c.x, c.z);
    const x = c.x + (lon - o0) * 111320 * Math.cos(lat * Math.PI / 180), z = c.z - (lat - a0) * 111320; let S, best = 1e9;
    for (const t of __world.tiles.values()) for (const r of t.roads || []) if (["motorway", "trunk"].includes(r[5]) && r.partner && !r.ramp) { const q = closest(x, z, r).d; if (q < best) (best = q), (S = r); }
    if (!S) return "sin autopista";
    const q = closest(x, z, S), s = S.oneway, dx = (S[2] - S[0]) * s, dz = (S[3] - S[1]) * s, y = __world.height(q.x, q.z) + deckAt(S, q.x, q.z) + alto, k = __camera, f = k.updateProjectionMatrix.bind(k);
    const L = Math.hypot(dx, dz), X = q.x + dz / L * -0, Z = q.z;
    k.updateProjectionMatrix = () => { k.position.set(X, y, Z); k.rotation.set(-0.06, Math.atan2(-dx, -dz) + 0.12, 0, "YXZ"); k.updateMatrixWorld(true); f(); };
    return `${S.name || S[5]} a ${best.toFixed(0)} m, alto ${deckAt(S, q.x, q.z).toFixed(1)}, hueco ${(S.islandD - (S[4] + S.partner[4]) / 2).toFixed(1)}, ancho ${S[4].toFixed(1)}`;
  }, [+lat, +lon, +(process.env.ALTO || 3)]));
  await p.waitForTimeout(7000);
  await p.screenshot({ path: `${dir}/${n}.jpg`, quality: 88, type: "jpeg" }); await p.close();
}
await b.close(); process.exit();
