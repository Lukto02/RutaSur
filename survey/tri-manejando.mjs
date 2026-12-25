// De qué son los triángulos y los dibujos MANEJANDO, sistema por sistema, en dos versiones: el mismo camino que ab.mjs, parando en los mismos
// puntos (así no depende de lo cargada que esté la PC) y sumando por malla todo lo que se dibuja (color, sombras y reflejos).
//   GPU=1 TURNOS_GPU=5 node survey/tri-manejando.mjs lat,lon base,actual [paradas=8]     (versiones: copias de ab.mjs, o "actual")
//   EXTRA="&trafico=0&gente=0" saca sistemas · CALIDAD=baja · SIN_PLACA=1 cuenta igual sin usar la placa (lento)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
const [donde, vs = "base,actual", paradas = "8", salida] = process.argv.slice(2), [lat, lon] = donde.split(","), CASA = "survey/cache/rendimiento/", RED = CASA + "red/";
const ruta = (n) => (n === "actual" ? "/" : `/${CASA}copias/${encodeURIComponent(readdirSync(CASA + "copias").filter((f) => f.startsWith(n + "--")).sort().at(-1))}/index.html`);
const b = await chromium.launch({ args: process.env.SIN_PLACA ? ["--enable-unsafe-swiftshader"] : ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), R = [];
for (const v of vs.split(",")) {
  const x = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await x.newPage();
  p.on("pageerror", (e) => console.log(v, "ERROR", e.message.slice(0, 160)));
  await x.route((u) => !/^(localhost|127\.)/.test(u.hostname) && /^http/.test(u.protocol), async (r) => {
    const q = r.request(), f = RED + createHash("sha1").update(q.url() + " " + (q.headers().range || "")).digest("hex");
    if (q.method() !== "GET" || !existsSync(f + ".json")) return r.continue().catch(() => {});
    const { status, headers } = JSON.parse(readFileSync(f + ".json", "utf8"));
    r.fulfill({ status, headers, body: readFileSync(f) }).catch(() => {});
  });
  await p.addInitScript(() => { let s = 1; Math.random = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}${ruta(v)}?lat=${lat}&lon=${lon}&calidad=${process.env.CALIDAD || "alta"}&hora=14&policia=0${process.env.EXTRA || ""}`, { waitUntil: "commit", timeout: 90000 });
  await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car && document.querySelector("#coords")?.textContent && !__world.pending.size && !__world.gate.pending.size, undefined, { timeout: 240000, polling: 300 });
  await p.waitForTimeout(3000);
  const r = await p.evaluate(async (paradas) => {
    const o = {}, f = __renderer.renderBufferDirect.bind(__renderer), cuadro = () => new Promise((ok) => requestAnimationFrame(ok)), c = globalThis.__car, W = __world;
    let mide = false, n = 0;
    const nombres = new WeakMap(), nombre = (ob, m) => {
      if (nombres.has(ob)) return nombres.get(ob);
      const cadena = [];
      for (let a = ob; a && a !== __scene; a = a.parent) if (a.name) cadena.unshift(a.name);
      const M = [].concat(ob.material)[0] || m, g = ob.geometry, t = Math.round((g.index?.count ?? g.attributes.position?.count ?? 0) / 3), U = Object.keys(ob.userData).filter((k) => typeof ob.userData[k] !== "function").slice(0, 4).join("+");
      let u = U;
      // Lo que no tiene nombre se reconoce por la medida de una pieza y su color.
      if (!cadena.length && ob.isInstancedMesh) {
        g.boundingBox || g.computeBoundingBox();
        const B = g.boundingBox, e = ob.instanceMatrix.array, esc = [0, 4, 8].map((q) => Math.hypot(e[q], e[q + 1], e[q + 2]));
        u += " " + ["x", "y", "z"].map((q, i) => ((B.max[q] - B.min[q]) * esc[i]).toFixed(1)).join("×") + "m #" + (M.color?.getHexString() || "");
      }
      const k = cadena.length ? cadena.join("/") : `${ob.isInstancedMesh ? "inst×" + t : "malla"} ${M.name || M.type.replace(/Mesh|Material/g, "")} ${(M.customProgramCacheKey?.() || "").replace(/\s+/g, "").slice(0, 60)} {${u}}`;
      nombres.set(ob, k);
      return k;
    };
    __renderer.renderBufferDirect = (cam, sc, g, m, ob, gr) => {
      if (mide) {
        const total = g.index?.count ?? g.attributes.position?.count ?? 0, ini = Math.max(g.drawRange.start, gr?.start || 0), fin = Math.min(total, g.drawRange.start + g.drawRange.count, (gr?.start || 0) + (gr?.count ?? Infinity)),
          k = (Math.max(0, fin - ini) / 3) * (ob.isInstancedMesh ? ob.count : g.isInstancedBufferGeometry ? g.instanceCount : 1), e = (o[nombre(ob, m)] ||= [0, 0, 0]);
        (e[0] += k), e[1]++;
        if (m.isMeshDepthMaterial || m.isMeshDistanceMaterial || sc === null) e[2] += k;
      }
      return f(cam, sc, g, m, ob, gr);
    };
    // El camino de ab.mjs, de a 40 m.
    const donde = [];
    let { x, z, h } = c, calle = null;
    for (let k = 0; k < paradas; k++) {
      for (let i = 0; i < 120; i++) {
        if (i % 10 === 0) calle = W.nearest(x + Math.sin(h) * 15, z - Math.cos(h) * 15, 40);
        if (calle?.seg) { const d = Math.atan2(calle.x - x, -(calle.z - z)) - h; h += Math.atan2(Math.sin(d), Math.cos(d)) * 0.03; }
        const nx = x + (Math.sin(h) * 100) / 300, nz = z - (Math.cos(h) * 100) / 300;
        if (!W.tile(nx, nz)) { h += Math.PI; continue; }
        (x = nx), (z = nz);
        if (i % 12 === 0) { Object.assign(c, { x, z, h, vx: 0, vz: 0, yaw: 0, steer: 0 }); await cuadro(); }
      }
      // Hasta que no falte nada: con una tesela más cargada en una de las dos, la diferencia era la tesela.
      let quieto = performance.now();
      const tope = quieto + 120000;
      while (performance.now() - quieto < 1800 && performance.now() < tope) { Object.assign(c, { x, z, h, vx: 0, vz: 0, yaw: 0, steer: 0 }); await cuadro(); if (W.pending.size || W.gate.pending.size) quieto = performance.now(); }
      mide = true;
      for (let i = 0; i < 6; i++) { Object.assign(c, { x, z, h, vx: 0, vz: 0, yaw: 0, steer: 0 }); await cuadro(); n++; }
      mide = false;
      donde.push([Math.round(x), Math.round(z)]);
    }
    for (const e of Object.values(o)) for (const k of [0, 1, 2]) e[k] /= n;
    return { o, donde, teselas: W.tiles.size, autos: __traffic?.cars.length, gente: globalThis.__gente?.list?.length };
  }, +paradas);
  console.log(v.padEnd(10), "paradas", r.donde.map((q) => q.join(",")).join(" "), "· teselas", r.teselas, "· autos", r.autos, "· gente", r.gente);
  R.push(r.o);
  await x.close();
}
await b.close();
const suma = (r, k) => Object.values(r).reduce((s, e) => s + e[k], 0);
console.log("por cuadro:", R.map((r) => `${(suma(r, 0) / 1e6).toFixed(2)} M triángulos (${(suma(r, 2) / 1e6).toFixed(2)} en sombras), ${suma(r, 1).toFixed(0)} dibujos`).join("  →  "));
const N = [...new Set(R.flatMap(Object.keys))].map((k) => [k, R.map((r) => r[k] || [0, 0, 0])]);
const peso = ([, l]) => (l.length > 1 ? Math.abs(l[1][0] - l[0][0]) : l[0][0]);
console.log("miles de triángulos por versión, diferencia, dibujos, malla");
for (const [k, l] of N.sort((x, y) => peso(y) - peso(x)).slice(0, +process.env.FILAS || 40)) console.log(l.map((e) => (e[0] / 1e3).toFixed(1).padStart(8)).join(""), ((l.at(-1)[0] - l[0][0]) / 1e3).toFixed(1).padStart(9), l.map((e) => e[1].toFixed(1).padStart(7)).join(""), " ", k.slice(0, 120));
if (salida) writeFileSync(salida, JSON.stringify(R));
process.exit();
