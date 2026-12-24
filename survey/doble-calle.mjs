// En un punto con calle doble: qué tesela dibuja cada piso y qué puentes o rampas hay cerca. node survey/doble-calle.mjs lat,lon
import { chromium } from "playwright";
const [lat, lon] = process.argv[2].split(","), b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 240, height: 140 } });
await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=alta&policia=0&trafico=0`, { waitUntil: "commit" });
await p.waitForFunction(() => globalThis.__world && !__world.pending.size && __world.tile(0, 0), undefined, { timeout: 60000 }).catch(() => {});
console.log(await p.evaluate(async () => {
  const T = await import("/node_modules/.vite/deps/three.js"), { closest } = await import("/src/fisica/physics.js"), o = [];
  for (const [k, t] of __world.tiles) {
    const c = []; t.group.updateMatrixWorld(true);
    t.group.traverse((m) => { if (!m.isMesh || !m.geometry?.attributes?.position || m.isInstancedMesh) return; const h = []; try { m.raycast(new T.Raycaster(new T.Vector3(0, 5000, 0), new T.Vector3(0, -1, 0)), h); } catch {} for (const q of h.slice(0, 1)) c.push(q.point.y.toFixed(2)); });
    const r = (t.roads || []).map((r) => [closest(0, 0, r).d, r]).filter((x) => x[0] < 60).sort((x, y) => x[0] - y[0]).slice(0, 9).map(([d, r]) => `     ${d.toFixed(0)} m ${r[5]} ${r.name || ""} ${[...r].slice(0, 4).map((v) => v.toFixed(0))} puente ${!!r.bridge} rampa ${!!r.start}/${!!r.end} nivel ${r.level ?? "-"}`);
    if (c.length || r.length) o.push(`tesela ${k}: pisos ${c}\n${r.join("\n")}`);
  }
  return o.join("\n");
}).catch((e) => e.message.slice(0, 300)));
await b.close(); process.exit();
