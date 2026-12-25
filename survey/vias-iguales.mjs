// Las vías (rail.js) y los semáforos, carteles y sendas (signals.js) con los datos de teselas de verdad: la versión de ahora contra otra (VIEJA: carpeta con
// rail-abs.js y signals-abs.js, con sus import desde la raíz), byte a byte, con lo que va a los lotes del suelo, y cuánto dura el paso más largo.
//    GPU=1 TURNOS_GPU=5 VIEJA=survey/cache/.../vias-antes node survey/vias-iguales.mjs lat,lon ...
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const { PUERTO = 5197, VIEJA } = process.env, b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of process.argv.slice(2)) {
  const [lat, lon] = l.split(","), p = await b.newPage({ viewport: { width: 640, height: 360 } });
  p.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 200)));
  try {
    // Se guarda lo que world.js les pasa, sin tocar el juego. Lo que sale se compara después, con la tesela ya armada: las dos versiones ven lo mismo.
    for (const [archivo, marca, guarda] of [
      ["rail", /export function\* railwaySteps\((.*)\) \{/, "railwaySteps"],
      ["signals", /export function\* furnitureSteps\((.*)\) \{/, "furnitureSteps"],
    ])
      await p.route(new RegExp(`/src/calles/${archivo}\\.js`), async (r) => {
        const q = await r.fetch(), t = await q.text();
        if (!marca.test(t)) throw Error("no está " + guarda);
        await r.fulfill({ response: q, body: t.replace(marca, (todo) => todo + ` ((globalThis.__vias ||= {}).${archivo} ||= []).push([...arguments]);`) });
      });
    await p.goto(`http://localhost:${PUERTO}/?lat=${lat}&lon=${lon}&calidad=alta&hora=14&policia=0`, { waitUntil: "commit", timeout: 90000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car, undefined, { timeout: 280000, polling: 200 });
    await p.waitForTimeout(12000);
    console.log(l, JSON.stringify(await p.evaluate(async (VIEJA) => {
      const G = __world.scene.constructor, sale = {};
      const huella = (cosas) => {
        let h = 2166136261, n = 0, malos = 0;
        const bytes = (u) => { for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619); n += u.length; };
        const texto = (o) => bytes(new TextEncoder().encode(JSON.stringify(o, (k, v) => (typeof v === "number" && !Number.isFinite(v) ? (malos++, String(v)) : v?.isMaterial ? v.type + v.name : v)) ?? "nada"));
        const { group, lotes, vuelve } = cosas;
        let mallas = 0;
        group.traverse((m) => {
          if (!m.isMesh) return;
          mallas++;
          for (const k of Object.keys(m.geometry.attributes).sort()) { const a = m.geometry.attributes[k].array; bytes(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); }
          if (m.geometry.index) { const a = m.geometry.index.array; bytes(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); }
          if (m.isInstancedMesh) { const a = m.instanceMatrix.array; bytes(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); }
          texto([m.renderOrder, m.castShadow, m.receiveShadow, m.count ?? 0, m.frustumCulled, m.material.type, m.material.color?.getHex(), m.position.toArray()]);
        });
        texto(lotes), texto(vuelve);
        return { h: h >>> 0, mallas, bytes: n, aLotes: Object.fromEntries(Object.entries(lotes).map(([k, v]) => [k, v.length])), "números que no son": malos };
      };
      const lote = (dónde) => new Proxy({}, { get: (_, que) => (...a) => void dónde.push([que, a]) });
      for (const [archivo, entera, pasos, arma] of [
        ["rail", "railways", "railwaySteps", ([o]) => { const group = new G(), lotes = { batch: [], balasto: [] }; return { group, lotes, args: [{ ...o, group, batch: lote(lotes.batch), balasto: o.balasto && lote(lotes.balasto) }] }; }],
        ["signals", "streetFurniture", "furnitureSteps", (a) => { const group = new G(), lotes = { lines: [] }; return { group, lotes, args: [a[0], a[1], a[2], group, lote(lotes.lines), ...a.slice(5)] }; }],
      ]) {
        const nueva = await import(`/src/calles/${archivo}.js`), vieja = await import(`/${VIEJA}/${archivo}-abs.js`), r = (sale[archivo] = { teselas: 0, iguales: 0, distintas: [], hay: [], "paso más largo, ms": 0, "la más cara entera, ms": 0 });
        for (const a of [...(__vias?.[archivo] || [])]) {
          const una = (f) => { const c = arma(a), v = f(...c.args); v.update?.(7); return huella({ ...c, vuelve: v }); };
          const x = una(vieja[entera]), y = una(nueva[entera]);
          r.teselas++;
          JSON.stringify(x) === JSON.stringify(y) ? r.iguales++ : r.distintas.push([x, y]);
          r.hay.push(y);
          const g = nueva[pasos](...arma(a).args);
          let todo = 0;
          for (let fin = false; !fin; ) { const t = performance.now(); fin = g.next().done; const d = performance.now() - t; (todo += d), (r["paso más largo, ms"] = Math.max(r["paso más largo, ms"], d)); }
          r["la más cara entera, ms"] = Math.max(r["la más cara entera, ms"], todo);
        }
      }
      return sale;
    }, VIEJA), null, 1).replace(/\n\s+(?=["}\d])/g, " "));
  } catch (e) { console.log(l, "FALLÓ", e.message.slice(0, 300)); }
  await p.close();
}
await b.close();
