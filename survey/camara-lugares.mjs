// La cámara en los casos difíciles, sin placa ni capturas: un bajo nivel recorrido entero, un camión pegado atrás y las lomas.
//    PUERTO=5246 node survey/camara-lugares.mjs [bajo|camion|loma ...]
import { chromium } from "playwright";
import { readdirSync, readFileSync } from "node:fs";
const casos = process.argv.slice(2).length ? process.argv.slice(2) : ["bajo", "camion", "loma"], LUGAR = { camion: [-34.6037, -58.41], loma: [-31.72, -64.87] };
// El bajo nivel más cerca del centro porteño (public/osm/x-y.json: teselas z11, puntos en 1/65536).
if (casos.includes("bajo")) {
  let cerca = 1;
  for (const f of readdirSync("public/osm")) {
    const [x, y] = f.match(/\d+/g).map(Number);
    for (const [hondo, , a, , ...v] of JSON.parse(readFileSync("public/osm/" + f, "utf8")).bn || []) {
      if (!hondo) continue;
      const u = (x + v[a * 3] / 65536) / 2048, w = (y + v[a * 3 + 1] / 65536) / 2048;
      const lon = u * 360 - 180, lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * w))) * 180) / Math.PI, d = Math.hypot(lat + 34.6, lon + 58.45);
      if (d < cerca) (cerca = d), (LUGAR.bajo = [lat, lon]);
    }
  }
  console.log("bajo nivel en", LUGAR.bajo?.map((n) => n.toFixed(5)).join(","));
}
const b = await chromium.launch({ args: ["--js-flags=--max-old-space-size=3000"] });
await Promise.all(casos.map(async (caso) => {
  if (!LUGAR[caso]) return console.log(caso, "sin lugar");
  const p = await b.newPage({ viewport: { width: 320, height: 200 } });
  p.on("pageerror", (e) => console.log(caso, "ERROR", e.message.slice(0, 200)));
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; } }); });
  await p.goto(`http://localhost:${process.env.PUERTO || 5246}/?lat=${LUGAR[caso][0]}&lon=${LUGAR[caso][1]}&calidad=baja&hora=14&policia=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(__car.x, __car.z)?.cover, undefined, { timeout: 100000 });
  await p.waitForTimeout(9000);
  for (let i = 0; i < 3; i++) { await p.keyboard.press('KeyC'); await p.waitForTimeout(300); } // del capó a la de atrás
  console.log(caso, await p.evaluate(async (caso) => {
    const W = __world, C = __camera, sale = [], cuadro = () => new Promise((r) => requestAnimationFrame(r));
    const mirar = async (n = 4) => { for (let i = 0; i < n; i++) await cuadro(); };
    const cam = () => ({ y: C.position.y, d: Math.hypot(C.position.x - __car.x, C.position.z - __car.z) });
    if (caso === "bajo") {
      let foso; for (const t of W.tiles.values()) for (const l of t.segments.values()) for (const r of l) if (r.foso?.tapa) foso ??= r;
      if (!foso) return "no hay foso cargado cerca";
      const [ax, az, bx, bz] = foso, L = Math.hypot(bx - ax, bz - az), h = Math.atan2(bx - ax, -(bz - az));
      for (let s = -25; s <= L + 25; s += 12) {
        const x = ax + ((bx - ax) / L) * s, z = az + ((bz - az) / L) * s, q = W.nearest(x, z, 12, -4);
        Object.assign(__car, { x, z, h, vx: 0, vz: 0, lift: q.lift || 0 });
        await mirar();
        const techo = W.techo(C.position.x, C.position.z, __car.lift), piso = W.height(__car.x, __car.z) + __car.lift, y = cam().y;
        sale.push(`${s}: calle ${(__car.lift || 0).toFixed(1)} cámara +${(y - piso).toFixed(1)} techo ${Number.isFinite(techo) ? "+" + (techo - piso).toFixed(1) + (y > techo ? " ATRAVIESA" : "") : "-"}`);
      }
      return "\n  " + W.ll(ax, az).join(",") + "\n  " + sale.join("\n  ");
    }
    if (caso === "loma") {
      // En 60 puntos de la ruta: ¿el terreno tapa el auto desde la cámara?
      let tapa = 0, n = 0;
      const segs = [...new Set([...W.tiles.values()].flatMap((t) => [...t.segments.values()].flat()))].filter((r) => !r.bridge && Math.hypot(r[2] - r[0], r[3] - r[1]) > 15);
      for (let i = 0; i < 60; i++) {
        const r = segs[Math.floor((i / 60) * segs.length)], x = (r[0] + r[2]) / 2, z = (r[1] + r[3]) / 2;
        Object.assign(__car, { x, z, h: Math.atan2(r[2] - r[0], r[1] - r[3]), vx: 0, vz: 0, lift: 0 });
        await mirar(10);
        const ojo = W.height(__car.x, __car.z) + 1.2; let mal = 0;
        for (let t = 0.2; t < 1; t += 0.1) if (W.height(__car.x + (C.position.x - __car.x) * t, __car.z + (C.position.z - __car.z) * t) > ojo + (C.position.y - ojo) * t) mal = 1;
        tapa += mal; n++;
      }
      return `tapado en ${tapa} de ${n}`;
    }
    const lista = globalThis.__traffic?.cars;
    if (!lista) return "no veo el tránsito";
    const o = lista.find((o) => o.len > 5.6) || lista[0];
    if (!o) return "sin tránsito";
    const L = 9; Object.assign(o, { len: L, shape: { A: L / 2, W: 1.25, rr: 0.3 }, state: "crash", v: 0, vx: 0, vz: 0 });
    for (const lejos of [1, 2.5, 4]) {
      for (let i = 0; i < 12; i++) { const s = Math.sin(__car.h), c = Math.cos(__car.h), d = 2.3 + lejos + L / 2; Object.assign(o, { x: __car.x - s * d, z: __car.z + c * d, h: __car.h, vx: 0, vz: 0, v: 0, lift: __car.lift || 0 }); await cuadro(); }
      sale.push(`camión a ${lejos} m: cámara a ${cam().d.toFixed(1)} m (cara del camión a ${(2.3 + lejos).toFixed(1)})`);
    }
    return sale.join(" · ");
  }, caso).catch((e) => "FALLÓ " + e.message.slice(0, 300)));
  await p.close();
}));
await b.close();
