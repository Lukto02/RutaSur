// Lo que arma World.load, byte a byte, en dos servidores: para un cambio que mueve cuándo se arma algo y no qué. Sin
// ventana ni GPU. Sin ortofoto (se corta el pedido: lo que llega de la foto depende del momento) y sin celdas de casas
// ni de barrio (se arman según dónde está la cámara: para eso, survey/huella.mjs). Compara las teselas del viaje y las
// que se cargan andando (con pausas), corriendo el auto `paso` metros al este.
//   node survey/tesela-igual.mjs 5211 5212 -31.4189363 -64.1935255 [paso=1200]
// ANTES=carpeta: en el primer puerto, los .js que haya ahí (como los sirve vite) reemplazan a los del servidor; así alcanza
// con uno solo: ANTES=survey/cache/.../antes node survey/tesela-igual.mjs 5197 5197 lat lon
// ANTES_B, lo mismo en el segundo (la misma carpeta en los dos: cuánto cambia sola entre dos corridas).
import { chromium } from "playwright";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const [a, b, lat, lon, paso = "1200"] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
async function run(port, old) {
  const page = await browser.newPage({ viewport: { width: 160, height: 90 } });
  if (old)
    await page.route(/localhost:\d+\/[\w-]+\.js(\?|$)/, (r) => {
      const f = path.join(old, path.basename(new URL(r.request().url()).pathname));
      return existsSync(f) ? r.fulfill({ contentType: "text/javascript", body: readFileSync(f, "utf8") }) : r.continue();
    });
  page.on("pageerror", (e) => console.error(port, "error:", e.message));
  page.on("console", (m) => m.type() === "warning" && !/GL Driver|GPU stall/.test(m.text()) && console.error(port, "aviso:", m.text().slice(0, 200)));
  // Sin dibujar ni compilar: acá sólo importa lo que se arma, y con SwiftShader un cuadro es más de un segundo.
  await page.addInitScript(() => {
    let R;
    Object.defineProperty(globalThis, "__renderer", {
      configurable: true,
      get: () => R,
      set(r) {
        R = r;
        r.render = () => {};
        r.compileAsync = async () => {};
      },
    });
  });
  await page.route(/ign\.gob\.ar/, (r) => r.abort());
  await page.goto(`http://localhost:${port}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14.5`, { timeout: 120000 });
  await page.waitForFunction(() => document.querySelector("#coords")?.textContent, undefined, { timeout: 400000 });
  const settle = () => page.waitForFunction(() => globalThis.__world && !globalThis.__world.pending.size, undefined, { timeout: 400000, polling: 1000 });
  await settle();
  await page.waitForTimeout(8000);
  const first = await page.evaluate(() => [...globalThis.__world.tiles.keys()]);
  await page.evaluate((d) => (globalThis.__world.stream(globalThis.__car.x + d, globalThis.__car.z), 0), +paso);
  await page.waitForTimeout(3000);
  await settle();
  await page.waitForTimeout(12000); // campo.js, en otro cuadro
  const out = await page.evaluate(async () => {
    const hex = async (list) => {
      let n = 0;
      for (const x of list) n += x.byteLength;
      const all = new Uint8Array(n);
      let p = 0;
      for (const x of list) (all.set(new Uint8Array(x.buffer, x.byteOffset, x.byteLength), p), (p += x.byteLength));
      return [...new Uint8Array(await crypto.subtle.digest("SHA-1", all))].slice(0, 6).map((v) => v.toString(16).padStart(2, "0")).join("");
    };
    const out = {};
    for (const [key, t] of globalThis.__world.tiles) {
      const skip = new Set();
      for (const c of t.barrio?.cells.values() || []) c.mesh?.traverse((o) => skip.add(o));
      for (const c of t.neighborhood?.cells.values() || []) for (const m of [...c.meshes, c.detail]) m?.traverse((o) => skip.add(o));
      const arrays = [];
      const parts = [];
      let meshes = 0;
      t.group.traverse((o) => {
        if (!o.geometry || skip.has(o)) return;
        // Las luces de los semáforos cambian con el reloj del juego.
        if (o.isInstancedMesh && o.material.type === "MeshBasicMaterial" && o.geometry.attributes.position.count === 4) return;
        meshes++;
        const from = arrays.length;
        for (const n of Object.keys(o.geometry.attributes).sort()) arrays.push(o.geometry.attributes[n].array);
        if (o.geometry.index) arrays.push(o.geometry.index.array);
        if (o.instanceMatrix) arrays.push(o.instanceMatrix.array);
        if (o.instanceColor) arrays.push(o.instanceColor.array);
        parts.push([o, from, arrays.length]);
      });
      // Y las alturas, las casas y las calles (lo que usan el auto y las celdas).
      const h = new Float64Array(10000);
      for (let k = 0; k < h.length; k++) h[k] = t.height(t.X + (k % 100) * 20.3, t.Z + Math.floor(k / 100) * 20.7);
      const text = new TextEncoder().encode(
        JSON.stringify([
          (t.neighborhood?.data || []).map((q) => [q.x, q.z, q.h, q.base, q.vertices, q.shop, q.gated, q.quinta]),
          t.roads.map((r) => [...r, r.name, r.start, r.end, r.lanes, r.paving, r.base, r.walk, r.curb, r.quinta, r.density]),
          t.outlines, t.signals.length, t.spots, t.lamps, [...t.posts.keys()],
        ]),
      );
      // Malla por malla, para ubicar la que cambia.
      const list = [];
      for (const [o, from, to] of parts)
        list.push([await hex(arrays.slice(from, to)), o.count ?? "", o.geometry.attributes.position.count, o.material.type, o.material.map ? "mapa" : "", o.parent.name].join(" "));
      out[key] = { list, mallas: meshes, bytes: arrays.reduce((n, x) => n + x.byteLength, 0), escena: await hex(arrays), alturas: await hex([h]), datos: await hex([text]) };
    }
    return out;
  });
  await page.close();
  for (const k of Object.keys(out)) out[k].etapa = first.includes(k) ? "viaje" : "andando";
  return out;
}
const A = await run(a, process.env.ANTES),
  B = await run(b, process.env.ANTES_B);
let bad = 0;
for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
  const la = A[k]?.list || [],
    lb = B[k]?.list || [];
  delete A[k]?.list;
  delete B[k]?.list;
  const same = JSON.stringify(A[k]) === JSON.stringify(B[k]);
  if (!same) bad++;
  console.log(k, same ? "IGUAL" : "DISTINTA", JSON.stringify(A[k]), same ? "" : JSON.stringify(B[k]));
  const other = la.map((x, n) => [x, lb[n]]).filter(([x, y]) => x !== y);
  for (const [x, y] of other.slice(0, 8)) console.log("    ", x, "|", y);
  if (other.length > 8) console.log("     y", other.length - 8, "más");
}
console.log(bad ? bad + " distintas" : "todas iguales");
await browser.close();
process.exitCode = bad ? 1 : 0;
