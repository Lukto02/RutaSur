// Cielo, árboles y campo desde el mismo lugar, a varias horas, tiempos y miradas, con una sola carga por lugar.
//   GPU=1 TURNOS_GPU=4 node survey/naturaleza.mjs carpeta "nombre,lat,lon[,rumbo]" ...
// VISTAS="frente@14,cielo@14,frente@19.6,cielo@23,frente@15@lluvia" (mirada@hora[@tiempo]); CALIDAD=alta|ultra; MES=12;
// VERSION=nombre de una copia de survey/ab.mjs congelar (sin eso, lo de src/). Lo de afuera sale del mismo disco que ab.mjs.
// Miradas: frente, izq, der, atras (a la altura del auto), molino y hacienda (el más cercano), cielo (30° para arriba), alto (25 m de altura) y suelo (la banquina de cerca).
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const aca = path.dirname(fileURLToPath(import.meta.url)),
  COPIAS = path.join(aca, "cache", "rendimiento", "copias"),
  RED = path.join(aca, "cache", "rendimiento", "red"),
  [dir, ...lugares] = process.argv.slice(2),
  E = process.env,
  vistas = (E.VISTAS || "frente@14,izq@14,der@14,cielo@14").split(",").map((v) => v.split("@")),
  copia = E.VERSION && readdirSync(COPIAS).filter((f) => f.startsWith(E.VERSION + "--")).sort().at(-1),
  base = copia ? `/survey/cache/rendimiento/copias/${encodeURIComponent(copia)}/index.html` : "/";
