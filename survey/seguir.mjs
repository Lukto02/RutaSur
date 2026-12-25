// Sigue todas las calles cargadas en cada lugar, como las hace un auto, y anota los defectos de la calzada:
//   hueco    el auto tiene piso y no hay asfalto dibujado          escalon  salto de altura en un empalme (> 12 cm)
//   quiebre  cambio de pendiente brusco (> 9 % en un empalme)      ancho    cambia más de 2 m de golpe, misma calle, sin cruce
//   piso     asfalto / hormigón / tierra que alterna en < 60 m     encima   dos calzadas pisándose con 15 cm a 1,5 m de diferencia
//   codo     más de 50° de golpe en ruta o autopista               tapada   el terreno pasa por arriba del asfalto
//   GPU=1 node survey/seguir.mjs salida.json nombre,lat,lon …      node survey/seguir.mjs resumen salida*.json
import { readFileSync, writeFileSync } from "node:fs";
const [sal, ...L] = process.argv.slice(2);
if (sal === "resumen") {
  const T = {}; let km = 0, n = 0;
  for (const f of L) for (const z of JSON.parse(readFileSync(f, "utf8"))) { if (z.error) { console.log("SIN MEDIR", z.n, z.error); continue; } n++; km += z.km; for (const d of z.d) ((T[d.t] ??= {})[d.c] ??= []).push({ ...d, n: z.n }); }
  console.log(`${n} lugares, ${km.toFixed(0)} km`);
  for (const [t, C] of Object.entries(T)) { console.log(t, Object.values(C).reduce((a, b) => a + b.length, 0)); for (const [c, l] of Object.entries(C).sort((a, b) => b[1].length - a[1].length).slice(0, 7)) { l.sort((a, b) => b.v - a.v); console.log("   ", String(l.length).padStart(4), c.padEnd(26), l.slice(0, 4).map((d) => `${d.n} ${d.v} ${d.p}`).join(" | ")); } }
  process.exit();
}
await import("./turno-gpu.mjs"); const { chromium } = await import("playwright");
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), todo = [];
const medir = async () => {
  const { deckAt } = await import("/src/calles/bridges.js"), W = __world, c = __coche.position, R = 380, CEL = 2, D = [], K = (a, b) => a * 100003 + b;
  let hechos = 0;
  const pav = new Map(), suelo = new Map();
  const pintar = (o, G, alto) => {
    o.updateWorldMatrix(true, false);
    const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count, M = o.matrixWorld.elements, q = [0, 0, 0];
    for (let k = 0; k + 2 < n; k += 3) {
      for (let e = 0; e < 3; e++) q[e] = I ? I.getX(k + e) : k + e;
      const A = q.map((i) => [P.getX(i) * M[0] + P.getZ(i) * M[8] + M[12], P.getY(i) * (M[5] || 1) + M[13], P.getX(i) * M[2] + P.getZ(i) * M[10] + M[14]]), [a, b2, d] = A;
      const x0 = Math.min(a[0], b2[0], d[0]), x1 = Math.max(a[0], b2[0], d[0]), z0 = Math.min(a[2], b2[2], d[2]), z1 = Math.max(a[2], b2[2], d[2]);
      if (x1 < c.x - R || x0 > c.x + R || z1 < c.z - R || z0 > c.z + R || x1 - x0 > 400) continue;
      const E = (b2[2] - d[2]) * (a[0] - d[0]) + (d[0] - b2[0]) * (a[2] - d[2]); if (Math.abs(E) < 1e-6) continue;
      for (let u = Math.floor(x0 * CEL); u <= Math.floor(x1 * CEL); u++) for (let w = Math.floor(z0 * CEL); w <= Math.floor(z1 * CEL); w++) {
        const x = (u + 0.5) / CEL, z = (w + 0.5) / CEL, f = ((b2[2] - d[2]) * (x - d[0]) + (d[0] - b2[0]) * (z - d[2])) / E, g = ((d[2] - a[2]) * (x - d[0]) + (a[0] - d[0]) * (z - d[2])) / E;
        if (f < -0.02 || g < -0.02 || f + g > 1.02) continue;
        const y = f * a[1] + g * b2[1] + (1 - f - g) * d[1], k2 = K(u, w), l = G.get(k2);
        if (alto) { if (l === undefined || y > l) G.set(k2, y); } else if (!l) G.set(k2, [y]); else if (!l.some((v) => Math.abs(v - y) < 0.03)) l.push(y);
      }
    }
  };
  const L = []; __scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.visible && o.renderOrder === 2 && !/^(aeropuerto|agua|arroyo|orilla|lecho)/.test(o.material?.name || "")) L.push(o); }); // el agua de un canal bajo la calle no es otra calzada
  for (const o of L) { pintar(o, pav, false); if (++hechos % 6 === 0) await new Promise((r) => setTimeout(r)); }
  const anota = (t, r, v, x, z) => {
    const c2 = r[5] + (r.ramp ? "+rama" : "") + (r.bridge ? "+puente" : "") + (r.dirt ? "+tierra" : "");
    if (D.some((d) => d.t === t && Math.hypot(d.x - x, d.z - z) < 25)) { const d = D.find((d) => d.t === t && Math.hypot(d.x - x, d.z - z) < 25); d.m++; if (v > d.v) d.v = +v.toFixed(2); return; }
    D.push({ t, c: c2, v: +v.toFixed(2), m: 1, x, z, p: W.ll(x, z).map((q) => q.toFixed(5)).join(",") });
  };
  const nudo = new Map(), kn = (x, z) => Math.round(x * 4) + "," + Math.round(z * 4);
  let km = 0; const mias = [];
  for (const t of W.tiles.values()) for (const r of t.roads || []) {
    if (r[5] === "path" || r[5] === "footway" || r.foso) continue;
    const mx = (r[0] + r[2]) / 2, mz = (r[1] + r[3]) / 2;
    if (W.tile(mx, mz) !== t) continue; mias.push(r);
    for (const [x, z, p] of [[r[0], r[1], 0], [r[2], r[3], 1]]) { const k = kn(x, z); nudo.has(k) || nudo.set(k, []); nudo.get(k).push([r, p]); }
  }
  // Una tesela que todavía no dibujó sus calles no cuenta (daba cuadras enteras de "hueco").
  const listas = new Map(), armada = (t) => { if (!listas.has(t)) { let n = 0, si = 0; for (const r of mias) { const x = (r[0] + r[2]) / 2, z = (r[1] + r[3]) / 2; if (W.tile(x, z) !== t || Math.hypot(x - c.x, z - c.z) > R - 30) continue; n++; if (pav.has(K(Math.floor(x * CEL), Math.floor(z * CEL)))) si++; } listas.set(t, si > n * 0.6); } return listas.get(t); };
  const alto = (r, x, z) => W.height(x, z) + deckAt(r, x, z);
  for (const r of mias) {
    const len = Math.hypot(r[2] - r[0], r[3] - r[1]); if (len < 0.5) continue; const dx = (r[2] - r[0]) / len, dz = (r[3] - r[1]) / len;
    if (Math.hypot((r[0] + r[2]) / 2 - c.x, (r[1] + r[3]) / 2 - c.z) > R - 30) continue; km += len / 1000;
    if (!armada(W.tile((r[0] + r[2]) / 2, (r[1] + r[3]) / 2))) continue;
    for (let d = 1; d < len; d += 2) for (const o of [0, -r[4] / 2 + 0.8, r[4] / 2 - 0.8]) {
      const x = r[0] + dx * d - dz * o, z = r[1] + dz * d + dx * o, y = alto(r, x, z), l = pav.get(K(Math.floor(x * CEL), Math.floor(z * CEL)));
      if (!l || !l.some((v) => Math.abs(v - y) < 0.6)) { if (r[5] !== "track") anota("hueco", r, l ? Math.min(...l.map((v) => Math.abs(v - y))) : 9, x, z); }
      else { const m = Math.max(...l.filter((v) => Math.abs(v - y) < 0.6)), ab = l.filter((v) => Math.abs(v - y) < 1.5); const s = Math.max(...ab) - Math.min(...ab); if (s > 0.15 && r[5] !== "track") anota("encima", r, s, x, z); if (!deckAt(r, x, z) && W.height(x, z) - m > 0.1) anota("tapada", r, W.height(x, z) - m, x, z); }
    }
  }
  const grande = /^(motorway|trunk|primary|secondary)$/;
  for (const N of nudo.values()) for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) {
    const [a, p] = N[i], [b2, q] = N[j], x = a[p * 2], z = a[p * 2 + 1]; if (Math.hypot(x - c.x, z - c.z) > R - 30) continue;
    const s = Math.abs(deckAt(a, x, z) - deckAt(b2, x, z)); if (s > 0.12) anota("escalon", a, s, x, z);
    const rum = (r, p) => { const l = Math.hypot(r[2] - r[0], r[3] - r[1]) || 1, e = p ? -1 : 1; return [(e * (r[2] - r[0])) / l, (e * (r[3] - r[1])) / l, l]; }, u = rum(a, p), v = rum(b2, q), cos = u[0] * v[0] + u[1] * v[1];
    if (cos > -0.6) { if (N.length === 2 && cos > -0.64 && grande.test(a[5]) && a[5] === b2[5] && !a.ramp && u[2] > 6 && v[2] > 6 && (a.campo || a[5] === "motorway")) anota("codo", a, (180 - Math.acos(cos) * 180 / Math.PI), x, z); continue; }
    const h = (r, u) => { const m = Math.min(5, u[2]); return (alto(r, x + u[0] * m, z + u[1] * m) - alto(r, x, z)) / m; }, k = Math.abs(h(a, u) + h(b2, v)); if (k > 0.09) anota("quiebre", a, k, x, z);
    if (N.length === 2 && !a.oneway === !b2.oneway && Math.abs(a[4] - b2[4]) > 2 && !a.cuna && !b2.cuna && a[5] !== "track" && b2[5] !== "track") anota("ancho", a[4] < b2[4] ? a : b2, Math.abs(a[4] - b2[4]), x, z);
    const tipo = (r) => r.dirt ? "tierra" : r.sett ? "adoquin" : r.concrete ? "hormigon" : "asfalto";
    if (tipo(a) !== tipo(b2) && a[5] === b2[5] && !!a.ramp === !!b2.ramp && !a.bridge && !b2.bridge) for (const [r, pr] of [[a, p], [b2, q]]) { // el tramo distinto dura poco: del otro lado vuelve
      let act = r, e = 1 - pr, largo = Math.hypot(r[2] - r[0], r[3] - r[1]);
      for (let g = 0; g < 8 && largo < 60; g++) { const O = (nudo.get(kn(act[e * 2], act[e * 2 + 1])) || []).filter(([o]) => o !== act && o[5] === r[5]).find(([o, po]) => { const m = rum(act, e), w = rum(o, po); return m[0] * w[0] + m[1] * w[1] < -0.8; }); if (!O) break; if (tipo(O[0]) !== tipo(r)) { anota("piso", r, largo, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2); break; } act = O[0]; e = 1 - O[1]; largo += Math.hypot(act[2] - act[0], act[3] - act[1]); }
    }
  }
  return { km, mallas: L.length, d: D.map(({ x, z, ...d }) => d) };
};
for (const l of L) {
  const [n, lat, lon] = l.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14&policia=0&trafico=0`, { waitUntil: "commit", timeout: 60000 });
    await p.waitForFunction(() => globalThis.__world && globalThis.__coche && [...__world.tiles.values()].some((t) => t.stations && t.group) && !__world.pending.size, undefined, { timeout: +process.env.ESPERA || 45000 });
    await p.waitForTimeout(+(process.env.ESPERA || 5000));
    // Hasta que dejen de aparecer calles (las teselas de alrededor siguen armándose un rato): 5 s iguales, a lo sumo 40.
    for (let k = 0, antes = -1, igual = 0; k < 16 && igual < 2; k++) { const n = await p.evaluate(() => { let n = 0; __scene.traverse((o) => { if (o.isMesh && o.renderOrder === 2) n += o.geometry.attributes.position.count; }); return n + __world.pending.size; }); igual = n === antes ? igual + 1 : 0; antes = n; await p.waitForTimeout(2500); }
    const r = await p.evaluate(medir); todo.push({ n, ...r }); console.log(n, r.km.toFixed(1) + " km", r.mallas, JSON.stringify(r.d.reduce((a, d) => ((a[d.t] = (a[d.t] || 0) + 1), a), {})));
  } catch (e) { todo.push({ n, error: e.message.slice(0, 160) }); console.log(n, "ERROR", e.message.slice(0, 160)); }
  await p.close(); writeFileSync(sal, JSON.stringify(todo));
}
await b.close(); process.exit();
