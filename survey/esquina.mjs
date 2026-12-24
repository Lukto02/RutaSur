// Las calzadas alrededor de un punto con sus alturas: dónde dos se pisan a distinta altura.  PUERTO=5197 node survey/esquina.mjs nombre,lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const uno = async (q) => {
  const [nombre, lat, lon] = q.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14&policia=0&trafico=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__car && globalThis.__world?.tile(0, 0), undefined, { timeout: 90000 });
  await p.waitForTimeout(3000);
  const r = await p.evaluate(([lat, lon]) => {
    const O = __world.origin, t0 = [...__world.tiles.values()], X = __car.x, Z = __car.z, l = [];
    const props = new Set();
    for (const t of t0) for (const s of t.roads || []) { Object.keys(s).forEach((k) => isNaN(k) && props.add(k));
      const u = s[2] - s[0], v = s[3] - s[1], L = u * u + v * v || 1, k = Math.max(0, Math.min(1, ((X - s[0]) * u + (Z - s[1]) * v) / L)), d = Math.hypot(s[0] + u * k - X, s[1] + v * k - Z);
      if (d < 28) l.push({ d: +d.toFixed(0), n: (s.name || "").slice(0, 22), k: s[5], w: +s[4].toFixed(1), p: s.slice(0, 4).map((c, i) => +(c - (i % 2 ? Z : X)).toFixed(1)), h: ["y0", "y1", "h0", "h1", "a", "b", "z0", "z1"].filter((q) => typeof s[q] === "number").map((q) => q + "=" + s[q].toFixed(2)).join(" "), br: !!s.bridge, lv: s.level }); }
    return { props: [...props].join(","), X, Z, suelo: +__world.height(X, Z).toFixed(2), l: l.sort((a, b) => a.d - b.d).slice(0, 14) };
  }, [+lat, +lon]);
  console.log(`== ${nombre} suelo ${r.suelo}  props ${r.props}`); for (const s of r.l) console.log(JSON.stringify(s)); await p.close();
};
await Promise.all(process.argv.slice(2).map((q) => uno(q).catch((e) => console.log(q, "FALLÓ", e.message.slice(0, 200)))));
await b.close(); process.exit();
