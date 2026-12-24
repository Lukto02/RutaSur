// Alturas del mundo (World.height) en una grilla alrededor del punto de partida, para comparar
// antes y después de un cambio que no tendría que mover el suelo (rendimiento, tanda 5: relieve.js
// partido en pasos). Sin ventana; espera a que no quede ninguna tesela cargándose.
//   node survey/alturas-grilla.mjs [puerto=5197] salida.json [lugares=copina,cosquin,escobar]
//   node survey/alturas-grilla.mjs --comparar antes.json despues.json
import { readFileSync, writeFileSync } from "node:fs";

if (process.argv[2] === "--comparar") {
  const a = JSON.parse(readFileSync(process.argv[3], "utf8")),
    b = JSON.parse(readFileSync(process.argv[4], "utf8"));
  for (const lugar of Object.keys(a)) {
    const A = a[lugar],
      B = b[lugar];
    if (!B) {
      console.log(lugar, "falta en el segundo");
      continue;
    }
    let iguales = 0,
      distintos = 0,
      sinDato = 0,
      peor = 0;
    for (let k = 0; k < A.h.length; k++) {
      // Sólo donde las dos corridas tenían la tesela cargada.
      if (A.h[k] === null || B.h[k] === null) {
        sinDato++;
        continue;
      }
      if (A.h[k] === B.h[k]) iguales++;
      else {
        distintos++;
        peor = Math.max(peor, Math.abs(A.h[k] - B.h[k]));
      }
    }
    console.log(lugar, { iguales, distintos, sinDato, peorDif: peor });
  }
  process.exit(0);
}

const { chromium } = await import("playwright");
const port = process.argv[2] || 5197,
  out = process.argv[3] || "alturas.json";
const PLACES = {
  copina: "-31.564239,-64.700257",
  cosquin: "-31.2451,-64.4656",
  escobar: "-34.3489646,-58.7904623",
};
const list = (process.argv[4] || "copina,cosquin,escobar").split(",");
const browser = await chromium.launch({ headless: true, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const res = {};
for (const name of list) {
  const p = await browser.newPage({ viewport: { width: 640, height: 360 } });
  p.on("pageerror", (e) => console.error("error:", e.message));
  const [lat, lon] = PLACES[name].split(",");
  const t0 = Date.now();
  await p.goto(`http://localhost:${port}/?lat=${lat}&lon=${lon}`, { timeout: 180000 });
  await p.waitForFunction(() => globalThis.__world?.tiles?.size, undefined, { timeout: 600000, polling: 1000 });
  // Quieto hasta que no quede nada cargándose durante 5 s seguidos.
  await p.waitForFunction(
    () => {
      const w = globalThis.__world;
      if (w.pending.size) globalThis.__quieto = performance.now();
      globalThis.__quieto ??= performance.now();
      return performance.now() - globalThis.__quieto > 5000;
    },
    undefined,
    { timeout: 600000, polling: 500 },
  );
  res[name] = await p.evaluate(() => {
    const w = globalThis.__world,
      h = [];
    for (let b = -60; b <= 60; b++)
      for (let a = -60; a <= 60; a++) {
        const x = a * 25,
          z = b * 25;
        h.push(w.tile(x, z) ? w.height(x, z) : null);
      }
    // La malla del suelo no se compara acá (no tiene nombre y lo demás de la tesela cambia con el momento en
    // que llega la ortofoto): para eso, relieve.js `mesh` contra `meshSteps` con las teselas exportadas.
    return { h, teselas: w.tiles.size };
  });
  console.log(name, "listo en", Math.round((Date.now() - t0) / 1000), "s,", res[name].teselas, "teselas");
  await p.close();
}
writeFileSync(out, JSON.stringify(res));
await browser.close();
