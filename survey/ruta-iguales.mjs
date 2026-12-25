// Lo que rodea las rutas (roadside.js) con los datos de teselas de verdad: la versión de ahora contra otra (VIEJA, ruta de un roadside.js guardado),
// byte a byte, y cuánto dura el paso más largo. La vieja tiene que traer sus import con ruta desde la raíz (/src/...).
//    GPU=1 TURNOS_GPU=5 VIEJA=survey/cache/.../roadside-abs.js node survey/ruta-iguales.mjs lat,lon ...
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const { PUERTO = 5197, VIEJA } = process.env, b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of process.argv.slice(2)) {
  const [lat, lon] = l.split(","), p = await b.newPage({ viewport: { width: 640, height: 360 } });
  p.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 200)));
  try {
    // Se guarda lo que world.js le pasa, sin tocar el juego.
    await p.route(/\/src\/rutas\/roadside\.js/, async (r) => {
      const q = await r.fetch(), t = await q.text(), marca = "export function* roadsideSteps(o) {";
      if (!t.includes(marca)) throw Error("no está roadsideSteps");
      await r.fulfill({ response: q, body: t.replace(marca, marca + " (globalThis.__rutas ||= []).push(o);") });
    });
    await p.goto(`http://localhost:${PUERTO}/?lat=${lat}&lon=${lon}&calidad=alta&hora=14&policia=0`, { waitUntil: "commit", timeout: 90000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car, undefined, { timeout: 280000, polling: 200 });
    await p.waitForTimeout(12000);
    console.log(l, await p.evaluate(async (VIEJA) => {
      const nueva = await import("/src/rutas/roadside.js"), vieja = await import("/" + VIEJA), G = __world.scene.constructor;
      const huella = (g, out) => {
        let h = 2166136261;
        const bytes = (a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619); };
        let mallas = 0, vertices = 0;
        g.traverse((m) => {
          if (!m.isMesh) return;
          mallas++, (vertices += m.geometry.attributes.position.count);
          for (const k of Object.keys(m.geometry.attributes).sort()) bytes(m.geometry.attributes[k].array);
          if (m.geometry.index) bytes(m.geometry.index.array);
          if (m.isInstancedMesh) bytes(m.instanceMatrix.array);
          bytes(new TextEncoder().encode([m.renderOrder, m.castShadow, m.count ?? 0, JSON.stringify(m.userData.far ?? null)].join()));
        });
        const choques = [];
        out?.obstacles(0, 0, 1e4, choques);
        bytes(new Float64Array(choques.flat().filter(Number.isFinite)));
        return [h >>> 0, mallas, vertices, choques.length].join("/");
      };
      const largos = [];
      let iguales = 0, distintas = [], peor = 0, total = 0, vertices = 0;
      const lista = [...__rutas];
      for (const o of lista) {
        const una = (f) => { const group = new G(), out = f({ ...o, group }); return huella(group, out); };
        const a = una(vieja.roadside), c = una(nueva.roadside);
        a === c ? iguales++ : distintas.push([a, c]);
        vertices += +c.split("/")[2];
        const pasos = nueva.roadsideSteps({ ...o, group: new G() }), dura = [];
        for (let fin = false; !fin; ) { const t = performance.now(); fin = pasos.next().done; const d = performance.now() - t; (total += d), (peor = Math.max(peor, d)); dura.push(d); }
        largos.push(dura.map((d, k) => [d, k]).sort((x, y) => y[0] - x[0]).slice(0, 5).map(([d, k]) => `${k + 1}º de ${dura.length}: ${d.toFixed(0)}`).join(" · "));
      }
      return { largos, teselas: lista.length, iguales, distintas, vertices, "paso más largo, ms": +peor.toFixed(1), "ms por tesela": +(total / lista.length).toFixed(1) };
    }, VIEJA));
  } catch (e) { console.log(l, "FALLÓ", e.message.slice(0, 300)); }
  await p.close();
}
await b.close();
