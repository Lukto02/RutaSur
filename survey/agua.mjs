// El agua desde la orilla: abre cada lugar, busca la orilla cargada más cercana de un cuerpo de agua grande y saca cuatro vistas
// paradas con respecto a ella (frente, costado, alto y desde arriba). Con COSTO=1 mide además los ms de placa del agua (prendida y apagada, de a pares).
//   GPU=1 PUERTO=5197 node survey/agua.mjs carpeta lugar[,lugar...] [consulta extra, ej. "hora=21&clima=lluvia"]
// VIEJO=carpeta usa agua.js y agua-vista.js guardados ahí con extensión .js.txt (para comparar antes y después en el mismo momento).
// CALIDAD=alta|ultra|baja, VISTAS=frente,costado,alto,arriba. Un lugar suelto: "nombre:lat:lon[:areaMinima]".
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
export const LUGARES = {
  mdp: [-38.0055, -57.5426],
  plata: [-34.5605, -58.4005], // Costanera Norte
  rosario: [-32.93, -60.64],
  corrientes: [-27.4635, -58.8445],
  tigre: [-34.4133, -58.5785],
  bariloche: [-41.1335, -71.3103],
  smandes: [-40.158, -71.3575],
  ushuaia: [-54.809, -68.305],
  potrerillos: [-32.955, -69.197],
  carlospaz: [-31.4135, -64.505],
  madryn: [-42.768, -65.031],
  chascomus: [-35.58, -58.018],
  gesell: [-37.263, -56.969],
  mina: [-31.7235, -65.0125], // río de sierra
  mburucuya: [-27.98, -57.95], // esteros
  salinas: [-23.594, -65.88],
  epecuen: [-37.128, -62.808],
};
const [dir, cuales, extra = ""] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript(() => setInterval(() => document.querySelector("vite-error-overlay")?.remove(), 200)); // un error de otro archivo tapaba la captura
if (process.env.VIEJO)
  for (const f of ["agua", "agua-vista"])
    await ctx.route("**/src/terreno/" + f + ".js*", async (r) => {
      const hoy = await (await r.fetch()).text(), three = /from "([^"]*three\.js[^"]*)"/.exec(hoy)?.[1] || "/node_modules/.vite/deps/three.js";
      r.fulfill({ contentType: "text/javascript", body: fs.readFileSync(`${process.env.VIEJO}/${f}.js.txt`, "utf8").replace(/from "three"/g, `from "${three}"`) });
    });
