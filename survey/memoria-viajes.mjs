// Memoria al viajar: cinco viajes seguidos (Escobar → Córdoba → Bariloche → Obelisco → Escobar) en la
// misma página y, después de cada uno (con un rato quieto para que se armen las celdas), las
// geometrías y texturas vivas de three (renderer.info.memory), los programas, el heap de JS y los `World`
// vivos (`mundos`, tiene que dar 1). Si
// algo no se libera al destruir el mundo viejo (dispose), los números de la segunda visita a Escobar
// salen bastante más altos que los de la primera.
// Uso (servidor sin recarga, survey/vite-medir.config.mjs): node survey/memoria-viajes.mjs [puerto=5197] [segundos=20]
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";

const port = process.argv[2] || 5197,
  wait = (+process.argv[3] || 20) * 1000;
const PLACES = {
  escobar: ["Escobar", "-34.3489646,-58.7904623"],
  cordoba: ["Córdoba", "-31.4189363,-64.1935255"],
  bariloche: ["Bariloche", "-41.132,-71.31"],
  obelisco: ["Obelisco", "-34.603709,-58.381627"],
  mardelplata: ["Mar del Plata", "-38.0055,-57.5426"],
  comodoro: ["Comodoro Rivadavia", "-45.8641,-67.4966"],
};
// RUTA=escobar,cordoba,escobar,cordoba: otro recorrido (ida y vuelta: si el heap sigue subiendo en
// cada vuelta es una pérdida; si se queda, son cachés).
const STOPS = (process.env.RUTA || "escobar,cordoba,bariloche,obelisco,escobar").split(",").map((k) => PLACES[k]);
const browser = await chromium.launch({
  headless: false,
  args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-precise-memory-info", "--js-flags=--expose-gc"],
});
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
p.on("pageerror", (e) => console.error("error:", e.message));
// `World` vivos (CDP Runtime.queryObjects por prototipo, después de gc()): tiene que dar 1; si da más,
// algo retiene el mundo viejo (README, "Rendimiento": "el mundo viejo no se soltaba").
const cdp = await p.context().newCDPSession(p);
async function worlds() {
  const { result } = await cdp.send("Runtime.evaluate", { expression: "globalThis.__world.constructor.prototype" });
  const { objects } = await cdp.send("Runtime.queryObjects", { prototypeObjectId: result.objectId });
  const { result: n } = await cdp.send("Runtime.callFunctionOn", {
    objectId: objects.objectId,
    functionDeclaration: "function () { return this.length; }",
    returnByValue: true,
  });
  await cdp.send("Runtime.releaseObject", { objectId: objects.objectId });
  await cdp.send("Runtime.releaseObject", { objectId: result.objectId });
  return n.value;
}
const [lat, lon] = STOPS[0][1].split(",");
await p.goto(`http://localhost:${port}/?lat=${lat}&lon=${lon}&calidad=alta`);
await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 180000 });
const rows = [];
for (let i = 0; i < STOPS.length; i++) {
  const [name, ll] = STOPS[i];
  if (i) {
    await p.evaluate((ll) => {
      globalThis.__oldWorld = globalThis.__world;
      document.getElementById("point").value = ll;
      document.getElementById("go").click();
    }, ll);
    await p.waitForFunction(() => globalThis.__world && globalThis.__world !== globalThis.__oldWorld, undefined, {
      timeout: 240000,
    });
    await p.evaluate(() => delete globalThis.__oldWorld);
  }
  await p.waitForTimeout(wait);
  const m = await p.evaluate(() => {
    globalThis.gc?.();
    const r = globalThis.__renderer.info;
    let meshes = 0;
    globalThis.__scene.traverse((o) => o.isMesh && meshes++);
    return {
      geometrias: r.memory.geometries,
      texturas: r.memory.textures,
      programas: r.programs?.length,
      mallas: meshes,
      heapMB: Math.round((performance.memory?.usedJSHeapSize || 0) / 1048576),
    };
  });
  rows.push({ lugar: name, ...m, mundos: await worlds() });
  console.log(JSON.stringify(rows.at(-1)));
}
await browser.close();
