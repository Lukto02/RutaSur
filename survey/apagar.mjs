// La misma vista apagando cosas de a una, para ver quién pinta algo raro.  node survey/apagar.mjs lat,lon carpeta [x,y,ancho,alto]  (1100x640; el recorte sale agrandado)
import { chromium } from "playwright";
import fs from "node:fs";
const [q, dir, rec = "0,0,1100,640"] = process.argv.slice(2), [lat, lon] = q.split(","), [x, y, width, height] = rec.split(",").map(Number);
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1100, height: 640 } });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=alta&policia=0&trafico=0&hora=10`, { waitUntil: "commit" });
await p.waitForFunction(() => !!(globalThis.__world && !__world.pending.size && document.querySelector("#coords")?.textContent), undefined, { timeout: 90000 }).catch(() => {});
await p.waitForTimeout(12000);
await p.addStyleTag({ content: "body *:not(canvas):not(:has(canvas)){visibility:hidden!important}" });
const foto = async (n) => { await p.waitForTimeout(1500); await p.screenshot({ path: `${dir}/${n}.jpg`, type: "jpeg", quality: 92, clip: { x, y, width, height } }); };
await foto("0-normal");
const con = async (n, si, no) => { await p.evaluate(si); await foto(n); await p.evaluate(no); };
await con("1-sin-instancias", () => { globalThis.q = []; __scene.traverse((o) => o.isInstancedMesh && o.visible && (q.push(o), (o.visible = false))); }, () => q.forEach((o) => (o.visible = true)));
await con("2-sin-auto", () => { __coche.visible = false; }, () => { __coche.visible = true; });
await con("3-sin-transparentes", () => { globalThis.q = []; __scene.traverse((o) => o.isMesh && o.visible && [].concat(o.material).some((m) => m.transparent) && (q.push(o), (o.visible = false))); }, () => q.forEach((o) => (o.visible = true)));
await con("4-sin-sombras", () => { globalThis.q = []; __scene.traverse((o) => o.isMesh && o.receiveShadow && (q.push(o), (o.receiveShadow = false), [].concat(o.material).forEach((m) => (m.needsUpdate = true)))); }, () => q.forEach((o) => ((o.receiveShadow = true), [].concat(o.material).forEach((m) => (m.needsUpdate = true)))));
await con("5-suelo-solo", () => { globalThis.q = []; __scene.traverse((o) => o.isMesh && o.visible && !/^suelo/.test([].concat(o.material)[0].customProgramCacheKey?.() || "") && (q.push(o), (o.visible = false))); }, () => q.forEach((o) => (o.visible = true)));
await b.close();
