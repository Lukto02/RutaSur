// Compara foto y juego con la misma segmentación (segformer Cityscapes del juego): qué parte de la
// imagen es cielo, edificio, vegetación, calle, vereda, pasto/tierra y vehículos en cada una. Sirve
// para ver sesgos generales en muchos lugares a la vez (más árboles que en la foto, edificios más
// bajos, menos autos...). Usa las capturas de survey/comparar.mjs (foto arriba, juego abajo).
// Uso: node survey/segcomparar.mjs e20b e22b b16c ...   (nombres de survey/cache/comparar/, o rutas de .jpg)
// Con MASCARAS=1 guarda las máscaras en colores (<nombre>-seg-foto.png y -seg-juego.png).
// Necesita el servidor de desarrollo en http://localhost:5197 (PUERTO).
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";

const names = process.argv.slice(2);
const CLASSES = {
  cielo: [10],
  edificio: [2, 3],
  vegetación: [8],
  "pasto/tierra": [9],
  calle: [0],
  vereda: [1],
  cerco: [4],
  postes: [5, 6, 7],
  vehículos: [13, 14, 15, 16, 17, 18],
  personas: [11, 12],
};
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
await page.goto(`http://localhost:${process.env.PUERTO || 5197}/package.json`);
const totals = {};
let count = 0;
for (const name of names) {
  const b64 = readFileSync(name.includes("/") ? name : `survey/cache/comparar/${name}.jpg`).toString("base64");
  const result = await page.evaluate(
    async ({ b64, CLASSES }) => {
      const { segment } = await import("/src/fotos/segments-client.js");
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const both = await createImageBitmap(new Blob([bytes], { type: "image/jpeg" }));
      const half = (both.height - 4) / 2;
      const out = {};
      for (const [part, y0] of [
        ["foto", 0],
        ["juego", half + 4],
      ]) {
        // La segmentación toma la franja del 20 al 80 % de una panorámica 2:1: la vista va en el
        // medio de esa franja, con gris alrededor, y se cuentan sólo sus columnas.
        const H = 1100,
          W = 2200,
          band = H * 0.6,
          w = (both.width * band) / half;
        const cv = new OffscreenCanvas(W, H),
          ctx = cv.getContext("2d");
        ctx.fillStyle = "#808080";
        ctx.fillRect(0, 0, W, H);
        ctx.drawImage(both, 0, y0, both.width, half, (W - w) / 2, H * 0.2, w, band);
        const { labels, image } = await segment(await cv.convertToBlob({ type: "image/jpeg", quality: 0.92 }));
        image.close();
        const c0 = Math.ceil(((W - w) / 2 / W) * 160),
          c1 = Math.floor(((W + w) / 2 / W) * 160);
        // Máscara en colores (sólo la vista) para revisar a ojo con --mascaras.
        const pal = [[128,64,128],[244,35,232],[70,70,70],[102,102,156],[190,153,153],[153,153,153],[250,170,30],[220,220,0],[107,142,35],[152,251,152],[70,130,180],[220,20,60],[255,0,0],[0,0,142],[0,0,70],[0,60,100],[0,80,100],[0,0,230],[119,11,32]];
        const mc = new OffscreenCanvas(c1 - c0, 48),
          mx = mc.getContext("2d"),
          md = mx.createImageData(c1 - c0, 48);
        for (let y = 0; y < 48; y++)
          for (let x = c0; x < c1; x++) {
            const o = 4 * (y * (c1 - c0) + x - c0),
              c = pal[labels[y * 160 + x]] || [0, 0, 0];
            md.data.set([...c, 255], o);
          }
        mx.putImageData(md, 0, 0);
        const mb = new Uint8Array(await (await mc.convertToBlob({ type: "image/png" })).arrayBuffer());
        let bin = "";
        for (const v of mb) bin += String.fromCharCode(v);
        out[part + "Mask"] = btoa(bin);
        const frac = {};
        let n = 0;
        for (let y = 0; y < 48; y++)
          for (let x = c0; x < c1; x++) {
            n++;
            const l = labels[y * 160 + x];
            for (const [k, list] of Object.entries(CLASSES)) if (list.includes(l)) frac[k] = (frac[k] || 0) + 1;
          }
        for (const k of Object.keys(CLASSES)) frac[k] = (frac[k] || 0) / n;
        out[part] = frac;
      }
      both.close();
      return out;
    },
    { b64, CLASSES },
  );
  count++;
  if (process.env.MASCARAS)
    for (const part of ["foto", "juego"])
      writeFileSync(`survey/cache/comparar/${name}-seg-${part}.png`, Buffer.from(result[part + "Mask"], "base64"));
  const row = Object.keys(CLASSES)
    .map((k) => {
      const f = result.foto[k],
        j = result.juego[k];
      totals[k] ??= [0, 0];
      totals[k][0] += f;
      totals[k][1] += j;
      return `${k} ${(100 * f).toFixed(0)}/${(100 * j).toFixed(0)}`;
    })
    .join(" · ");
  console.log(name.padEnd(8), row);
}
if (count > 1)
  console.log(
    "PROMEDIO",
    Object.entries(totals)
      .map(([k, [f, j]]) => `${k} ${((100 * f) / count).toFixed(1)}/${((100 * j) / count).toFixed(1)}`)
      .join(" · "),
  );
await browser.close();
