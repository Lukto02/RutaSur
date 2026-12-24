// Las motos de una cuadra del centro, cerca y a la distancia del cambio, enteras y reducidas; cuenta triángulos.  GPU=1 node survey/motos-lejos.mjs salida
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [sale] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1200, height: 700 } });
p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 200)));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=-34.6048&lon=-58.3813&rumbo=0&calidad=alta&hora=14&policia=0&trafico=0`, { waitUntil: "commit" });
await p.waitForFunction(() => globalThis.__world && document.querySelector("#coords")?.textContent && !__world.pending.size, undefined, { timeout: 60000 }).catch(() => {});
await p.waitForTimeout(4000);
console.log(JSON.stringify(await p.evaluate(async () => {
  globalThis.requestAnimationFrame = () => 0; await new Promise((r) => setTimeout(r, 300));
  const { loadedMotos } = await import("/src/vehiculos/motos.js"), T = await import("/node_modules/.vite/deps/three.js"), tipos = [...loadedMotos.values()].filter((m) => m.lejos);
  const S = new T.Scene(), M = new T.Matrix4(); S.background = new T.Color(0x9fb4c4); S.add(new T.HemisphereLight(0xffffff, 0x666655, 2), new T.DirectionalLight(0xffffff, 2.5).translateX(3).translateZ(2));
  const R = __renderer, C = new T.PerspectiveCamera(22, 1200 / 700, 0.1, 100); R.setRenderTarget(null); R.setScissorTest(true); C.position.set(0, 1.6, 16); C.lookAt(0, 0.6, 0);
  tipos.forEach((m, i) => [m.full, m.lejos].forEach((g, k) => { const q = new T.InstancedMesh(g, m.material, 1); q.setMatrixAt(0, M.makeRotationY(1.2).setPosition((i - 2) * 1.7, k ? -0.9 : 1.1, 0)); q.setColorAt(0, new T.Color([0xb3191d, 0x1f3a63, 0xd8dadc, 0x2f6b3a, 0x16181b][i])); S.add(q); }));
  const w = R.domElement.width, h = R.domElement.height; R.setScissorTest(false); R.render(S, C);
  globalThis.__foto = R.domElement.toDataURL("image/jpeg", 0.92);
  return tipos.map((m) => [m.name, m.full.attributes.position.count / 3, m.lejos.attributes.position.count / 3]);
})));
const { writeFileSync } = await import("node:fs"); writeFileSync(sale, Buffer.from((await p.evaluate(() => __foto)).split(",")[1], "base64"));
await b.close(); process.exit();
