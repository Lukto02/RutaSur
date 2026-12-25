// Muchas cámaras libres por carga: abre el juego una vez por grupo y para la cámara en cada punto (posición y rumbo de una foto real).
//   GPU=1 PUERTO=5197 node survey/vistas.mjs carpeta vistas.json [nombre ...]
// vistas.json: [{ carga: [lat, lon, rumbo], hora?, extra? (más parámetros), rayos?, vistas: [[nombre, lat, lon, alto, rumbo, cabeceo = 0, fov = 60, eje = 0], ...] }]. Los nombres filtran.
// RAIZ=/survey/cache/rendimiento/copias/…/index.html abre una copia congelada (ab.mjs congelar): el antes de un cambio.
// alto entre comillas ("30"): sobre el terreno aunque pase de 15. URL_EXTRA=calle=0 suma parámetros a la dirección.
// eje = 1: al medio de la calle más cercana (menos de 40 m) y con su rumbo, el más parecido al pedido; eje = 3: igual, corrido 3 m a la derecha.
// El detalle del centro (district.js) sale de dónde está el auto: las cámaras, a menos de 200 m de la carga.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [dir, lista, ...solo] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const context = await browser.newContext({ viewport: { width: 1100, height: 640 } });
for (const g of JSON.parse(fs.readFileSync(lista, "utf8"))) {
  const vistas = g.vistas.filter((v) => !solo.length || solo.some((s) => v[0].startsWith(s)));
  if (!vistas.length) continue;
  const p = await context.newPage(), t0 = Date.now(), errores = new Set();
  p.on("pageerror", (e) => errores.add(e.stack.split("\n").slice(0, 3).join(" | ")));
  p.on("console", (m) => (m.type() === "error" || /CONTEXT_LOST|Shader Error/.test(m.text())) && !/Failed to load resource/.test(m.text()) && errores.add(m.text().slice(0, 300)));
  try {
    const [lat, lon, rumbo = 0] = g.carga;
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}${process.env.RAIZ || "/"}?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${process.env.CALIDAD || "alta"}${g.hora ? "&hora=" + g.hora : ""}${process.env.URL_EXTRA ? "&" + process.env.URL_EXTRA : ""}${g.extra ? "&" + g.extra : ""}`, { timeout: 60000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && document.querySelector("#coords").textContent, undefined, { timeout: 1000 * (process.env.CARGA || 280) });
    const orto = await p.waitForFunction(() => !!globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 1000 * (process.env.ORTO || 25) }).then(() => 1, () => 0);
    await p.waitForTimeout(+(process.env.ASIENTA || 6000));
    await p.waitForFunction(() => { const v = globalThis.__hitos; return !v || (!v.armando && ![...v.vivos.values()].some((q) => q.cargando)); }, undefined, { timeout: 30000 }).catch(() => console.log("un lugar quedó sin armar"));
    await p.evaluate(() => {
      const R = globalThis.__renderer, cam = globalThis.__camera, draw = R.render.bind(R);
      R.render = (s, c) => {
        const q = globalThis.__ojo;
        if (c === cam && q) {
          c.position.set(...q.eye);
          c.up.set(0, 1, 0);
          c.lookAt(...q.at);
          if (c.fov !== q.fov) (c.fov = q.fov), c.updateProjectionMatrix();
          c.updateMatrixWorld();
          globalThis.__sky?.position.copy(c.position);
        }
        draw(s, c);
      };
    });
    await p.keyboard.press("KeyH");
    for (const v of vistas) {
      await p.evaluate(([, la, lo, alto, rumbo, cabeceo = 0, fov = 60, eje = 0]) => {
        const w = globalThis.__world, N = 16384, x = ((lo + 180) / 360) * N, y = ((1 - Math.asinh(Math.tan((la * Math.PI) / 180)) / Math.PI) / 2) * N;
        let ex = (x - w.x) * w.size, ez = (y - w.z) * w.size, h = (rumbo * Math.PI) / 180;
        if (eje) {
          let m = eje === "peatonal" ? 0 : 40, q = null;
          for (const t of w.tiles.values()) for (const r of t.roads || []) {
            if (["service", "path", "track", "motorway"].includes(r[5]) || r.bridge) continue;
            const dx = r[2] - r[0], dz = r[3] - r[1], L = Math.hypot(dx, dz) || 1, s = Math.max(0, Math.min(1, ((ex - r[0]) * dx + (ez - r[1]) * dz) / L / L)), px = r[0] + dx * s, pz = r[1] + dz * s, d = Math.hypot(ex - px, ez - pz);
            const c = (Math.sin(h) * dx - Math.cos(h) * dz) / L;
            if (Math.abs(c) > 0.8 && d < m) (m = d), (q = [px, pz, Math.atan2(dx * Math.sign(c), -dz * Math.sign(c))]);
          }
          // eje = "peatonal": lo mismo sobre el piso de baldosa de las peatonales (peatonales.js: pares de vértices, uno por costado).
          if (eje === "peatonal")
            for (const t of w.tiles.values()) (t.group || t).traverse?.((o) => {
              if (o.name !== "peatonales") return;
              const v = o.geometry.attributes.position, m4 = (k) => [(v.getX(k) + v.getX(k + 1)) / 2 + o.getWorldPosition(o.position.clone()).x, (v.getZ(k) + v.getZ(k + 1)) / 2 + o.getWorldPosition(o.position.clone()).z];
              for (let k = 0; k + 3 < v.count; k += 2) {
                const A = m4(k), B = m4(k + 2), dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), c = (Math.sin(h) * dx - Math.cos(h) * dz) / L, d = Math.hypot(ex - A[0], ez - A[1]);
                if (L < 6 && L > 0.5 && Math.abs(c) > 0.7 && d < (q?.[3] ?? 250)) q = [...A, Math.atan2(dx * Math.sign(c), -dz * Math.sign(c)), d];
              }
            });
          if (q) (h = q[2]), (ex = q[0] + Math.cos(h) * (eje > 1 ? eje : 0)), (ez = q[1] + Math.sin(h) * (eje > 1 ? eje : 0));
        }
        const k = (cabeceo * Math.PI) / 180, ey = typeof alto === "string" ? w.height(ex, ez) + +alto : alto > 15 ? alto : w.height(ex, ez) + alto; // más de 15: altura absoluta (sobre el agua height da el lecho)
        globalThis.__ojo = { fov, eye: [ex, ey, ez], at: [ex + Math.sin(h) * Math.cos(k), ey + Math.sin(k), ez - Math.cos(h) * Math.cos(k)] };
      }, v);
      await p.waitForTimeout(2200);
      // El cartel de error de vite (otro agente guardó algo a medio hacer) tapaba la captura entera.
      await p.evaluate(() => document.querySelectorAll("vite-error-overlay").forEach((e) => e.remove()));
      await p.screenshot({ path: `${dir}/${v[0]}.jpg`, type: "jpeg", quality: 88 });
    }
    // rayos: [[x, z], ...] en metros desde la carga: qué hay de arriba para abajo ahí (altura, material y color de cada capa).
    for (const q of g.rayos || []) console.log("  rayo", q.join(","), await p.evaluate(([x, z]) => {
      const R = new globalThis.__Raycaster(), V = globalThis.__camera.position.constructor;
      R.set(new V(x, 4000, z), new V(0, -1, 0));
      return R.intersectObject(globalThis.__scene, true).filter((h) => h.object.isMesh && h.object.visible && h.object.material.visible !== false).slice(0, 6).map((h) => {
        const c = h.object.geometry.attributes.color, u = h.object.geometry.attributes.uv, a = h.face?.a ?? 0, m = h.object.material;
        return [h.point.y.toFixed(2), h.object.name, m.type?.replace("Mesh", "").replace("Material", ""), m.customProgramCacheKey?.().slice(0, 18).replace(/\s+/g, " "), c && [0, 1, 2].map((k) => c.array[a * c.itemSize + k].toFixed(2)), u && "uv " + u.getY(a).toFixed(1)].filter(Boolean).join(" ");
      }).join(" | ");
    }, q));
    console.log(vistas.map((v) => v[0]).join(" "), Math.round((Date.now() - t0) / 1000) + " s", "rotondas " + (await p.evaluate(() => [...globalThis.__world.tiles.values()].flatMap((t) => (t.roundabouts || []).map((g) => g.x.toFixed(0) + "," + g.z.toFixed(0) + " R" + g.R.toFixed(0))).slice(0, 6).join(" "))), orto ? "" : "SIN ORTOFOTO", [...errores].join("; "));
  } catch (e) {
    console.log(vistas[0][0], "FALLÓ", e.message.split("\n")[0], [...errores].join("; "));
  }
  await p.close();
}
await browser.close();
