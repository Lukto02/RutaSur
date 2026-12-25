// Defectos de casas y rejas, contados sobre los datos ya armados (sin dibujar): lo que pisa calzada, vereda, vías, agua, plazas u otra casa,
// plantas degeneradas, alturas absurdas, rejas que cruzan una casa o una calle y pisos lejos del suelo.
//   PUERTO=5210 node survey/edificios-defectos.mjs salida.json nombre,lat,lon ...     LISTA=archivo PARTE=0/6: una parte de la lista
//   node survey/edificios-defectos.mjs resumen antes.json [ahora.json]
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
const [sal, ...args] = process.argv.slice(2);
if (sal === "resumen") {
  const L = args.map((f) => f.split("+").flatMap((g) => JSON.parse(readFileSync(g, "utf8")))), T = L.map((z) => { const t = {}; for (const q of z) for (const k in q.n) (t[k] ||= [0, 0]), (t[k][0] += q.n[k]), (t[k][1] += q.n[k] > 0); return t; });
  console.log(L.map((z) => `${z.length} lugares`).join(" → "));
  for (const k of [...new Set(T.flatMap(Object.keys))].sort((a, b) => (T[0][b]?.[0] || 0) - (T[0][a]?.[0] || 0))) console.log(k.padEnd(22), T.map((t) => `${t[k]?.[0] ?? 0} (${t[k]?.[1] ?? 0} lug.)`).join("  →  "), process.env.EJ ? "\n      " + L.at(-1).flatMap((q) => (q.ej[k] || []).slice(0, 2).map((e) => q.nombre + " " + e)).slice(0, +process.env.EJ).join("\n      ") : "");
  process.exit();
}
const [pa, pb] = (process.env.PARTE || "0/1").split("/").map(Number), lista = process.env.LISTA ? readFileSync(process.env.LISTA, "utf8").split(/\r?\n/).filter((q) => /^[a-z]/.test(q)).filter((_, i) => i % pb === pa) : args;
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const medir = async (q) => {
  const [nombre, lat, lon] = q.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } }), er = new Set();
  p.on("pageerror", (e) => er.add(e.message.slice(0, 160)));
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}${process.env.RAIZ || "/"}?lat=${lat}&lon=${lon}&calidad=baja&hora=14&policia=0&trafico=0${process.env.EXTRA || ""}`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world && !__world.pending.size, undefined, { timeout: +process.env.ESPERA || 90000 }).catch(() => er.add("sin terminar de cargar"));
  await p.waitForTimeout(3500);
  const r = await p.evaluate(([la, lo]) => {
    const W = __world, n = {}, ej = {}, R = 520, m = Math.cos((la * Math.PI) / 180) * 111320;
    const suma = (k, x, z, txt = "") => { n[k] = (n[k] || 0) + 1; const e = (ej[k] ||= []); if (e.length < 12) e.push(W.ll(x, z).map((v) => v.toFixed(6)).join(",") + " " + txt); };
    const en = (v, x, z) => { let c = false; for (let i = 0, j = v.length - 1; i < v.length; j = i++) if (v[i][1] > z !== v[j][1] > z && x < ((v[j][0] - v[i][0]) * (z - v[i][1])) / (v[j][1] - v[i][1]) + v[i][0]) c = !c; return c; };
    const caja = (v) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, z] of v) (a = Math.min(a, x)), (b = Math.max(b, x)), (c = Math.min(c, z)), (d = Math.max(d, z)); return [a, b, c, d]; };
    const sup = (v) => Math.abs(v.reduce((s, [x, z], k) => s + x * v[(k + 1) % v.length][1] - z * v[(k + 1) % v.length][0], 0)) / 2;
    // El punto pedido, en metros del mundo.
    let cx = 0, cz = 0; for (let k = 0; k < 6; k++) { const [a, o] = W.ll(cx, cz); cz += (a - la) * 111320; cx += (lo - o) * m; }
    const dist = (x, z, a) => { const dx = a[2] - a[0], dz = a[3] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); };
    const T = [...W.tiles.values()].filter((t) => t.roads), casas = [], grid = new Map();
    for (const t of T) for (const c of t.neighborhood?.cells.values() || []) for (const h of c.houses) { if (Math.hypot(h.x - cx, h.z - cz) > R || h.canopy) continue; const q = { h, t, b: caja(h.vertices) }; casas.push(q); for (let i = Math.floor(q.b[0] / 24); i <= Math.floor(q.b[1] / 24); i++) for (let j = Math.floor(q.b[2] / 24); j <= Math.floor(q.b[3] / 24); j++) { const k = i + "," + j; grid.has(k) ? grid.get(k).push(q) : grid.set(k, [q]); } }
    const casaEn = (x, z, no) => (grid.get(Math.floor(x / 24) + "," + Math.floor(z / 24)) || []).find((q) => q !== no && x >= q.b[0] && x <= q.b[1] && z >= q.b[2] && z <= q.b[3] && en(q.h.vertices, x, z));
    const plazas = T.flatMap((t) => (t.plazas || []).map((r) => ({ r, b: caja(r) })));
    let rieles = T.flatMap((t) => (t.barrio?.vias || []).flatMap((l) => (l.v || l).slice?.(1).map((q, i) => [...(l.v || l)[i], ...q]) || []).filter((s) => s.length === 4 && s.every(Number.isFinite)));
    n.casas = casas.length;
    for (const q of casas) {
      const { h, t } = q, v = h.vertices, A = sup(v), que = `${h.h.toFixed(1)} m, ${A.toFixed(0)} m2${h.osm ? " osm" : ""}${h.villa ? " villa" : ""}${h.relleno ? " relleno" : ""}${h.ochava ? " ochava" : ""}${h.split ? " split" : ""}`, ov = t.neighborhood.overlaps;
      // Puntos del contorno, 0,3 m para adentro.
      const P = []; let cal = 0, ser = 0, ver = 0, via = 0, agua = 0, per = 0;
      for (let k = 0; k < v.length; k++) { const a = v[k], c = v[(k + 1) % v.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]), N = Math.max(1, Math.ceil(L / 1.5)); per += L; for (let i = 0; i < N; i++) P.push([a[0] + ((c[0] - a[0]) * i) / N, a[1] + ((c[1] - a[1]) * i) / N]); }
      for (const [x, z] of P) { const r = ov(x, z, -0.2); if (r && !r.bridge && !r.ramp && r[5] !== "track") r[5] === "service" ? ser++ : cal++; else { const s = ov(x, z, 0.85); if (s && s[5] !== "service" && s[5] !== "track" && !s.bridge && !s.ramp) ver++; } if (rieles.some((s) => dist(x, z, s) < 1.6)) via++; if (W.aguaEn(x, z)) agua++; }
      if (cal) suma("casa en calzada", h.x, h.z, que + " " + cal); else if (ver > 1) suma(h.villa ? "casa de villa sin vereda" : "casa sin vereda", h.x, h.z, que + " " + ver);
      if (ser && !h.pasos) suma("casa en calle de servicio", h.x, h.z, que + " " + ser);
      if (via) suma("casa en vias", h.x, h.z, que); if (agua > P.length * 0.25) suma("casa en agua", h.x, h.z, que);
      if (plazas.some((r) => h.x > r.b[0] && h.x < r.b[1] && h.z > r.b[2] && h.z < r.b[3] && en(r.r, h.x, h.z))) suma("casa en plaza", h.x, h.z, que);
      // Encimadas: puntos de una grilla de esta planta adentro de otra (se cuenta una sola vez por par).
      const paso = Math.max(0.8, Math.sqrt(A) / 9), con = new Map(); let tot = 0;
      for (let x = q.b[0] + paso / 2; x < q.b[1]; x += paso) for (let z = q.b[2] + paso / 2; z < q.b[3]; z += paso) if (en(v, x, z)) { tot++; const o = casaEn(x, z, q); if (o) con.set(o, (con.get(o) || 0) + 1); }
      for (const [o, c] of con) { const m2 = c * paso * paso, f = c / tot; if (m2 > 6 && (A < sup(o.h.vertices) || (A === sup(o.h.vertices) && h.x < o.h.x))) suma(f > 0.6 ? "casa adentro de otra" : m2 > 15 || f > 0.25 ? "casas encimadas" : "casas que se rozan", h.x, h.z, que + ` pisa ${m2.toFixed(0)} m2 de ${o.h.h.toFixed(0)} m${o.h.osm ? " osm" : ""}${o.h.villa ? " villa" : ""}${o.h.relleno ? " relleno" : ""}${o.t !== t ? " OTRA TESELA" : ""}`); }
      // Astillas y agujas: ancho medio = 2 A / perímetro... una lonja da su ancho.
      const w = (2 * A) / per; if (A < 9) suma("planta de menos de 9 m2", h.x, h.z, que); else if (w < 2.2 / 1.6) suma("lonja (menos de 2,5 m)", h.x, h.z, que);
      let punta = 0; for (let k = 0; k < v.length; k++) { const a = v[(k + v.length - 1) % v.length], o = v[k], c = v[(k + 1) % v.length], ux = a[0] - o[0], uz = a[1] - o[1], wx = c[0] - o[0], wz = c[1] - o[1], l1 = Math.hypot(ux, uz), l2 = Math.hypot(wx, wz); if (l1 > 1.5 && l2 > 1.5 && (ux * wx + uz * wz) / l1 / l2 > Math.cos((24 * Math.PI) / 180)) punta++; } if (punta) suma("punta de menos de 24 grados", h.x, h.z, que);
      let cruza = false; for (let i = 0; i < v.length && !cruza; i++) for (let j = i + 2; j < v.length; j++) { if (i === 0 && j === v.length - 1) continue; const [a, b1] = v[i], [c, d] = v[(i + 1) % v.length], [e, f] = v[j], [g, k] = v[(j + 1) % v.length], o = (x1, y1, x2, y2, x3, y3) => (x2 - x1) * (y3 - y1) - (y2 - y1) * (x3 - x1); if (o(a, b1, c, d, e, f) * o(a, b1, c, d, g, k) < -1e-6 && o(e, f, g, k, a, b1) * o(e, f, g, k, c, d) < -1e-6) { cruza = true; break; } } if (cruza) suma("contorno que se cruza", h.x, h.z, que);
      if (!h.villa && (h.h > 4.5 * Math.sqrt(A) || (h.h > 9 && A < 40)) && !P.some(([x, z]) => { const o = casaEn(x + (x - h.x) * 0.15, z + (z - h.z) * 0.15, q); return o && o.h.h > h.h * 0.7; })) suma("torre flaca suelta", h.x, h.z, que); if (h.h < 2.4) suma("menos de 2,4 m de alto", h.x, h.z, que);
      if (h.h >= 12 && !h.tagged && !h.relleno) { let c = 0, k = 0; for (const o of casas) if (o !== q && Math.hypot(o.h.x - h.x, o.h.z - h.z) < 120) (c++, o.h.h >= 9 && k++); if (c > 15 && k <= 1) suma("torre sola en barrio bajo", h.x, h.z, que); }
      // Piso contra suelo, en los frentes a la calle y en todo el contorno.
      if (h.base !== undefined) { let hi = -1e9, lo2 = 1e9; for (const [x, z] of P) { if (!W.tile(x, z)) continue; const g = W.height(x, z); hi = Math.max(hi, g - h.base); lo2 = Math.min(lo2, g - h.base); } const alt = Math.max(h.h, h.pared || 0); if (hi > alt * 0.6) suma("enterrada mas de 60 %", h.x, h.z, que + ` ${hi.toFixed(1)}`); if (hi > alt - 0.3) suma("techo bajo tierra", h.x, h.z, que + ` ${hi.toFixed(1)}`); for (const f of h.frentes || []) { const x = (f.a + f.c) / 2, z = (f.b + f.d) / 2; if (f.len > 3 && W.tile(x, z) && W.height(x + f.ox * 0.4, z + f.oz * 0.4) - h.base > 1) { suma("frente enterrado mas de 1 m", x, z, que); break; } } }
    }
    // Rejas y tapias de barrio.js (medio espesor 0,1 a 0,12), sólo lo armado (305 m).
    for (const t of T) for (const c of t.barrio?.cells.values() || []) for (const e of c.edges || []) {
      if (!(e[4] >= 0.09 && e[4] <= 0.13) || e[5]) continue; const L = Math.hypot(e[2] - e[0], e[3] - e[1]); if (L < 1.2) continue; n.rejas = (n.rejas || 0) + 1;
      let casa = 0, cal = 0, via = 0; const N = Math.ceil(L / 0.5); let que; for (let i = 0; i <= N; i++) { const x = e[0] + ((e[2] - e[0]) * i) / N, z = e[1] + ((e[3] - e[1]) * i) / N, o = casaEn(x, z); if (o) (casa++, (que = o)); if (t.barrio.overlaps(x, z, 0.2)) cal++; if (rieles.some((s) => dist(x, z, s) < 1.8)) via++; }
      const mx = (e[0] + e[2]) / 2, mz = (e[1] + e[3]) / 2; if (casa > 1) suma("reja que cruza una casa", mx, mz, `${(casa / 2).toFixed(1)} m de ${L.toFixed(0)}${que.t !== t ? " OTRA TESELA" : ""}`); if (cal) suma("reja en calzada", mx, mz); if (via) suma("reja en vias", mx, mz);
      let hueco = 0; for (let i = 1; i < 8; i++) { const f = i / 8; hueco = Math.max(hueco, Math.abs(W.height(e[0] + (e[2] - e[0]) * f, e[1] + (e[3] - e[1]) * f) - (W.height(e[0], e[1]) * (1 - f) + W.height(e[2], e[3]) * f))); } if (hueco > 0.35) suma("reja lejos del suelo", mx, mz, hueco.toFixed(2));
    }
    // Lotes sin edificio de linea.js.
    for (const t of T) for (const c of t.neighborhood?.cells.values() || []) for (const l of c.lotes || []) { if (Math.hypot(l.x - cx, l.z - cz) > R) continue; n.lotes = (n.lotes || 0) + 1; const [a, b1] = l.p; const N = Math.ceil(Math.hypot(b1[0] - a[0], b1[1] - a[1])); let k = 0; for (let i = 1; i < N; i++) { const f = i / N, x = a[0] + (b1[0] - a[0]) * f + (l.p[2][0] - b1[0]) * 0.15, z = a[1] + (b1[1] - a[1]) * f + (l.p[2][1] - b1[1]) * 0.15; if (casaEn(x, z)) k++; } if (k > 1) suma("lote sobre una casa", l.x, l.z, l.tipo); }
    // Frente de cuadra sin nada: cada 10 m de calle de barrio urbana, sin casa hasta 22 m ni lote ni uso especial.
    let fr = 0, va = 0; for (const t of T) for (const r of t.roads) { if (r[5] !== "minor" || r.wild || !(r.urb > 0.6) || r.private || Math.hypot(r[0] - cx, r[1] - cz) > R) continue; const L = Math.hypot(r[2] - r[0], r[3] - r[1]); for (let s = 5; s < L; s += 10) for (const d of [-1, 1]) { const ux = (r[2] - r[0]) / L, uz = (r[3] - r[1]) / L, at = (o) => [r[0] + ux * s - uz * d * (r[4] / 2 + o), r[1] + uz * s + ux * d * (r[4] / 2 + o)]; if (t.neighborhood?.overlaps(...at(5), 1) || t.barrio?.takenAt(...at(8)) || !W.tile(...at(8))) continue; fr++; if (![4, 6, 9, 12, 16, 20].some((o) => casaEn(...at(o)) || t.neighborhood?.loteEn(...at(o)))) va++; } }
    n["frentes de 10 m"] = fr; n["frentes de 10 m vacios"] = va;
    return { n, ej };
  }, [+lat, +lon]).catch((e) => ({ error: e.message.slice(0, 200) }));
  await p.close(); console.log(nombre, r.error || Object.entries(r.n).map(([k, v]) => k + " " + v).join(" · "), [...er].join(" | "));
  return { nombre, ...r };
};
const out = []; for (let i = 0; i < lista.length; i += 2) out.push(...(await Promise.all(lista.slice(i, i + 2).map(medir))));
writeFileSync(sal, JSON.stringify(out.filter((q) => q.n))); await b.close(); process.exit();
