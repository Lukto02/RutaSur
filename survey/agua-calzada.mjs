// ¿Se dibuja agua u orilla sobre una calzada, un puente o su vereda? Mira desde 38 m cada cruce de calle y agua (hasta 700 m del auto), con el
// agua prendida y apagada, y cuenta los puntos de la calzada y de 2 m a cada lado que cambian; dice qué malla los cambia.
//   GPU=1 PUERTO=5197 node survey/agua-calzada.mjs carpeta nombre,lat,lon ...     VIEJO=carpeta: el agua guardada ahí (agua.js.txt, agua-vista.js.txt)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [dir, ...L] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), ctx = await b.newContext({ viewport: { width: 760, height: 600 } });
if (process.env.VIEJO)
  for (const f of ["agua", "agua-vista"])
    await ctx.route("**/src/terreno/" + f + ".js*", async (r) => {
      const three = /from "([^"]*three\.js[^"]*)"/.exec(await (await r.fetch()).text())?.[1] || "/node_modules/.vite/deps/three.js";
      r.fulfill({ contentType: "text/javascript", body: fs.readFileSync(`${process.env.VIEJO}/${f}.js.txt`, "utf8").replace(/from "three"/g, `from "${three}"`) });
    });
for (const l of L) {
  const [n, lat, lon] = l.split(","), p = await ctx.newPage();
  p.on("pageerror", (e) => console.log(n, "ERROR DE LA PÁGINA", e.message.slice(0, 200)));
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=alta&hora=12&clima=despejado&policia=0&trafico=0`, { waitUntil: "commit", timeout: 60000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && document.querySelector("#coords")?.textContent, undefined, { timeout: 200000 });
    await p.waitForFunction(() => !__world.pending.size, undefined, { timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(8000);
    await p.keyboard.press("KeyH");
    // Cruces: puntos de calzada con agua o cauce a menos de 3 m, uno cada 25 m.
    const cruces = await p.evaluate(async () => {
      const { deckAt } = await import("/src/calles/rasante.js"), out = [];
      for (const t of __world.tiles.values())
        for (const r of t.roads || []) {
          if (/path|track|pedestrian|foot|steps/.test(r[5])) continue;
          const D = Math.hypot(r[2] - r[0], r[3] - r[1]);
          for (let s = 0; s <= D; s += 3) {
            const x = r[0] + ((r[2] - r[0]) * s) / D, z = r[1] + ((r[3] - r[1]) * s) / D, d = Math.hypot(x - __car.x, z - __car.z);
            if (!(d < 700) || out.some((o) => Math.hypot(o.x - x, o.z - z) < 25)) continue;
            const A = t.terrain?.agua, moja = (A && A.orilla(x, z) > 0) || t.terrain?.streams?.some((q) => q.pts.some(([a, c]) => Math.hypot(a - x, c - z) < 6));
            if (!moja) continue;
            // La banda de calzada alrededor del cruce, con 2 m a cada lado.
            const ux = (r[2] - r[0]) / D, uz = (r[3] - r[1]) / D, pts = [];
            for (let u = -8; u <= 8; u += 1) for (let v = -r[4] / 2 - 2; v <= r[4] / 2 + 2; v += 1) { const w = s + u; if (w < 0 || w > D) continue; const a = r[0] + ux * w - uz * v, c = r[1] + uz * w + ux * v; pts.push([a, __world.height(a, c) + deckAt(r, a, c), c]); }
            out.push({ x, z, d, y: __world.height(x, z) + deckAt(r, x, z), nom: r.name || r[5], bridge: !!r.bridge, ll: __world.ll(x, z).map((q) => +q.toFixed(6)).join(), pts });
          }
        }
      const C = __camera, R = __renderer, draw = R.render.bind(R);
      R.render = (s, c) => { const o = globalThis.__desde; if (c === C && o) { c.position.set(o.x, o.y + 38, o.z); c.rotation.set(-Math.PI / 2, 0, 0, "YXZ"); c.fov = 62; c.updateProjectionMatrix(); c.updateMatrixWorld(); } draw(s, c); };
      globalThis.__cruces = out.sort((a, c) => a.d - c.d).slice(0, 16);
      return __cruces.length;
    });
    let malos = 0;
    const lineas = [];
    for (let k = 0; k < cruces; k++) {
      await p.evaluate((k) => (globalThis.__desde = __cruces[k]), k);
      await p.waitForTimeout(700);
      const r = await p.evaluate((k) => {
        const o = __cruces[k], g = __renderer.getContext(), W = g.drawingBufferWidth, H = g.drawingBufferHeight, agua = [], V = __camera.position.constructor;
        __scene.traverse((m) => m.isMesh && m.userData.agua && m.visible && agua.push(m));
        const foto = () => { const px = new Uint8Array(W * H * 4); __renderer.setRenderTarget(null); __renderer.render(__scene, __camera); g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, px); return px; };
        foto();
        const cambia = (a, c) => o.pts.reduce((n, q) => { const v = new V(...q).project(__camera), i = 4 * (Math.floor((v.y * 0.5 + 0.5) * H) * W + Math.floor((v.x * 0.5 + 0.5) * W)); return n + (Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2]) > 12 ? 1 : 0); }, 0);
        const nombres = [...new Set(agua.map((m) => m.material.name))], que = {};
        for (const m of agua) m.visible = false;
        const sin = foto();
        for (const q of nombres) { for (const m of agua) m.visible = m.material.name === q; const c = cambia(foto(), sin); if (c) que[q] = c; }
        for (const m of agua) m.visible = true;
        return { mal: cambia(foto(), sin), tot: o.pts.length, que, nom: o.nom, ll: o.ll, bridge: o.bridge };
      }, k);
      if (r.mal > 2) malos++, lineas.push(`   ${r.mal}/${r.tot} ${r.nom} ${r.ll}${r.bridge ? " puente" : ""} ${JSON.stringify(r.que)}`);
      if (k < 8) await p.screenshot({ path: `${dir}/${n}-${k}.jpg`, type: "jpeg", quality: 88 });
    }
    // Con todo cargado: vértices de la orla que siguen levantados o adelantados a menos de 2,5 m de lo pavimentado o encima de un andén.
    const sueltos = await p.evaluate(() => {
      let n = 0, tot = 0;
      for (const t of __world.tiles.values()) t.group.traverse((m) => {
        if (m.material?.name !== "orilla" || !m.geometry.attributes.orla) return;
        const P = m.geometry.attributes.position, o = m.geometry.attributes.orla;
        for (let k = 0; k < P.count; k++) { tot++; if (o.getX(k) >= 0 && t.pavimento?.cerca(P.getX(k), P.getZ(k), 2.5)) n++; }
      });
      return n + "/" + tot;
    });
    console.log(`## ${n}: ${cruces} cruces, ${malos} con agua sobre la calzada; vértices de orilla sueltos junto a lo pavimentado: ${sueltos}`);
    for (const x of lineas) console.log(x);
  } catch (e) { console.log(n, "FALLÓ", e.message.split("\n")[0]); }
  await p.close();
}
await b.close();
process.exit();
