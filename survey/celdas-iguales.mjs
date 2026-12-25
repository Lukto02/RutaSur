// Con las celdas de verdad de un lugar: ¿armada de a poco queda igual que de una vez? Casas (suburb.js) y veredas (barrio.js), byte a byte.
//   GPU=1 node survey/celdas-iguales.mjs lat,lon ...
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const { PUERTO = 5197 } = process.env, b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of process.argv.slice(2)) {
  const [lat, lon] = l.split(","), p = await b.newPage({ viewport: { width: 640, height: 360 } });
  try {
    await p.goto(`http://localhost:${PUERTO}/?lat=${lat}&lon=${lon}&calidad=alta&hora=14&policia=0&trafico=0`, { waitUntil: "commit", timeout: 90000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.neighborhood && document.querySelector("#coords")?.textContent, undefined, { timeout: 280000, polling: 300 });
    await p.waitForTimeout(8000);
    console.log(l, await p.evaluate(() => {
      const T = __world.tile(0, 0), suma = (h, a) => { for (let i = 0; i < a.length; i++) h = Math.imul(h ^ Math.round(a[i] * 1000), 16777619); return h >>> 0; };
      const malla = (m) => [m.name, m.material.uuid, m.castShadow, m.count ?? 0, m.instanceMatrix ? suma(1, m.instanceMatrix.array) : 0, ...Object.entries(m.geometry.attributes).map(([n, a]) => n + a.count + ":" + suma(7, a.array))].join();
      const orden = (L) => (L || []).map((e) => (Array.isArray(e) ? suma(3, e.filter((v) => typeof v === "number")) : JSON.stringify(e)?.length));
      const cuenta = (que, lista, arma, huella) => {
        let n = 0, dif = [], control = 0, pasos = 0;
        for (const c of lista) {
          const G = que.group, real = G.add; G.add = () => G; // nada de esto va a la escena
          try {
            // Armar deja anotado algo en cada casa (el local, el frente): la segunda vez puede salir distinta con el mismo código. Se compara contra la
            // segunda, y `control` dice en cuántas la segunda ya no era como la primera.
            const copia = () => ({ ...c, obra: null, mesh: null, meshes: [], edges: [], autos: null, baldios: undefined, rejas: undefined }), antes = copia(), una = copia(), poco = copia(); // cada una con sus listas
            que.build(antes), que.build(una);
            if (huella(antes) !== huella(una)) control++;
            while (!que.sigue(poco, 0)) pasos++;
            if (huella(una) !== huella(poco)) dif.push(n);
            n++;
          } finally { G.add = real; }
        }
        return `${n} celdas, ${pasos} cortes, distintas ${dif.length} (de una vez, dos veces: ${control})`;
      };
      const B = T.barrio, N = T.neighborhood;
      return { veredas: B ? cuenta(B, [...B.cells.values()].slice(0, 60), 0, (c) => JSON.stringify([c.mesh.children.map(malla), orden(c.edges), c.baldios])) : "no hay", casas: cuenta(N, [...N.cells.values()].filter((c) => c.houses.length).slice(0, 60), 0, (c) => JSON.stringify([c.meshes.map(malla), orden(c.edges), c.baldios, orden(c.rejas)])) };
    }));
  } catch (e) { console.log(l, "FALLÓ", e.message.slice(0, 300)); }
  await p.close();
}
await b.close();
process.exit();
