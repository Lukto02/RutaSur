// Las calles tal como las recibe district.worker.js, para probarlo en node.   node survey/calles-centro.mjs salida.json lat lon
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
const [out, lat, lon] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 320, height: 200 } });
await p.addInitScript(() => {
  globalThis.__calles = []; globalThis.__lotes = [];
  const post = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function (m, t) {
    if (m?.roads && Object.keys(m).length === 1 && m.roads instanceof Float32Array) __calles.push([...m.roads]);
    if (m?.terrenos) __lotes.push([...m.terrenos]);
    return post.call(this, m, t);
  };
});
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent, undefined, { timeout: 150000 });
await p.waitForTimeout(6000);
const r = await p.evaluate(() => ({ calles: __calles, lotes: __lotes }));
writeFileSync(out, JSON.stringify(r));
console.log(r.calles.map((c) => c.length / 5).join(" "), "lotes", r.lotes.length);
await b.close();
