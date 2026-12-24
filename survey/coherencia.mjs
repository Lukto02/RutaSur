// Coherencia de calles y veredas en una muestra de puntos, medida sobre lo que el juego armó de verdad (con la ortofoto):
//  - saltos de ancho (> 0,5 m) entre tramos seguidos de una misma calle, por km (calles con nombre, sin ramas ni puentes);
//  - vereda: % del largo de los costados urbanos que la tiene, y metros cortados (falta en un costado de una calle que en
//    más de la mitad de su largo la lleva);
//  - cambios por km de con vereda a sin vereda a mitad de cuadra, y entre los dos tipos (la de pave y la de barrio.js);
//  - frentes vacíos: % de los frentes urbanos sin casa a 25 m, ni cerco, ni un uso del suelo que lo explique.
//   GPU=1 PUERTO=5197 node survey/coherencia.mjs carpeta puntos.json [desde] [hasta]
// puntos.json: [[nombre, lat, lon, rumbo], ...]. Escribe carpeta/<nombre>.json, <nombre>-calle.jpg y <nombre>-cenital.jpg
// (la ortofoto al lado). FOTOS=0 sólo mide. El resumen: node survey/coherencia.mjs resumen carpeta [otra carpeta]
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
const [dir, file, from = 0, to = 1e9] = process.argv.slice(2);
if (dir === "resumen") {
  const carpetas = process.argv.slice(3),
    datos = carpetas.map((d) => Object.fromEntries(readdirSync(d).filter((f) => f.endsWith(".json")).map((f) => [f.slice(0, -5), JSON.parse(readFileSync(d + "/" + f, "utf8"))])));
  const nombres = Object.keys(datos[0]).filter((n) => datos.every((d) => d[n]));
  const fila = (s) => [s.saltos / s.km, s.pequenos / s.km, (100 * s.con) / s.lado, s.cortada, s.cortes / (s.lado / 1000), s.tipos / (s.lado / 1000), (100 * s.vacios) / s.frentes];
  const titulos = ["saltos/km", "calle/km", "vereda %", "cortada m", "cortes/km", "tipos/km", "vacíos %"];
  console.log("".padEnd(12) + titulos.map((t) => t.padStart(carpetas.length > 1 ? 16 : 11)).join(""));
  const suma = datos.map(() => ({}));
  for (const n of [...nombres, "TODOS"]) {
    if (n !== "TODOS") datos.forEach((d, k) => { for (const c in d[n]) if (typeof d[n][c] === "number") suma[k][c] = (suma[k][c] || 0) + d[n][c]; });
    const v = (n === "TODOS" ? suma : datos.map((d) => d[n])).map(fila);
    console.log(n.padEnd(12) + titulos.map((_, k) => v.map((f) => f[k].toFixed(k === 3 ? 0 : 1)).join(" → ").padStart(carpetas.length > 1 ? 16 : 11)).join(""));
  }
  process.exit();
}
await import("./turno-gpu.mjs");
const { chromium } = await import("playwright");
const { orthoLayers } = await import("../src/mapa/ortho.js");
mkdirSync(dir, { recursive: true });
const puntos = JSON.parse(readFileSync(file, "utf8")).slice(+from, +to),
  fotos = process.env.FOTOS !== "0";
