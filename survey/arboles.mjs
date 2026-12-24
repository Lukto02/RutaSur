// Árboles que detecta el worker de la ortofoto en cada tesela, sin casas ni calles (para comparar
// cambios de los umbrales de copa). node survey/arboles.mjs lista.txt; cada línea: nombre i j (z14).
// Necesita el servidor de desarrollo en http://localhost:5194.
import { chromium } from "file:///C:/Users/lzarecki/Documents/MotoSim/RutaSur/node_modules/playwright/index.mjs";
import { readFileSync } from "node:fs";
const list = readFileSync(process.argv[2], "utf8").trim().split("\n").map((l) => l.split(" "));
const browser = await chromium.launch();
const p = await browser.newPage();
await p.goto("http://localhost:5194/src/mapa/ortho.js");
for (const [name, i, j] of list) {
  const n = await p.evaluate(async ([i, j]) => {
    const { requestOrtho } = await import("/src/mapa/ortho.js");
    const o = requestOrtho(+i, +j, null);
    if (!o) return null;
    const res = await o.analyze([], [], 1000, 0, 0);
    return res?.trees.length;
  }, [i, j]);
  console.log(name, n);
}
await browser.close();