for (const l of cuales.split(",")) {
  const [nombre, la, lo, area = 2e4] = l.split(":"),
    [lat, lon] = la ? [+la, +lo] : LUGARES[nombre],
    p = await ctx.newPage(),
    t0 = Date.now(),
    errores = new Set();
  p.on("pageerror", (e) => errores.add(e.message.slice(0, 300)));
  p.on("console", (m) => /CONTEXT_LOST|Shader Error|ERROR: 0:/.test(m.text()) && errores.add(m.text().slice(0, 900)));
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=90&policia=0&calidad=${process.env.CALIDAD || "alta"}${/hora=/.test(extra) ? "" : "&hora=" + (process.env.HORA || 15)}${/clima=/.test(extra) ? "" : "&clima=despejado"}&${extra}`, { timeout: 60000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && document.querySelector("#coords").textContent, undefined, { timeout: 240000 });
    await p.waitForTimeout(+(process.env.ASIENTA || 9000));
    const hay = await p.evaluate((area) => {
      const w = __world, R = __renderer, cam = __camera, draw = R.render.bind(R);
      let q = null;
      for (const t of w.tiles.values()) {
        const A = t.terrain?.agua;
        for (const o of A?.orillas || []) {
          if (A.polys[o[6] - 1].area < area) continue;
          const x = (o[0] + o[2]) / 2, z = (o[1] + o[3]) / 2, d = Math.hypot(x, z);
          if (d < (q?.d ?? 1e9)) q = { d, x, z, nx: o[4], nz: o[5], y: A.nivel(x, z), cls: A.polys[o[6] - 1].cls, area: A.polys[o[6] - 1].area };
        }
      }
      if (!q) return null;
      globalThis.__orilla = q;
      R.render = (s, c) => {
        const o = globalThis.__ojo;
        if (c === cam && o) {
          c.position.set(...o.eye); c.up.set(0, 1, 0); c.lookAt(...o.at);
          if (c.fov !== 62) (c.fov = 62), c.updateProjectionMatrix();
          c.updateMatrixWorld(); globalThis.__sky?.position.copy(c.position);
        }
        draw(s, c);
      };
      return { d: Math.round(q.d), nivel: +q.y.toFixed(2), cls: q.cls, area: Math.round(q.area) };
    }, +area);
    if (!hay) throw new Error("sin orilla cargada");
    await p.keyboard.press("KeyH");
    for (const v of (process.env.VISTAS || "frente,costado,alto,arriba").split(",")) {
      await p.evaluate((v) => {
        const { x, z, nx, nz, y } = __orilla,
          // tierra adentro, a lo largo, alto, mira: hacia el agua, a lo largo, y cuánto baja
          [o, s, h, a, l, c] = { frente: [9, 0, 1.6, 1, 0.25, -0.09], costado: [5, 0, 1.6, 0.35, 1, -0.12], alto: [26, -30, 20, 0.8, 0.7, -0.4], arriba: [-8, 0, 95, 0.25, 0, -1], mar: [-40, 0, 3, 1, 0.3, -0.06] }[v],
          ex = x + nx * o - nz * s, ez = z + nz * o + nx * s,
          ey = Math.max(v === "arriba" || v === "mar" ? y : __world.height(ex, ez), y) + h;
        globalThis.__ojo = { eye: [ex, ey, ez], at: [ex + (-nx * a - nz * l) * 10, ey + c * 10, ez + (-nz * a + nx * l) * 10] };
      }, v);
      await p.waitForTimeout(+(process.env.PAUSA || 1800));
      await p.screenshot({ path: `${dir}/${nombre}-${v}.jpg`, type: "jpeg", quality: 90 });
    }
    let costo = "";
    if (process.env.COSTO)
      costo = await p.evaluate(async () => {
        globalThis.requestAnimationFrame = () => 0;
        await new Promise((r) => setTimeout(r, 400));
        const R = __renderer, g = R.getContext(), px = new Uint8Array(4), agua = [], out = {};
        __scene.traverse((o) => o.userData.agua && o.visible && agua.push(o));
        R.shadowMap.autoUpdate = false;
        const mide = (n) => { const a = performance.now(); for (let k = 0; k < n; k++) __post.render(__scene, __camera); R.setRenderTarget(null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); return (performance.now() - a) / n; },
          pon = (v) => agua.forEach((o) => (o.visible = v)), med = (l) => l.sort((x, y) => x - y)[l.length >> 1];
        for (let k = 0; k < 6; k++) mide(6);
        const con = [], dif = [], sin = [];
        for (let k = 0; k < 21; k++) { pon(false); const a = mide(8); pon(true); const e = mide(8); pon(false); const z = mide(8); con.push(e); dif.push(e - (a + z) / 2); sin.push((a + z) / 2); }
        pon(true);
        return ` | cuadro ${med(con).toFixed(2)} ms (sin agua ${med(sin).toFixed(2)}, ${R.info.render.triangles} triángulos en el último pase), agua ${med(dif).toFixed(2)} ms, ${g.drawingBufferWidth}×${g.drawingBufferHeight}`;
      });
    console.log(nombre, JSON.stringify(hay), Math.round((Date.now() - t0) / 1000) + " s" + costo, [...errores].join("; "));
  } catch (e) {
    console.log(nombre, "FALLÓ", e.message.split("\n")[0], [...errores].join("; "));
  }
  await p.close();
}
await b.close();
process.exit();
