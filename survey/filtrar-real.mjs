// Filtrar tránsito sobre calles de verdad (survey/volcar-corredor.mjs), sin navegador: un conductor que quiere ir a tal velocidad busca
// el hueco, pasa y sigue. Dice cuánto se disfruta y si alguna vez no había salida.
//   node survey/filtrar-real.mjs [corredor ...]        (KMH=110,140,170; SEMILLAS=3; HORA=14.5; AUTOS=42; SEGUNDOS=150; MUNDO=carpeta con otro city.js)
//   pasa      vehículos pasados por minuto           hueco/máx  segundos entre uno y otro, medio y el más largo
//   va        a cuánto fue de verdad (km/h)          frente     de los que venían, por minuto
//   finito    pasadas a menos de 1 m de costado, por minuto       preso   % del tiempo a menos del 80 % de lo que quería ir
//   inevit.   veces que ninguna maniobra (correrse, frenar a fondo, las dos) evitaba el choque y alguno del tránsito había cambiado de carril
//             o frenado en los 3 s de antes;  propias: ídem sin que nadie hiciera nada (el conductor de prueba se metió solo);  toques  las que chocó
//   cierran   veces que uno del tránsito se le cruzó obligándolo a frenar más de 6 m/s²
//   adel      adelantamientos entre ellos por la mano contraria; prohib: los que empezaron donde la línea no deja
import { pathToFileURL } from "node:url";
const de = (f) => (process.env.MUNDO ? pathToFileURL(process.env.MUNDO + "/" + f).href : new URL("../" + f, import.meta.url).href);
const { City } = await import(de("src/transito/city.js")), { nearestEdge } = await import(de("src/policia/patrulla.js")), { cargar } = await import("./transito-real.mjs");
import { noPasar, ladoMixto } from "../src/rutas/rutas-detalle-plan.js";
const lista = process.argv.slice(2), S = +process.env.SEMILLAS || 3, T = +process.env.SEGUNDOS || 150, HORA = +(process.env.HORA || 14.5), AUTOS = +process.env.AUTOS || 42;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** La calzada de punta a punta desde el nudo en que arranca: puntos cada 4 m con su ancho, mano y si se puede pasar. */
export function calzada(graph, x, z, h, largo, clases) {
  let q = nearestEdge(graph, x, z, 200, 0);
  if (clases && !clases.includes(q?.e.kind)) for (const e of graph.near(x, z, 1500)) { if (!clases.includes(e.kind) || e.ramp) continue; const d = Math.hypot((e.ax + e.bx) / 2 - x, (e.az + e.bz) / 2 - z); if (!q || !clases.includes(q.e.kind) || d < q.d) q = { e, d, t: 0.5 }; }
  let e = q.e, dir = e.oneway || (Math.sin(h) * e.ux - Math.cos(h) * e.uz < 0 ? -1 : 1);
  const P = [], vistos = new Set();
  for (let m = 0; m < largo && !vistos.has(e); ) {
    vistos.add(e);
    for (let t = 0; t < e.len; t += 4) { const u = dir > 0 ? t : e.len - t, seg = e.seg, L0 = Math.hypot(e.ax - seg[0], e.az - seg[1]); P.push({ x: e.ax + e.ux * u, z: e.az + e.uz * u, fx: e.ux * dir, fz: e.uz * dir, w: e.w, e, dir, no: noPasar(seg, L0 + u) && !(ladoMixto(seg, L0 + u) && ladoMixto(seg, L0 + u) !== dir) }); }
    m += e.len;
    const n = dir > 0 ? e.b : e.a; let mejor = null, cos = 0.6;
    for (const o of n.edges) { if (o === e) continue; const od = o.a === n ? 1 : -1; if (o.oneway && o.oneway !== od) continue; const k = (o.ux * e.ux + o.uz * e.uz) * od * dir - (o.ramp && !e.ramp ? 0.3 : 0) + (o.kind === e.kind ? 0.1 : 0); if (k > cos) (cos = k), (mejor = [o, od]); }
    if (!mejor) break;
    [e, dir] = mejor;
  }
  // La normal, promediada: en el dibujo cada tramo es una recta.
  for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 3)], b = P[Math.min(P.length - 1, i + 3)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; P[i].tx = (b.x - a.x) / l; P[i].tz = (b.z - a.z) / l; }
  return P;
}
const SUELTO = process.argv[1]?.endsWith("filtrar-real.mjs");
if (SUELTO) console.log("corredor    km/h |  va  pasa hueco  máx | frente finito preso | inevit propias toques cierran | adel prohib | autos  ms");
const CL = { autopista9: ["motorway"], gralpaz: ["motorway", "trunk"], ruta33: ["trunk", "primary"], ruta226: ["trunk", "primary"] };
for (const name of SUELTO ? (lista.length ? lista : ["autopista9", "ruta33", "ruta226"]) : []) for (const kmh of (process.env.KMH || "110,140,170").split(",").map(Number)) {
  const R = { va: 0, n: 0, pasa: 0, frente: 0, finito: 0, preso: 0, sin: 0, solo: 0, toques: 0, cierran: 0, adel: 0, prohib: 0, autos: 0, ms: 0, t: 0 }, huecos = [];
  for (let seed = 1; seed <= S; seed++) {
    const w = cargar(name), city = new City(null, { count: AUTOS, seed: seed * 7 }); city.hour = HORA;
    for (let k = 0; k < 500; k++) city.graph.sync(w, 50);
    const ini = w.eje?.[0] || [0, 0, 0], P = calzada(city.graph, ini[0], ini[1], ini[2], 12000, CL[name]), doble = !P[0].e.oneway;
    let s = name === "ruta33" ? 4140 : 30, v = kmh / 3.6 * 0.8, off = doble ? P[0].w / 4 : 0, voff = 0, ult = null, sinT = -9, tocT = -9, cieT = -9, pasando = null; const antes = new Map(), lados = new Map(), pasa0 = new Map(), dt = 1 / 20, quiero = kmh / 3.6; let quiere = quiero;
    const en = (s) => P[clamp(Math.round(s / 4), 0, P.length - 1)], pos = (s, o) => { const i = clamp(Math.floor(s / 4), 0, P.length - 2), a = P[i], b = P[i + 1], k = s / 4 - i; return { x: a.x + (b.x - a.x) * k - a.tz * o, z: a.z + (b.z - a.z) * k + a.tx * o, a }; };
    for (let i = 0; i < T / dt && s < P.length * 4 - 700; i++) {
      const t = i * dt, me0 = pos(s, off), h = Math.atan2(me0.a.tx, -me0.a.tz), me = { x: me0.x, z: me0.z, h, vx: me0.a.tx * v, vz: me0.a.tz * v, lift: city.cars.length ? 0 : 0 };
      city.tick(dt, w, me, { x: me.x - me0.a.tx * 6, z: me.z - me0.a.tz * 6, fx: me0.a.tx, fz: me0.a.tz }); R.ms += city.ms;
      // Los otros sobre la calzada propia: a lo largo (m adelante), de costado y sus velocidades.
      const L = [], W = me0.a.w / 2;
      for (const o of city.cars) for (const [q, half] of o.tr ? [[o, o.half], [o.tr, o.trShape.A]] : [[o, o.half]]) {
        const dx = q.x - me.x, dz = q.z - me.z, d = Math.hypot(dx, dz); if (d > 420) continue;
        let j = clamp(Math.round((s + dx * me0.a.tx + dz * me0.a.tz) / 4), 0, P.length - 1); for (let k = 0; k < 4; k++) { const p = P[j]; j = clamp(j + Math.round(((q.x - p.x) * p.tx + (q.z - p.z) * p.tz) / 4), 0, P.length - 1); }
        const p = P[j], a = j * 4 + (q.x - p.x) * p.tx + (q.z - p.z) * p.tz - s, lat = (q.x - p.x) * -p.tz + (q.z - p.z) * p.tx; if (Math.abs(lat) > p.w / 2 + 2) continue;
        L.push({ o, a, lat, half, wid: o.wid, va: o.vx * p.tx + o.vz * p.tz, vl: o.vx * -p.tz + o.vz * p.tx, tr: q !== o });
      }
      for (const o of city.cars) if (Math.abs(o.shift - (o.antesS ?? o.shift)) > 0.6 * dt || (o.acc || 0) < -2.5 || (o.route[0].from != null && o.t < o.route[0].ts + o.route[0].tl)) (o.raro = t), (o.antesS = o.shift); else o.antesS = o.shift;
      // Lo que pasa.
      for (const q of L) if (!q.tr) {
        const id = q.o.id, p = antes.get(id);
        if (p !== undefined && p > 0 && q.a <= 0 && t > 15 && en(s).e.speed > 79 / 3.6) { if (q.va > 1) { R.pasa++; if (ult !== null) huecos.push(t - ult); ult = t; if (Math.abs(q.lat - off) - q.wid - 0.9 < 1) R.finito++; } else R.frente++; }
        antes.set(id, q.a);
        // Se metió: estaba en otra fila y ahora está en la mía, cerca.
        const cruza = Math.abs(q.lat - off) < q.wid + 1, era = lados.get(id); lados.set(id, cruza);
        const f = q.a - q.half - 2.2, dv = v - q.va;
        if (cruza && era === false && Math.abs(voff) < 0.3 && Math.abs(q.vl) > 0.3 && f > 0 && dv > 0 && dv * dv / 2 / f > 6 && t - cieT > 3) (R.cierran++, (cieT = t), process.env.DETALLE && console.log("cierra", name, kmh, seed, t.toFixed(1), q.o.kind, "a", f.toFixed(0), "dv", dv.toFixed(0), q.o.pass?.mode || "", q.o.why));
      }
      for (const o of city.cars) { const p = o.pass?.mode === "pass" ? o.pass : null; if (p && !pasa0.has(o.id)) { R.adel++; const r = o.route[0], seg = r.e.seg, u = (o.x - seg[0]) * r.e.ux + (o.z - seg[1]) * r.e.uz, m = ladoMixto(seg, u); if (noPasar(seg, u) && !(m && m !== r.dir)) R.prohib++; } p ? pasa0.set(o.id, 1) : pasa0.delete(o.id); }
      // ¿Choca yendo a `des` de costado y frenando `b`? Los demás siguen como van.
      let quien = null; const prueba = (des, b, seg = 3.2) => {
        let mv = v, ms = 0, mo = off, ml = voff;
        for (let u = 0.15; u <= seg; u += 0.15) {
          ml += clamp(clamp((des - mo) * 2.2, -3.6, 3.6) - ml, -1.2, 1.2); mo += ml * 0.15; mv = Math.max(0, mv - b * 0.15); ms += mv * 0.15;
          for (const q of L) if (Math.abs(q.a + q.va * u - ms) < q.half + 2.15 && Math.abs(q.lat + clamp(q.vl * u, -3, 3) - mo) < q.wid + 0.88) { quien = q.o; return u; }
        }
        return Infinity;
      };
      // En un pueblo o una rotonda no se filtra: baja a la máxima y eso no cuenta.
      let lenta = false; for (let k = 0; k <= 30; k += 3) if (en(s + k * 4).e.speed < 79 / 3.6) lenta = true;
      quiere = lenta ? Math.min(quiero, en(s + 40).e.speed * 1.1, en(s).e.speed * 1.1) : quiero;
      const min = doble ? -W + 1.1 : -W + 1.1, max = W - 1, cand = []; for (let o = min; o <= max + 0.01; o += (max - min) / Math.max(4, Math.round((max - min) / 0.6))) cand.push(o);
      if (i % 4 === 0 && t > 5 && !lenta && v > 11 && prueba(off, 0, 2.5) < Infinity && t - sinT > 3) { const contra = quien; let ok = false; for (const o of [off, ...cand]) for (const b of [0, 5, 8]) if (!ok && prueba(o, b) === Infinity) ok = true; if (!ok) { const culpa = contra.raro > t - 3; culpa ? R.sin++ : R.solo++; sinT = t; process.env.DETALLE && console.log(culpa ? "inevitable" : "propia", name, kmh, seed, t.toFixed(1), "v", (v * 3.6) | 0, "off", off.toFixed(1), L.filter((q) => q.a > -10 && q.a < 130).map((q) => `${q.o.kind} a ${q.a | 0} lat ${q.lat.toFixed(1)} v ${(q.va * 3.6) | 0} vl ${q.vl.toFixed(1)} ${q.o.pass ? q.o.pass.mode : ""}`).join(" | ")); } }
      if (L.some((q) => Math.abs(q.a) < q.half + 2.1 && Math.abs(q.lat - off) < q.wid + 0.8)) { if (t - tocT > 2 && !lenta) R.toques++; tocT = t; }
      // Elegir por dónde: el corredor más libre; por la mano de enfrente, sólo si le da el tiempo y la línea lo deja.
      let mejor = null; const mano = doble ? W / 2 : null;
      for (const o of cand) {
        let libre = 260, vm = quiere, malo = 0;
        for (const q of L) { if (doble && o < 0.9 && q.va < -1 && q.a > 0) continue; if (Math.abs(q.lat + clamp(q.vl * 1.2, -2, 2) - o) > q.wid + 1.15 && Math.abs(q.lat - o) > q.wid + 1.15) continue; const f = q.a - q.half - 2.2; if (f < -2 * q.half - 6) continue;
          if (f < 0) { if (Math.abs(o - off) > 0.7) malo += 50; continue; } const tt = f / Math.max(0.5, v - q.va); if (q.va < quiere && f < libre && f / Math.max(0.5, quiere - q.va) < 9) (libre = f), (vm = Math.min(vm, Math.max(0, q.va) )); if (tt < 6) malo += 10 / (0.4 + tt); }
        let c = malo + Math.abs(o - off) * 0.25 + (quiere - vm) * 0.12 + (doble ? Math.abs(o - mano) * (L.some((q) => q.va > 0 && q.lat > 0 && q.a > -8 && q.a < 45) ? 0.25 : 1.2) + (o > -0.5 && o < 1.2 ? 1.5 : 0) : 0);
        if (doble && o < 0.9) {
          // Pasar: que en lo que tarda no llegue nadie de frente.
          const fila = L.filter((q) => q.lat > 0 && q.a > -8 && q.a < 160 && q.va > 0).sort((a, b) => a.a - b.a); let lento = fila[0]; for (const q of fila) if (q !== lento) { if (q.a - q.half - lento.a - lento.half > 20) break; lento = q; }
          const tarda = lento ? (lento.a + lento.half + 8) / Math.max(4, Math.max(quiere, lento.va + 11) - lento.va) + 1.2 : 1.5,
            viene = Math.min(...L.filter((q) => q.va < -1 && q.a > 0).map((q) => q.a / (v - q.va)), 99); let ve = 380; for (let k = 1; k < 80; k++) if (en(s + k * 5).no) { ve = k * 5; break; }
          if (viene < tarda + 1.2 || (!(off < 0.9) && ve < tarda * v)) c += 60;
        }
        if (!mejor || c < mejor.c) mejor = { o, c };
      }
      const des = mejor.o, pasa = doble && off < 1; let a = clamp((quiere + (pasa ? 5 : 0) - v) * 1.2, -2, 2.6 - v * 0.03);
      for (const q of L) { const f = q.a - q.half - 2.2; if (f < -1) continue; const ya = Math.abs(q.lat - off) < q.wid + 1.1, va = Math.abs(q.lat - des) < q.wid + 1; if (!ya && !va) continue;
        const dv = v - q.va, falta = ya && !va ? (Math.max(0, q.wid + 1.05 - Math.abs(q.lat - off))) / 3.2 + 0.25 : 0;
        if (va) a = Math.min(a, dv > 0 ? 1.2 * clamp((q.va + Math.sqrt(Math.max(0, 2 * 4 * (f - 6 - q.va * 0.25))) - v) , -7, 3) : 3); else if (dv > 0 && f / dv < falta) a = Math.min(a, -7); }
      if (process.env.TRAZA && i % 20 === 0) console.log(t.toFixed(0), "v", (v * 3.6) | 0, "off", off.toFixed(1), "des", des.toFixed(1), me0.a.no ? "NO" : "", L.filter((q) => !q.tr).sort((a, b) => a.a - b.a).map((q) => `${q.o.kind}${q.a | 0}/${q.lat.toFixed(1)}@${(q.va * 3.6) | 0}${q.o.pass ? "P" : ""}`).join(" "));
      v = Math.max(0, v + clamp(a, -7.5, 3) * dt); voff += clamp(clamp((des - off) * 1.8, -3.4, 3.4) - voff, -7 * dt, 7 * dt); off += voff * dt; s += v * dt;
      if (t > 15 && !lenta) { R.va += v * 3.6; R.n++; R.preso += v < quiere * 0.8 ? 1 : 0; R.t += dt; R.autos += city.cars.length; }
    }
    if (ult !== null) huecos.push(0);
  }
  const m = R.t / 60, H = huecos.filter((x) => x > 0), f = (x, n = 1, a = 6) => x.toFixed(n).padStart(a);
  console.log(name.padEnd(11), String(kmh).padStart(4), "|" + f(R.va / R.n, 0, 4), f(R.pasa / m, 1, 5), f(H.reduce((a, b) => a + b, 0) / (H.length || 1), 1, 5), f(Math.max(0, ...H), 0, 4), "|", f(R.frente / m), f(R.finito / m), f((100 * R.preso) / R.n, 0, 5), "|", f(R.sin / S, 1), f(R.solo / S, 1, 7), f(R.toques / S, 1), f(R.cierran / S, 1, 7), "|", f(R.adel / m, 1, 4), f(R.prohib, 0), "|", f(R.autos / R.n, 0, 5), f(R.ms / (R.n * 1.1), 2, 5), `  (${(R.t / S).toFixed(0)} s c/u)`);
}
