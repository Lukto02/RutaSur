// Arma public/gba/*.json (gba-indice.js) para los cuadrados de 5° que tocan la Argentina. Sin placa ni navegador, ~2 min.
//   node survey/gba-indice.mjs [archivo.parquet]
import { mkdirSync, writeFileSync } from "node:fs";
import { asyncBufferFromUrl, parquetMetadataAsync } from "hyparquet";
import { base, fileName } from "../src/mapa/gba.js";
import { shrink } from "../src/mapa/gba-indice.js";

const dir = new URL("../public/gba/", import.meta.url);
mkdirSync(dir, { recursive: true });
const names = process.argv[2] ? [process.argv[2]] : [];
if (!names.length) for (let lon = -74; lon < -50; lon += 5) for (let lat = -21; lat > -60; lat -= 5) names.push(fileName(lon, lat));
await Promise.all(
  names.map(async (name) => {
    try {
      const file = await asyncBufferFromUrl({ url: base + name }),
        text = JSON.stringify(shrink(await parquetMetadataAsync(file), file.byteLength));
      writeFileSync(new URL(name.replace(".parquet", ".json"), dir), text);
      console.log(name, Math.round(text.length / 1024) + " KB");
    } catch (e) {
      console.log(name, "no:", e.message.slice(0, 80));
    }
  }),
);
