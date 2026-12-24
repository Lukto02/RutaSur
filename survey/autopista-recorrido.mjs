// Recorre una autopista por los puntos dados: en cada uno, una foto por mano (a 2,4 m, 60 m más atrás) y una desde 55 m de altura.
//   GPU=1 node survey/autopista-recorrido.mjs carpeta "nombre de la autopista" etiqueta,lat,lon …
import "./turno-gpu.mjs"; import { chromium } from "playwright"; import { mkdirSync } from "node:fs";
const [dir, nombre, ...L] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of L) {
  const [n, lat, lon, cal = "alta"] = l.split(","), p = await b.newPage({ viewport: { width: 960, height: 540 } });
  p.on("pageerror", (e) => console.log(n, "ERR", e.message.slice(0, 200)));
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=${cal}&hora=15&clima=despejado&policia=0`, { waitUntil: "commit", timeout: 90000 });
  await p.waitForFunction(() => globalThis.__world && globalThis.__coche && !__world.pending.size, undefined, { timeout: 60000 }).catch(() => console.log(n, "sin terminar"));
  await p.waitForFunction(() => globalThis.__noche?.fase !== undefined, undefined, { timeout: 40000 }).catch(() => {});
  await p.addStyleTag({ content: "body>*:not(canvas):not(:has(canvas)),body *:not(canvas):not(:has(canvas)){visibility:hidden!important}" });
  const poner = (modo) => p.evaluate(async ([lat, lon, nombre, modo]) => {
    const { deckAt } = await import("/src/calles/bridges.js"), { closest } = await import("/src/fisica/physics.js"), c = __coche.position, [a0, o0] = __world.ll(c.x, c.z), k = __camera;
    const x = c.x + (lon - o0) * 111320 * Math.cos(lat * Math.PI / 180), z = c.z - (lat - a0) * 111320, S = [];
    for (const t of __world.tiles.values()) for (const r of t.roads || []) if (r[5] === "motorway" && !r.ramp && (!nombre || (r.name || "").includes(nombre))) S.push([closest(x, z, r).d, r]);
    S.sort((a, b) => a[0] - b[0]); if (!S.length) return "sin autopista";
    const d = (r) => { const L = Math.hypot(r[2] - r[0], r[3] - r[1]); return [(r[2] - r[0]) / L * r.oneway, (r[3] - r[1]) / L * r.oneway]; }, A = S[0][1], u = d(A), B = S.find(([, r]) => { const v = d(r); return u[0] * v[0] + u[1] * v[1] < -0.8; })?.[1];
    const r = modo === 1 ? B || A : A, v = d(r), q = closest(x, z, r), y = __world.height(q.x, q.z) + deckAt(r, q.x, q.z);
    globalThis.__f0 ??= k.updateProjectionMatrix.bind(k);
    k.updateProjectionMatrix = () => { if (modo === 2) { k.position.set(q.x - v[0] * 55, y + 55, q.z - v[1] * 55); k.rotation.set(-0.8, Math.atan2(-v[0], -v[1]), 0, "YXZ"); } else { k.position.set(q.x, y + 2.4, q.z); k.rotation.set(-0.04, Math.atan2(-v[0], -v[1]), 0, "YXZ"); } k.updateMatrixWorld(true); __f0(); };
    return `alto ${deckAt(r, q.x, q.z).toFixed(1)} ancho ${r[4].toFixed(1)} carriles ${r.laneCount} ${r.bridge ? "puente" : ""} ${r.partner ? "hueco " + (r.islandD - (r[4] + r.partner[4]) / 2).toFixed(1) : "sin pareja"} ${__world.ll(q.x, q.z).map((v) => v.toFixed(5))}`;
  }, [+lat, +lon, nombre, modo]);
  for (const m of [0, 1, 2]) { console.log(n + "ABC"[m], await poner(m)); await p.waitForTimeout(m ? 1500 : 5000); await p.screenshot({ path: `${dir}/${n}${"ABC"[m]}.jpg`, quality: 85, type: "jpeg" }); }
  await p.close();
}
await b.close(); process.exit();