async function ortho(lat, lon, r) {
  const R = 6378137, mx = (R * lon * Math.PI) / 180, my = R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)), d = r / Math.cos((lat * Math.PI) / 180);
  const i = Math.floor(((lon + 180) / 360) * 16384), j = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 16384);
  const url = "https://imagenes.ign.gob.ar/geoserver/ows?service=WMS&version=1.1.1&request=GetMap&layers=" + orthoLayers(i, j).join(",") + "&styles=&srs=EPSG:3857&bbox=" + [mx - d, my - d, mx + d, my + d].map((v) => v.toFixed(2)).join(",") + "&width=760&height=760&format=image/jpeg";
  return Buffer.from(await (await fetch(url)).arrayBuffer());
}
// Corre en la página: mide a 300 m del auto.
function medir() {
  const w = globalThis.__world, p = globalThis.__p ?? { x: globalThis.__camera.position.x, z: globalThis.__camera.position.z }, R = 300;
  const s = { km: 0, saltos: 0, pequenos: 0, lado: 0, con: 0, cortada: 0, cortes: 0, tipos: 0, frentes: 0, vacios: 0, lista: [], huecos: [] };
  const N = [];
  for (const t of w.tiles.values()) {
    if (!t.barrio && !t.ground) continue;
    t.barrio?.update(p.x, p.z, Infinity, null, 1e9);
    const X = t.X, Z = t.Z, S = w.size, en = (x, z) => x >= X && x < X + S && z >= Z && z < Z + S;
    const clases = ["minor", "tertiary", "secondary", "primary"], ends = new Map();
    const calles = t.roads.filter((r) => clases.includes(r[5]) && !r.ramp && !r.bridge && !r.ring && !r.private);
    for (const r of calles) for (const k of [0, 2]) { const c = Math.round(r[k] * 2) + "," + Math.round(r[k + 1] * 2); (ends.get(c) || ends.set(c, []).get(c)).push([r, k]); }
    const nudos = new Map();
    for (const r of t.roads) for (const k of [0, 2]) { const c = Math.round(r[k] / 1.5) + "," + Math.round(r[k + 1] / 1.5); nudos.set(c, (nudos.get(c) || 0) + 1); }
    // Saltos de ancho, en toda la tesela.
    for (const r of calles) if (r.name && en((r[0] + r[2]) / 2, (r[1] + r[3]) / 2)) s.km += Math.hypot(r[2] - r[0], r[3] - r[1]) / 1000;
    for (const [c, l] of ends) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const [a, ka] = l[i], [b, kb] = l[j];
      if (!a.name || a.name !== b.name || !a.oneway !== !b.oneway || !en(a[ka], a[ka + 1])) continue;
      const la = Math.hypot(a[2] - a[0], a[3] - a[1]), lb = Math.hypot(b[2] - b[0], b[3] - b[1]), sa = ka ? 1 : -1, sb = kb ? 1 : -1;
      if (((a[2] - a[0]) * (b[2] - b[0]) + (a[3] - a[1]) * (b[3] - b[1])) * sa * sb / la / lb > -0.9) continue;
      if (a.foso || b.foso) continue; // la boca de una trinchera es angosta de verdad
      const d = Math.abs(a[4] - b[4]);
      if (d > 0.5) { a[5] === b[5] ? s.saltos++ : s.pequenos++; s.lista.push([a.name, a[5], b[5], +a[4].toFixed(1), +b[4].toFixed(1), a.lanes || 0, b.lanes || 0, !!a.dirt, !!b.dirt, ...w.ll(a[ka], a[ka + 1]).map((v) => +v.toFixed(5))]); }
    }
    // Veredas y frentes, donde están armadas las celdas.
    const casas = t.neighborhood, celdas = t.barrio ? [...t.barrio.cells.values()].filter((c) => c.ground) : [];
    const alto = (x, z, y) => {
      if (t.ground?.at(x, z, y) > y + 0.05) return 1;
      for (const c of celdas) if (Math.abs(x - c.x) < 130 && Math.abs(z - c.z) < 130 && c.ground.at(x, z, y) > y + 0.05) return 2;
      return 0;
    };
    const casaEn = (x, z) => { for (const [u, v] of [[0, 0], [-40, 0], [40, 0], [0, -40], [0, 40]]) { const h = casas?.cells.get(Math.floor((x + u) / 128) + "," + Math.floor((z + v) / 128))?.houses; if (h?.some((q) => Math.hypot(q.x - x, q.z - z) < Math.sqrt(q.area || 100) * 0.6 + 4)) return true; } return false; };
    const cerco = (x, z) => celdas.some((c) => (c.edges || []).some((e) => { if (e[5]) return false; const dx = e[2] - e[0], dz = e[3] - e[1], l = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((x - e[0]) * dx + (z - e[1]) * dz) / l)); return Math.hypot(e[0] + dx * k - x, e[1] + dz * k - z) < 4; }));
    const lados = new Map();
    for (const r of calles) {
      const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
      if (r.dirt || r.wild || r.start || r.end || r.urb < 1 || L < 8) continue;
      const dx = (r[2] - r[0]) / L, dz = (r[3] - r[1]) / L;
      for (const q of [-1, 1]) {
        if (r.facing?.[q < 0 ? 0 : 1] || r.island === q) continue;
        let antes = null;
        const id = (r.name || r[5]) + "|" + ((dx > 0 || (dx === 0 && dz > 0) ? q : -q));
        for (let k = 0; k < L; k += 2) {
          const x = r[0] + dx * k, z = r[1] + dz * k, o = r[4] / 2 + 2, px = x - q * o * dz, pz = z + q * o * dx;
          if (Math.hypot(x - p.x, z - p.z) > R || !en(px, pz)) { antes = null; continue; }
          // Las bocacalles no cuentan.
          if (t.roads.some((c) => c !== r && px > c[6] - 9 && px < c[7] + 9 && pz > c[8] - 9 && pz < c[9] + 9 && (() => { const a = c[2] - c[0], b = c[3] - c[1], l = a * a + b * b || 1, m = Math.max(0, Math.min(1, ((px - c[0]) * a + (pz - c[1]) * b) / l)); return Math.hypot(c[0] + a * m - px, c[1] + b * m - pz) < c[4] / 2 + 3; })())) { antes = null; continue; }
          const y = t.height(px, pz), v = alto(px, pz, y) || alto(px, pz, y + 0.25); // el terreno puede bajar atrás del cordón
          s.lado += 2;
          if (v) s.con += 2;
          if (antes !== null && antes !== v) { !antes || !v ? s.cortes++ : s.tipos++; if (s.huecos.length < 60) s.huecos.push([r.name || "", antes, v, (r.sides || []).join(""), ...w.ll(px, pz).map((n) => +n.toFixed(5))]); }
          antes = v;
          const g = lados.get(id) || lados.set(id, [0, 0]).get(id);
          g[0] += 2; if (v) g[1] += 2;
          if (k % 8 === 0) {
            s.frentes++;
            let hay = cerco(px - q * 1.5 * dz, pz + q * 1.5 * dx);
            for (let e = 3; e < 26 && !hay; e += 4) { const ax = px - q * e * dz, az = pz + q * e * dx; hay = casaEn(ax, az) || !!t.barrio?.takenAt(ax, az); }
            if (!hay) { s.vacios++; if (N.length < 40) N.push(w.ll(px, pz).map((n) => +n.toFixed(5))); }
          }
        }
      }
    }
    for (const [a, b] of lados.values()) if (b > a / 2) s.cortada += a - b;
  }
  s.vaciosEn = N;
  return s;
}
const browser = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const ctx = await browser.newContext({ viewport: { width: 1000, height: 600 } });
for (const [name, lat, lon, rumbo = 0] of puntos) {
  const t0 = Date.now(), p = await ctx.newPage();
  p.on("pageerror", (e) => console.error(name, "ERROR", e.stack.split("\n").slice(0, 4).join(" | ")));
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=alta`, { timeout: 60000 });
    await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 120000 });
    const foto = await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 45000 }).then(() => true, () => false);
    await p.addStyleTag({ content: "vite-error-overlay{display:none}" });
    await p.waitForTimeout(4000);
    await p.keyboard.press("KeyH");
    await p.waitForTimeout(400);
    if (fotos) await p.screenshot({ path: `${dir}/${name}-calle.jpg`, type: "jpeg", quality: 85 });
    const m = await p.evaluate(medir);
    m.foto = foto ? 1 : 0;
    writeFileSync(`${dir}/${name}.json`, JSON.stringify(m));
    if (fotos) {
      await p.setViewportSize({ width: 760, height: 760 });
      await p.evaluate(() => (globalThis.cenital = 90));
      await p.waitForTimeout(3500);
      const juego = await p.screenshot({ type: "jpeg", quality: 85 }), [la, lo] = await p.evaluate(() => globalThis.__world.ll(globalThis.__camera.position.x, globalThis.__camera.position.z));
      const f = `${dir}/${name}-orto.jpg`;
      if (!existsSync(f)) writeFileSync(f, await ortho(la, lo, 90));
      writeFileSync(`${dir}/${name}-cenital.jpg`, juego);
    }
    console.log(name, Math.round((Date.now() - t0) / 1000) + " s", foto ? "" : "SIN ORTOFOTO", `saltos ${m.saltos}+${m.pequenos} en ${m.km.toFixed(1)} km, vereda ${((100 * m.con) / m.lado).toFixed(0)} %, cortada ${m.cortada} m, cortes ${m.cortes}, tipos ${m.tipos}, vacíos ${((100 * m.vacios) / m.frentes).toFixed(0)} %`);
  } catch (e) {
    console.log(name, "FALLÓ", e.message.split("\n")[0]);
  }
  await p.close();
}
await browser.close();
process.exit();
