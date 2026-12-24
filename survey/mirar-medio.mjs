// Foto mirando a donde uno quiere (las de capturas.mjs siguen la ruta): GPU=1 node survey/mirar.mjs carpeta nombre,lat,lon,hora,rumbo,alto[,calidad] …
import "./turno-gpu.mjs"; import { chromium } from "playwright"; import { mkdirSync } from "node:fs";
const [dir, ...L] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of L) {
  const [n, lat, lon, hora, rumbo, alto, cal = "alta"] = l.split(","), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on("pageerror", (e) => console.log(n, "ERR", e.message.slice(0, 200)));
  p.on("console", (m) => /Shader Error|ERROR:/.test(m.text()) && console.log(n, m.text().slice(0, 300)));
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=${cal}&hora=${hora}&clima=despejado&policia=0&trafico=0${process.env.EXTRA || ""}`, { waitUntil: "commit", timeout: 90000 });
  await p.waitForFunction(() => globalThis.__world && globalThis.__coche && !__world.pending.size, undefined, { timeout: 90000 }).catch(() => console.log(n, "sin terminar de cargar"));
  await p.addStyleTag({ content: "body>*:not(canvas):not(:has(canvas)){visibility:hidden!important}" });
  await p.evaluate(([r, a]) => { const c = __camera, f = c.updateProjectionMatrix.bind(c); c.updateProjectionMatrix = () => { c.position.y += 28; c.rotation.set((a * Math.PI) / 180, (-r * Math.PI) / 180, 0, "YXZ"); c.updateMatrixWorld(); f(); }; }, [+rumbo, +alto]);
  // Hasta que ande el cuadro normal y el cartel de carga haya bajado (con la PC cargada tarda).
  await p.waitForFunction(() => globalThis.__noche?.fase !== undefined && !/Barrios, árboles/.test([...document.querySelectorAll("body *")].filter((e) => !e.children.length && e.checkVisibility?.({ opacityProperty: true })).map((e) => e.textContent).join()), undefined, { timeout: 30000, polling: 500 }).catch(() => console.log(n, "seguía cargando"));
  // Calor al máximo: el espejismo, sin depender del clima que toque.
  await p.evaluate(async () => { const q = (await import("/src/cielo/clima-vista.js")).climaUniforms.pisoClima.value; globalThis.__forzado = "antes " + q.x.toFixed(2); q.set = function () { this.x = 0; this.y = 0; return this; }; q.set(); });
  console.log(n, "uniformes forzados", await p.evaluate(() => __forzado));
  await p.waitForTimeout(cal === "ultra" ? 9000 : 6000);
  console.log(n, await p.evaluate(() => { const q = globalThis.__noche, v = q?.u.luna.value; return q?.fase !== undefined && `luna rumbo ${((Math.atan2(v.x, -v.z) * 180) / Math.PI + 360) % 360 | 0} alto ${(Math.asin(v.y) * 180) / Math.PI | 0} fase ${q.fase.toFixed(2)} luz ${q.luz.toFixed(2)} ciudad ${q.u.ciudad.value.toFixed(2)}`; }));
  await p.screenshot({ path: `${dir}/${n}.jpg`, quality: 88, type: "jpeg" });
  await p.close();
}
await b.close(); process.exit();