mkdirSync(dir, { recursive: true });
mkdirSync(RED, { recursive: true });
const browser = await chromium.launch({ args: E.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
for (const l of lugares) {
  const [nombre, lat, lon, rumbo = 0] = l.split(","),
    t0 = Date.now(),
    err = new Set(),
    ctx = await browser.newContext({ viewport: { width: +(E.ANCHO || 1100), height: +(E.ALTO || 620) } }),
    p = await ctx.newPage();
  p.on("pageerror", (e) => err.add(e.stack.split("\n").slice(0, 3).join(" | ")));
  p.on("console", (m) => /CONTEXT_LOST|Shader Error|ERROR:|cine-arboles|nubes:/.test(m.text()) && err.add(m.text().slice(0, 1500)));
  await ctx.route((u) => !/^(localhost|127\.)/.test(u.hostname) && /^http/.test(u.protocol), async (r) => {
    const q = r.request(), rango = q.headers().range || "";
    if (q.method() !== "GET") return r.continue().catch(() => {});
    const f = path.join(RED, createHash("sha1").update(q.url() + " " + rango).digest("hex"));
    try {
      if (existsSync(f + ".json")) {
        const { status, headers } = JSON.parse(readFileSync(f + ".json", "utf8"));
        return await r.fulfill({ status, headers, body: readFileSync(f) });
      }
      const a = await r.fetch({ timeout: 40000 }), body = await a.body(), headers = { ...a.headers(), "access-control-allow-origin": "*", "access-control-expose-headers": "*" };
      delete headers["content-encoding"];
      delete headers["transfer-encoding"];
      headers["content-length"] = String(body.length);
      if (a.status() < 500 && a.status() !== 429) writeFileSync(f, body), writeFileSync(f + ".json", JSON.stringify({ url: q.url(), rango, status: a.status(), headers }));
      await r.fulfill({ status: a.status(), headers, body });
    } catch {
      await r.abort().catch(() => {});
    }
  });
  try {
    await p.addInitScript(() => {
      // Que nada cambie de una corrida a otra: el azar, siempre igual.
      let s = 1;
      Math.random = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    });
    await p.goto(`http://localhost:${E.PUERTO || 5197}${base}?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${E.CALIDAD || "alta"}&hora=14&mes=${E.MES || 12}&clima=despejado&policia=0${E.MAS || ""}`, { timeout: 90000, waitUntil: "commit" });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && document.querySelector("#coords").textContent, undefined, { timeout: 150000 });
    await p.waitForFunction(() => !__world.pending.size && !__world.gate.pending.size, undefined, { timeout: 60000, polling: 300 }).catch(() => err.add("quedaron teselas pendientes"));
    await p.waitForTimeout(4000);
    // RUTA=1: si el punto cayó en medio del campo, el auto va a la calle o ruta más cercana (hasta 1,5 km), mirando a lo largo.
    if (E.RUTA) await p.evaluate(() => { const q = __car, r = __world.nearest(q.x, q.z, 1500); if (!r?.seg) return; const [a, b, c, d] = r.seg; q.x = (a + c) / 2; q.z = (b + d) / 2; q.h = Math.atan2(c - a, -(d - b)); }).then(() => p.waitForTimeout(6000));
    await p.keyboard.press("KeyH");
    await p.evaluate(() => {
      const R = globalThis.__renderer, cam = globalThis.__camera, draw = R.render.bind(R);
      globalThis.__mira = null;
      R.render = (s, c) => {
        const m = globalThis.__mira;
        if (c === cam && m) {
          const w = globalThis.__world, q = globalThis.__car, h = q.h + (m.giro * Math.PI) / 180, a = (m.cabeceo * Math.PI) / 180;
          // Hacia un costado, desde el borde de la calzada: el auto no tapa.
          if (m.pieza) {
            // La pieza de campo más cercana (campo/piezas.js), desde 9 a 16 m.
            if (!m.donde) {
              let d0 = Infinity;
              const e = [];
              for (const t of w.tiles.values()) t.group.traverse((k) => {
                if (!k.isInstancedMesh || !k.geometry.attributes.marca) return;
                k.geometry.computeBoundingBox();
                const alto = k.geometry.boundingBox.max.y;
                if (m.pieza === "molino" ? alto < 8 : alto < 1.2 || alto > 1.65) return;
                for (let i = 0; i < k.count; i++) { const a = k.instanceMatrix.array, u = a[16 * i + 12], v = a[16 * i + 14], d = Math.hypot(u - q.x, v - q.z); if (d < d0) (d0 = d), (e[0] = u), (e[1] = v), (e[2] = alto); }
              });
              m.donde = e;
            }
            const [u, v, al] = m.donde;
            if (u == null) return draw(s, c);
            const L = al > 8 ? 17 : 8, x = u + L * 0.8, z = v + L * 0.6;
            c.position.set(x, w.height(x, z) + 2.2, z);
            c.up.set(0, 1, 0);
            c.lookAt(u, w.height(u, v) + al * 0.45, v);
            c.updateMatrixWorld();
            globalThis.__sky?.position.copy(c.position);
            return draw(s, c);
          }
          if (m.desde) {
            c.position.set(...m.desde);
            c.up.set(0, 1, 0);
            c.lookAt(...m.hacia);
            c.updateMatrixWorld();
            globalThis.__sky?.position.copy(c.position);
            return draw(s, c);
          }
          const x = q.x + Math.sin(q.h + Math.PI / 2) * (m.corre || 0), z = q.z - Math.cos(q.h + Math.PI / 2) * (m.corre || 0), y = w.height(x, z) + m.alto;
          c.position.set(x, y, z);
          c.up.set(0, 1, 0);
          c.lookAt(x + Math.sin(h) * Math.cos(a), y + Math.sin(a), z - Math.cos(h) * Math.cos(a));
          c.updateMatrixWorld();
          globalThis.__sky?.position.copy(c.position);
        }
        draw(s, c);
      };
    });
    const MIRA = {
      parada: { malla: "parada" }, molino: { pieza: "molino" }, hacienda: { pieza: "hacienda" },
      frente: { giro: 0, cabeceo: 4, alto: 2.2, corre: 2.4 }, izq: { giro: -75, cabeceo: 6, alto: 1.8, corre: -2.5 }, der: { giro: 60, cabeceo: 6, alto: 1.8, corre: 2.6 }, atras: { giro: 180, cabeceo: 4, alto: 2.2, corre: 2.4 },
      cielo: { giro: 0, cabeceo: 26, alto: 2, corre: 2 }, cenit: { giro: 0, cabeceo: 60, alto: 2, corre: 2 }, alto: { giro: 20, cabeceo: -12, alto: 28, corre: 0 }, suelo: { giro: 40, cabeceo: -14, alto: 1.5, corre: 3 },
    };
    const pasos = (E.PASOS || "").split("||"); // código que corre en la página antes de cada vista
    for (const [n, [mirada, hora = 14, clima = "despejado"]] of vistas.entries()) {
      const m = MIRA[mirada] || Object.fromEntries(mirada.split("_").map((n, i) => [["giro", "cabeceo", "alto", "corre"][i], +n]));
      await p.evaluate(([m, h, c]) => {
        globalThis.__mira = m;
        const W = globalThis.__clima.weather;
        if (W.id !== c) W.set(c, true);
        globalThis.__setHour(h);
      }, [m, +hora, clima]);
      // La instancia más cercana de la malla con ese nombre, de frente a 3,5 m.
      if (m.malla)
        await p.evaluate((nombre) => {
          const q = __car, m = globalThis.__mira;
          let d0 = Infinity;
          __world.scene.traverse((o) => {
            if (o.name !== nombre || !o.isInstancedMesh) return;
            for (let i = 0; i < o.count; i++) {
              // En metros del mundo: la malla cuelga del grupo de su tesela. Se mira del lado del auto, que está en la calle.
              const a = o.matrixWorld.clone().multiply(o.matrixWorld.clone().fromArray(o.instanceMatrix.array, 16 * i)).elements, d = Math.hypot(a[12] - q.x, a[14] - q.z);
              const l = (q.x - a[12]) * a[8] + (q.z - a[14]) * a[10] < 0 ? -1 : 1;
              if (d < d0) (d0 = d), (m.hacia = [a[12], a[13], a[14]]), (m.desde = [a[12] + l * a[8] * 3.5 + a[0] * 0.8, a[13] - 0.4, a[14] + l * a[10] * 3.5 + a[2] * 0.8]);
            }
          });
        }, m.malla), console.log(nombre, m.malla, await p.evaluate(() => JSON.stringify({ desde: __mira.desde, hacia: __mira.hacia, auto: [__car.x, __car.z], suelo: __mira.hacia && __world.height(__mira.hacia[0], __mira.hacia[2]) })));
      if (pasos[n]) await p.evaluate(pasos[n]);
      await p.waitForTimeout(1000 * +(E.ESPERA || 2.5));
      await p.evaluate(() => document.querySelectorAll("vite-error-overlay").forEach((q) => q.remove())); // errores de copias de otros
      await p.screenshot({ path: `${dir}/${nombre}-${E.PASOS ? n + "-" : ""}${mirada}-${hora}${clima === "despejado" ? "" : "-" + clima}.jpg`, type: "jpeg", quality: 90 });
    }
    if (E.INFO) console.log(nombre, JSON.stringify(await p.evaluate(E.INFO)));
    console.log(nombre, Math.round((Date.now() - t0) / 1000) + " s", [...err].join("\n"));
  } catch (e) {
    console.log(nombre, "FALLÓ", e.message.split("\n")[0], [...err].join("\n"));
  }
  await ctx.close();
}
await browser.close();
