import { chromium } from "playwright";
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { parsePhoto } from "../src/fotos/panorama-geometry.js";
const output = "public/masks.json";
const file = existsSync(output)
  ? JSON.parse(readFileSync(output))
  : {
      license: "CC-BY-SA-4.0",
      source:
        "Panoramax · etiquetas de segmentación derivadas de las vistas SD",
      items: {},
    };
const b = await chromium.launch();
try {
  const tab = await b.newPage();
  await tab.goto("http://localhost:5194/package.json");
  if (existsSync("survey/cache/seg.onnx"))
    await tab.route(
      "https://huggingface.co/Xenova/segformer-b0-finetuned-cityscapes-1024-1024/resolve/**",
      (r) =>
        r.fulfill({
          path: "survey/cache/seg.onnx",
          headers: { "Access-Control-Allow-Origin": "*" },
        }),
    );
  for (const [lat, lon] of [
    [-34.349974, -58.791524],
    [-32.9452721, -60.6374851],
    [-34.3536932, -58.7953486],
    [-34.349607, -58.79117],
  ]) {
    const dx = 0.00098 / Math.cos((lat * Math.PI) / 180);
    const r = await fetch(
      "https://api.panoramax.xyz/api/search?bbox=" +
        [lon - dx, lat - 0.00098, lon + dx, lat + 0.00098]
          .map((v) => v.toFixed(6))
          .join(",") +
        "&limit=40",
    );
    const data = await r.json();
    for (const f of data.features) {
      const p = parsePhoto(f);
      if (!p || file.items[p.id]) continue;
      try {
        const runs = await tab.evaluate(async (url) => {
          const { segment } = await import("/src/fotos/segments-client.js");
          const response = await fetch(url, {
            signal: AbortSignal.timeout(10000),
          });
          const { labels, image } = await segment(await response.blob());
          image.close();
          let out = [],
            last = -1;
          for (const label of labels) {
            if (last === label) out[out.length - 1]++;
            else out.push(label, 1);
            last = label;
          }
          return out;
        }, p.url);
        file.items[p.id] = { author: p.author, collection: p.collection, runs };
      } catch (e) {
        console.warn(String(e).slice(0, 115));
      }
    }
    console.log(lat, Object.keys(file.items).length);
    writeFileSync(output, JSON.stringify(file));
  }
} finally {
  await b.close();
}
