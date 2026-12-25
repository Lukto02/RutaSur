// La gente adentro del juego, de cerca: busca a quien esté haciendo cada cosa y le saca una foto a unos metros.
//   GPU=1 node survey/gente-cerca.mjs carpeta nombre,lat,lon,hora[,qué+qué…] …      qué: mate barre bici reparto lote tropa suelto micro colectivo semi truck moto costados charla parada local con perro camina plaza chico, puertas (colectivo con las puertas abiertas), modelo:nombre; VIAJE=1: sin fotos, sólo la vista del auto; SOLO=truck:hormigonero,bus:urbano-bajo: ese tipo sale sólo con ese modelo
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [dir, ...L] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of L) {
  const [n, lat, lon, hora, que = "camina"] = l.split(","),
    p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  // La cámara se va lejos del auto y el detalle de los estacionados se decide desde el auto: sin esto salían siluetas de cerca (los "bloques" de j3b.jpg).
  // (__parkedNear se pone al elegir a quién mirar: con todos enteros, en Laferrere se caía la página)
  p.on("pageerror", (e) => console.log(n, "ERR", (e.stack || e.message).slice(0, 900)));
  p.on("console", (m) => /Shader Error|ERROR:|GL_INVALID|gente:/.test(m.text()) && console.log(n, m.text().slice(0, 400)));
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=${process.env.CALIDAD || "alta"}&hora=${hora}&policia=0&gente=1&bicis=1&perros=1&animales=1${process.env.EXTRA || ""}`, { waitUntil: "commit", timeout: 90000 });
  if (process.env.SOLO) await p.evaluate(async (solo) => { const M = await import("/src/vehiculos/models.js"); for (const s of solo.split(",")) { const [k, m] = s.split(":"); M.FOR_KIND[k] = [m]; } }, process.env.SOLO);
  await p.waitForFunction(() => globalThis.__world && globalThis.__coche && globalThis.__car && globalThis.__gente?.hora != null && !__world.pending.size, undefined, { timeout: 180000 }).catch(() => console.log(n, "sin terminar de cargar"));
  await p.addStyleTag({ content: "body>*:not(canvas):not(:has(canvas)){visibility:hidden!important}" });
  await p.evaluate(async () => { globalThis.__quienes = (await import("/src/rutas/lugarenos.js")).quienes; globalThis.__dibujo = (await import("/src/graficos/graficos.js")).dibujo; });
  await p.waitForTimeout(9000);
  if (!process.env.VIAJE)
    await p.evaluate(() => {
      const c = __camera, f = c.updateProjectionMatrix.bind(c);
      c.updateProjectionMatrix = () => {
        const o = globalThis.__objetivo;
        if (o) {
          const h = o.h + 0.6, d = globalThis.__lejos || 4.2; // sin leer más campos de la persona: `alto` es el del cordón y dejaba la cámara en el piso
          c.position.set(o.x + Math.sin(h) * d, o.y + 1.5 + d * 0.04, o.z - Math.cos(h) * d);
          c.lookAt(o.x, o.y + 0.85, o.z);
          c.updateMatrixWorld();
        }
        f();
      };
    });
  for (const q of que.split("+")) {
    if (q === "costados") {
      // Qué lotes hay cerca y dónde, para ir a verlos.
      console.log(n, await p.evaluate(() => { const o = []; for (const t of __world.tiles.values()) for (const c of t.costados || []) o.push([c.costado, ...__world.ll(c.x, c.z).map((v) => v.toFixed(5)), Math.hypot(c.x - __car.x, c.z - __car.z) | 0].join(" ")); return o.join("\n  "); }));
      continue;
    }
    const r = await p.waitForFunction((q) => {
      const me = globalThis.__car, d = (a) => Math.hypot(a.x - me.x, a.z - me.z);
      let l;
      if (q === "bici" || q === "reparto") l = __bicis.lista.filter((b) => q === "bici" || b.caja);
      else if (q === "tropa") {
        const A = __animales;
        A.falta = 0;
        if (!A.visto) (A.visto = 1), (A.view.set = ((f) => (l) => f.call(A.view, l, __camera.position))(A.view.set));
        l = A.lista;
      } else if (q.startsWith("lote")) {
        // "lote-parador": el auto va al lote de ese tipo más cercano que tenga gente; "lote", al que sea.
        const C = [...__world.tiles.values()].flatMap((t) => t.costados || []).filter((c) => (!q[4] || c.costado === q.slice(5)) && __quienes(c, __gente.hora ?? 13).length).sort((a, b) => d(a) - d(b)), c = C[0];
        if (c && d(c) > 60) { const [x, z] = c.point(0, 14); me.x = x; me.z = z; me.vx = me.vz = 0; }
        l = c ? __lugarenos.gente.filter((a) => !a.mueble) : [];
      }
      else if (q === "suelto") l = __perros.lista;
      else if (["micro", "colectivo", "truck", "semi", "acoplado", "moto"].includes(q)) l = __traffic.cars.filter((c) => (q === "micro" ? c.kind === "bus" && c.slot?.g?.model?.name.startsWith("micro") : q === "colectivo" ? c.kind === "bus" && !c.slot?.g?.model?.name.startsWith("micro") : c.kind === q));
      else if (q === "puertas") l = __traffic.cars.filter((c) => c.kind === "bus" && c.puertas > 0.9 && c.dwell > 2.5 && d(c) < 200);
      else if (q.startsWith("modelo:")) l = __traffic.cars.filter((c) => c.slot?.g?.model?.name === q.slice(7));
      else l = __gente.list.filter((a) => !a.oculto && (q === "con" ? a.con : q === "perro" ? a.perro : q === "chico" ? a.ropa.quien === "chico" : (a.tipo === q && a.e === "parado") || a.e === q));
      l = [...l].sort((a, b) => d(a) - d(b));
      if (!l[0]) return false;
      const o = l[0], L = o.len || 0;
      globalThis.__objetivo = o;
      globalThis.__parkedNear = d(o) + 45;
      __dibujo.v = (__dibujo.v || 0) + 1; // que los vuelva a repartir aunque el auto no se mueva
      globalThis.__lejos = L > 6 ? 0.62 * L + 4 : q === "tropa" ? 8 : ["bici", "reparto", "moto"].includes(q) ? 3.8 : 4.2;
      return { e: o.e, d: d(o) | 0, quien: o.ropa?.quien || o.especie || o.kind, y: +(o.y - __world.height(o.x, o.z)).toFixed(2), gente: __gente.list.length };
    }, q, { timeout: +(process.env.ESPERA || 25) * 1000, polling: 300 }).then((h) => h.jsonValue()).catch(() => null);
    console.log(n, q, JSON.stringify(r));
    if (!r) console.log("  no hay:", await p.evaluate(() => { const g = __gente, c = {}; for (const a of g.list) (c[a.tipo || a.e] = (c[a.tipo || a.e] || 0) + 1); return JSON.stringify({ c, zona: g.zona, hora: g.hora, grados: g.grados, lluvia: g.lluvia, max: g.max }); }));
    if (!r && !process.env.VIAJE) continue;
    await p.waitForTimeout(1600);
    await p.screenshot({ path: `${dir}/${n}-${q.replace(":", "-")}.jpg`, quality: 88, type: "jpeg" });
  }
  await p.close();
}
await b.close();
process.exit();
