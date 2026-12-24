// Auditoría de la generación: todo lo DIBUJADO (mallas e instancias, no las listas de choque) contra la calzada de TODAS las calles.
// Lo que asoma entre 0,35 y 2,6 m sobre el asfalto, a más de 0,25 m del cordón, se junta por sistema (malla, material, quién la armó).
//   node survey/auditoria.mjs salida.json [parte/partes] [nombre,lat,lon ...]     (por software; GPU=1 usa la fila de la placa)
//   node survey/auditoria.mjs resumen salida*.json
import fs from "node:fs";
import path from "node:path";
const args = process.argv.slice(2);
if (args[0] === "resumen") {
  const T = new Map(); let n = 0, m2 = 0, mal = 0;
  for (const f of args.slice(1)) for (const z of JSON.parse(fs.readFileSync(f, "utf8"))) {
    if (z.error) { console.log("SIN MEDIR", z.n, z.error); continue; }
    n++; m2 += z.m2; if (Object.keys(z.r).length) mal++;
    for (const [k, v] of Object.entries(z.r)) { const t = T.get(k) || { c: 0, z: new Set(), e: [] }; t.c += v.c; t.z.add(z.n); t.e.push(...v.e.slice(0, 2)); T.set(k, t); }
  }
  console.log(`${n} zonas, ${(m2 / 1e6).toFixed(2)} km² de calzada, ${mal} zonas con algo encima`);
  for (const [k, t] of [...T].sort((a, b) => b[1].c - a[1].c)) console.log(String(t.c).padStart(6), String(t.z.size).padStart(3) + " zonas", k, "\n          ", t.e.slice(0, 4).join("  "));
  process.exit();
}
// La muestra: variada a mano (ciudad, autopista, sierra, costa, pueblo, campo) y al azar entre las teselas con datos de OSM.
const FIJAS = `obelisco,-34.6048,-58.3813 palermo,-34.5845,-58.4290 flores,-34.6290,-58.4640 lugano,-34.6760,-58.4720 lomas,-34.7610,-58.4040 moron,-34.6530,-58.6200 escobar,-34.3475,-58.7975 pilar,-34.4590,-58.9140 panamericana,-34.4790,-58.5620 gralpaz,-34.5452,-58.4891 laplata,-34.9215,-57.9545 cordoba,-31.4135,-64.1836 nuevacba,-31.4270,-64.1870 carlospaz,-31.4210,-64.4990 cumbres,-31.6120,-64.8413 rosario,-32.9468,-60.6393 funes,-32.9110,-60.8120 santafe,-31.6330,-60.7000 mendoza,-32.8895,-68.8450 chacras,-32.9850,-68.8770 potrerillos,-32.9560,-69.1900 sanjuan,-31.5370,-68.5250 tucuman,-26.8300,-65.2050 salta,-24.7890,-65.4100 jujuy,-24.1850,-65.2990 lipan,-23.6943,-65.6341 resistencia,-27.4510,-58.9860 corrientes,-27.4690,-58.8300 posadas,-27.3670,-55.8960 eldorado,-26.4050,-54.6240 parana,-31.7330,-60.5290 mdp,-38.0030,-57.5430 pinamar,-37.1100,-56.8610 tandil,-37.3280,-59.1360 bahia,-38.7180,-62.2660 neuquen,-38.9520,-68.0590 bariloche,-41.1335,-71.3103 sietelagos,-40.6064,-71.6452 comodoro,-45.8640,-67.4820 trelew,-43.2530,-65.3090 gallegos,-51.6230,-69.2160 ushuaia,-54.8060,-68.3040 lincoln,-34.8650,-61.5290 bolivar,-36.2300,-61.1130 junin,-34.5850,-60.9490`.split(" ");
function azar(cuantas) {
  let s = 20261222; const r = () => ((s = (s * 48271) % 2147483647), s / 2147483647), out = [];
  const files = fs.readdirSync("public/osm").sort();
  while (out.length < cuantas) {
    const f = files[Math.floor(r() * files.length)], d = JSON.parse(fs.readFileSync("public/osm/" + f, "utf8")), k = ["c", "g", "b", "l", "t"].find((k) => d[k]?.length >= 2 && r() < 0.6);
    if (!k) continue;
    const [i, j] = f.slice(0, -5).split("-").map(Number), q = 2 * Math.floor((r() * d[k].length) / 2), N = 2048, x = (i + d[k][q] / 65536) / N, y = (j + d[k][q + 1] / 65536) / N;
    if (!Number.isFinite(x + y) || typeof d[k][q] !== "number") continue;
    out.push(`azar${out.length},${((Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI).toFixed(5)},${(x * 360 - 180).toFixed(5)}`);
  }
  return out;
}
const [parte, partes] = (args[1] || "0/1").split("/").map(Number), propias = args.slice(2);
const puntos = propias.length ? propias : [...FIJAS, ...azar(+(process.env.AZAR || 20))].slice(+(process.env.DESDE || 0)).filter((_, i) => i % partes === parte); // DESDE=26: saltear las primeras 26
if (process.env.GPU) await import("./turno-gpu.mjs");
const { chromium } = await import("playwright");
const abrir = () => chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
let b = await abrir();
const todo = [];
fs.mkdirSync(path.dirname(args[0]), { recursive: true });
export const medir = () => {
  const W = __world, c = __car, R = 420, grid = new Map(), calles = new Set(), key = (a, b) => a * 100003 + b;
  // El pavimento DIBUJADO (asfalto, hormigón y tierra: addRoads en world.js, orden 2) en celdas de 0,5 m, con su altura. Cuenta
  // sólo lo que está a más de medio metro del borde; `hondo`, a más de un metro y medio.
  const crudo = new Map(), CEL = 2;
  __scene.traverse((o) => {
    if (!o.isMesh || o.renderOrder !== 2 || !/world\.js/.test(o.quien || "") || !o.visible || o.material.name === "aeropuerto") return; // la plataforma de un aeropuerto lleva aviones encima
    const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count, M = o.matrixWorld.elements;
    o.updateWorldMatrix(true, false); calles.add(o);
    for (let k = 0; k + 2 < n; k += 3) {
      const t = [0, 1, 2].map((e) => { const q = I ? I.getX(k + e) : k + e; return [P.getX(q) + M[12], P.getY(q) + M[13], P.getZ(q) + M[14]]; });
      const [A, B, C] = t, x0 = Math.min(A[0], B[0], C[0]), x1 = Math.max(A[0], B[0], C[0]), z0 = Math.min(A[2], B[2], C[2]), z1 = Math.max(A[2], B[2], C[2]);
      if (x1 < c.x - R || x0 > c.x + R || z1 < c.z - R || z0 > c.z + R) continue;
      const D = (B[2] - C[2]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[2] - C[2]);
      if (Math.abs(D) < 1e-6) continue;
      for (let u = Math.floor(x0 * CEL); u <= Math.floor(x1 * CEL); u++) for (let w = Math.floor(z0 * CEL); w <= Math.floor(z1 * CEL); w++) {
        const x = (u + 0.5) / CEL, z = (w + 0.5) / CEL, a = ((B[2] - C[2]) * (x - C[0]) + (C[0] - B[0]) * (z - C[2])) / D, b = ((C[2] - A[2]) * (x - C[0]) + (A[0] - C[0]) * (z - C[2])) / D;
        if (a < -1e-3 || b < -1e-3 || a + b > 1.001) continue;
        const y = a * A[1] + b * B[1] + (1 - a - b) * C[1], q = key(u, w), v = crudo.get(q);
        if (v === undefined || y < v) crudo.set(q, y);
      }
    }
  });
  // A la misma altura (1,2 m): el borde de una calle debajo de un viaducto no está "adentro" de la calzada (Jujuy).
  const lleno = (u, w, r) => { const y0 = crudo.get(key(u, w)); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const y = crudo.get(key(u + a, w + b)); if (y === undefined || Math.abs(y - y0) > 1.2) return false; } return true; };
  for (const [q, y] of crudo) { const u = Math.floor((q + 50000) / 100003), w = q - u * 100003; if (lleno(u, w, 1)) grid.set(q, [y, null, u, w]); }
  const r = {}, V = __camera.position.constructor, v = new V(), a = new V(), d = new V(), vistos = new Set();
  // Lo que se mueve o está a propósito: tránsito, gente, el auto, efectos, agua, cielo, barreras y conos.
  const fuera = /efectos|cielo|agua|lluvia|horizon|Peaje|barrera|control|cono|gente|animal|picada|rally|marca|transito|baliza|motos |estacionad|lampara|MeshPhysicalMaterial/i;
  const medidas = (g) => { if (!g.boundingBox) g.computeBoundingBox(); const q = g.boundingBox; return [q.max.x - q.min.x, q.max.y - q.min.y, q.max.z - q.min.z].map((n) => n.toFixed(1)).join("×"); };
  const nombre = (o) => { const p = []; for (let q = o; q && q !== __scene; q = q.parent) if (q.name) p.push(q.name); const g = o.geometry; return [p.join("<"), o.material?.name || o.material?.type, o.isInstancedMesh ? "inst " + g.type + (g.parameters ? JSON.stringify(g.parameters).replace(/"|[{}]/g, "").slice(0, 40) : " " + g.attributes.position.count + "v") + " " + medidas(g) + (o.castShadow ? " s" : "") + " " + (o.material?.color?.getHexString?.() ?? "") : "malla", "orden" + o.renderOrder, o.quien || ""].join(" | "); };
  const anota = (o, q, x, y, z, id) => {
    const k = (lleno(q[2], q[3], 3) ? "ADENTRO " : "borde ") + nombre(o) + (o.isInstancedMesh ? "" : tinte), u = k + id + "," + Math.floor(x / 4) + "," + Math.floor(z / 4);
    if (vistos.has(u)) return; vistos.add(u);
    const t = (r[k] ??= { c: 0, e: [] }); t.c++;
    if (t.e.length < 6) t.e.push(W.ll(x, z).map((n) => n.toFixed(6)).join(",") + ` +${(y - q[0]).toFixed(1)}m`);
  };
  let tinte = ''; const hex = (o, i) => { const C = o.geometry.attributes.color; return C ? ' #' + [C.getX(i), C.getY(i), C.getZ(i)].map((n) => Math.round(255 * (n <= 0.0031308 ? n * 12.92 : 1.055 * n ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0')).join('') : ''; };
  const punto = (o, p, id) => { if (/foliage/.test(o.quien) && o.geometry?.type === 'PlaneGeometry') return false; /* la copa plana de lejos */ const q = grid.get(key(Math.floor(p.x * 2), Math.floor(p.z * 2))); if (!q) return false; const y = p.y - q[0]; if (y < 0.35 || y > (/foliage/.test(o.quien) ? 1.8 : 2.2)) return false; anota(o, q, p.x, p.y, p.z, id); return true; };
  const raices = new Set([...W.tiles.values()].map((t) => t.group));
  const mallas = [], lejano = __world.horizon?.far || globalThis.__horizon?.far;
  for (const g of [...raices, ...__scene.children.filter((g) => !raices.has(g) && !g.isLight && g !== __coche && !g.isCamera)]) g.traverse((o) => { if (o.isMesh && o.renderOrder !== -2 && o.visible && o.geometry?.attributes?.position && !fuera.test(nombre(o)) && !/v 1\.[5-9]×1\.\d×[345]\.\d/.test(nombre(o))) mallas.push(o); });
  let lejos = 0;
  for (const o of mallas) {
    o.updateWorldMatrix(true, false);
    const P = o.geometry.attributes.position, I = o.geometry.index;
    if (o.isInstancedMesh) {
      const M = o.matrixWorld.clone(), paso = Math.max(1, Math.floor(P.count / 160));
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, M); M.premultiply(o.matrixWorld);
        const e = M.elements; if (Math.abs(M.determinant()) < 1e-9) continue; if (Math.hypot(e[12] - c.x, e[14] - c.z) > R + 10) { lejos++; continue; }
        for (let k = 0; k < P.count; k += paso) if (punto(o, v.fromBufferAttribute(P, k).applyMatrix4(M), "i" + i)) break;
        // Un poste: sus vértices están sólo en las puntas.
        if (P.count < 80) for (const h of [0.6, 1.5]) if (Math.hypot(e[0], e[2]) < 0.5 && Math.hypot(e[8], e[10]) < 0.5 && punto(o, v.set(e[12], W.height(e[12], e[14]) + h, e[14]), "i" + i) ) break;
      }
      continue;
    }
    for (let k = 0; k < P.array.length; k++) if (!Number.isFinite(P.array[k])) { const t = (r["NaN " + nombre(o)] ??= { c: 0, e: [] }); t.c++; if (t.e.length < 3) t.e.push("vértice " + Math.floor(k / 3) + "/" + P.count + (I ? " idx" : "")); }
    o.geometry.boundingSphere || o.geometry.computeBoundingSphere();
    v.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld);
    if (Math.hypot(v.x - c.x, v.z - c.z) > R + o.geometry.boundingSphere.radius * 1.5) continue;
    const n = I ? I.count : P.count, id = (k) => (I ? I.getX(k) : k);
    for (let k = 0; k + 2 < n; k += 3) for (let e = 0; e < 3; e++) {
      a.fromBufferAttribute(P, id(k + e)).applyMatrix4(o.matrixWorld);
      if (Math.abs(a.x - c.x) > R || Math.abs(a.z - c.z) > R) continue;
      d.fromBufferAttribute(P, id(k + ((e + 1) % 3))).applyMatrix4(o.matrixWorld);
      tinte = o.renderOrder ? '' : hex(o, id(k + e));
      const L = Math.min(24, Math.ceil(a.distanceTo(d) / 0.8)) || 1;
      for (let f = 0; f < L; f++) if (punto(o, v.lerpVectors(a, d, f / L), "")) break;
    }
  }
  // Troncos y choques (lo que frena al auto, se vea o no) en el pavimento.
  const suma = (k, x, z) => { const q = grid.get(key(Math.floor(x * 2), Math.floor(z * 2))); if (!q) return; k = (lleno(q[2], q[3], 3) ? "ADENTRO " : "borde ") + k; const u = k + Math.floor(x / 4) + "," + Math.floor(z / 4); if (vistos.has(u)) return; vistos.add(u); const t = (r[k] ??= { c: 0, e: [] }); t.c++; if (t.e.length < 6) t.e.push(W.ll(x, z).map((n) => n.toFixed(6)).join(",")); };
  for (const t of W.tiles.values()) for (const l of t.treePosts?.values() || []) for (const q of l) if (!q[3]?.hidden) suma("TRONCO " + (q[3]?.estimated ? "estimado" : q[3]?.forest > 0.6 ? "bosque" : q[3]?.quinta ? "quinta" : "medido/campo"), q[0], q[1]);
  const fuentes = [["distrito", W.district], ...(W.pistas || []).map((q) => ["pista", q]), ...(W.hitos || []).map((q) => ["hito " + (q.nombre || q.name || ""), q])];
  for (const t of W.tiles.values()) fuentes.push(["pueblo", t.pueblo], ["vereda", t.barrio], ["casas", t.neighborhood], ["vivo", t.vivo], ["roadside", t.roadside], ...t.stations.map((q) => ["estación", q]), ...(t.costados || []).map((q) => ["costado", q]));
  const cuales = fuentes.filter((f) => f[1]?.obstacles);
  for (const [, q] of grid) {
    if (q[2] % 4 || q[3] % 4) continue;
    const x = (q[2] + 0.5) / 2, z = (q[3] + 0.5) / 2, os = W.obstacles(x, z, 1);
    for (const o of os) {
      if (o.peaje || o[5] || o[4] === 0.62 || o[4] === 0.35) continue; // estacionados, contenedores y motos junto al cordón
      for (const f of [0, 0.25, 0.5, 0.75, 1]) {
        const ox = o[0] + (o[2] - o[0]) * f, oz = o[1] + (o[3] - o[1]) * f;
        if (!grid.has(key(Math.floor(ox * 2), Math.floor(oz * 2)))) continue;
        const de = cuales.find((f) => { const l = []; f[1].obstacles(x, z, 1, l); return l.some((e) => Math.abs(e[0] - o[0]) + Math.abs(e[1] - o[1]) < 0.01); });
        suma("CHOQUE " + (de?.[0] || "poste/cerco"), ox, oz);
      }
    }
  }
  // Suelo que falta: alturas que no son un número, en todas las teselas cargadas (cada 10 m).
  for (const [k, t] of W.tiles) { let n = 0, e; for (let x = t.X + 5; x < t.X + W.size; x += 10) for (let z = t.Z + 5; z < t.Z + W.size; z += 10) if (!Number.isFinite(t.height(x, z))) (n++, (e ??= W.ll(x, z).map((n) => n.toFixed(6)).join(","))); if (n) r["SIN SUELO tesela " + k] = { c: n, e: [e] }; }
  return { m2: grid.size / 4, calles: calles.size, r };
};
for (const [i, a] of puntos.entries()) {
  const [n, lat, lon] = a.split(","), t0 = Date.now();
  if (i && i % 4 === 0) { await b.close(); b = await abrir(); }
  const p = await b.newPage({ viewport: { width: 240, height: 140 } });
  // Sin dibujar: sólo importa lo que se armó (de 130 s por zona a una fracción).
  if (!process.env.GPU) await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); v.compileAsync = async (o) => o; } }); });
  // Quién agregó cada pieza a la escena: archivo y línea de los tres llamadores de afuera de three.
  await p.addInitScript(() => {
    Error.stackTraceLimit = 14;
    const parche = (o) => {
      let P = o; while (P && !Object.hasOwn(P, "add")) P = Object.getPrototypeOf(P);
      while (P && Object.getPrototypeOf(P) && "add" in Object.getPrototypeOf(P)) { P = Object.getPrototypeOf(P); while (!Object.hasOwn(P, "add")) P = Object.getPrototypeOf(P); }
      if (P.add.quien) return;
      const add = P.add;
      P.add = function (...a) {
        const q = new Error().stack.split("\n").slice(2).map((l) => l.match(/\/([\w-]+\.js)[^:]*:(\d+)/)).filter((m) => m && !/^(three|chunk)/.test(m[1])).slice(0, 3).map((m) => m[1] + ":" + m[2]).join(" < ");
        for (const k of a) if (k?.isMesh) k.quien ??= q;
        return add.apply(this, a);
      };
      P.add.quien = true;
    };
    let e; Object.defineProperty(globalThis, "__scene", { configurable: true, get: () => e, set(v) { e = v; parche(v); } });
  });
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=alta&hora=14&policia=0`, { waitUntil: "commit", timeout: 60000 });
    await p.waitForFunction(() => document.querySelector("#coords")?.textContent && __world.tile(__car.x, __car.z)?.cover, undefined, { timeout: 110000 });
    await p.waitForFunction(() => __world.tile(__car.x, __car.z)?.ortho, undefined, { timeout: 12000 }).catch(() => {});
    await p.waitForTimeout(4000);
    // Lo que se mueve, afuera.
    const r = await p.evaluate(medir);
    todo.push({ n, lat, lon, ...r });
    console.log(n, Math.round((Date.now() - t0) / 1000) + " s", Math.round(r.m2) + " m²", Object.entries(r.r).sort((x, y) => y[1].c - x[1].c).slice(0, 4).map(([k, v]) => v.c + "× " + k.slice(0, 90)).join("  ///  "));
  } catch (e) { todo.push({ n, lat, lon, error: e.message.split("\n")[0].slice(0, 120) }); console.log(n, "FALLÓ", e.message.split("\n")[0].slice(0, 160)); }
  fs.writeFileSync(args[0], JSON.stringify(todo));
  await p.close().catch(() => {});
}
await b.close();
