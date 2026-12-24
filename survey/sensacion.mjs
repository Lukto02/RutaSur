// Cómo se siente cada auto del garaje con el teclado (rigid.js, sin navegador): las mismas maniobras en todos, en asfalto, tierra y
// mojado, y lo que está fuera de lo que se espera marcado con (!).   node survey/sensacion.mjs [modelos,separados] [json]
import { writeFileSync } from "node:fs";
import { vehicle, specFor } from "../src/fisica/physics.js";
import { drive, place, attitude } from "../src/fisica/rigid.js";
import { SURFACES } from "../src/fisica/surface.js";
const H = 1 / 120, flat = () => 0, deg = (x) => (x * 180) / Math.PI, vel = (p) => Math.hypot(p.vx, p.vz);
export const AUTOS = ["gol", "p208", "r12", "uno", "corolla", "hilux", "ka", "p504", "furgon"];
const PISOS = { asfalto: [SURFACES.asfalto, 0], mojado: [SURFACES.asfalto, 1], tierra: [SURFACES.tierra, 0], pasto: [SURFACES.pasto, 0] };
const piso = (n) => ({ s: new Array(4).fill(PISOS[n][0]), wet: PISOS[n][1] });
export function auto(n, kmh, ground = flat) {
  const C = specFor(n), v = kmh / 3.6, p = vehicle(0, 0, 0, false, C);
  p.vz = -v;
  if (v) { const g = C.gears.findIndex((g) => ((v / C.r) * g * C.final * 30) / Math.PI < C.up * 0.75); p.gear = g < 0 ? C.gears.length : g + 1; }
  place(p, ground);
  return p;
}
export function correr(p, seg, teclas, s, ground = flat, cada) {
  let k = 0;
  for (let i = 0; i < seg * 120; i++) { k = typeof teclas === "function" ? teclas(i * H, p) : teclas; drive(p, k, H, s, ground); cada?.(p, i * H); }
  return p;
}
export const deriva = (p) => { const v = vel(p); if (v < 2) return 0; const a = Math.atan2(p.vx, -p.vz) - p.h; return Math.atan2(Math.sin(a), Math.cos(a)); };
const crucero = (kmh) => (t, p) => ({ KeyW: vel(p) * 3.6 < kmh });

export function medir(n, donde = "asfalto") {
  const s = piso(donde), r = {}, C = specFor(n);
  { // De 0 a 100 y máxima.
    const p = auto(n, 0); let t60 = 0, t100 = 0;
    correr(p, 60, { KeyW: true }, s, flat, (q, t) => { if (!t60 && vel(q) * 3.6 >= 60) t60 = t; if (!t100 && vel(q) * 3.6 >= 100) t100 = t; });
    Object.assign(r, { t60, t100, max: vel(p) * 3.6, torcido: Math.abs(deg(p.h)) });
  }
  for (const v of [60, 100]) { // Un toque de volante: cuánto tarda en doblar, cuánto se pasa y cuánto tarda en quedar derecho.
    const p = auto(n, v), base = crucero(v); correr(p, 1, base, s);
    let tope = 0, serie = [];
    correr(p, 1.2, (t, q) => ({ ...base(t, q), KeyD: true }), s, flat, (q) => serie.push(q.yaw));
    const fin = serie.slice(-24).reduce((a, b) => a + b) / 24; tope = Math.max(...serie);
    r["resp" + v] = serie.findIndex((y) => y > 0.63 * fin) * H; r["pasa" + v] = tope / fin - 1; r["g" + v] = (fin * vel(p)) / 9.81;
    let quieto = 0, cola = 0; correr(p, 2, base, s, flat, (q, t) => { if (Math.abs(q.yaw) > 0.05 * fin) quieto = t; cola = Math.min(cola, q.yaw / fin); });
    r["suelta" + v] = quieto; r["rebote" + v] = -cola;
  }
  { // Esquive: izquierda y derecha a fondo a 90.
    const p = auto(n, 90); let b = 0, rol = 0;
    correr(p, 4, (t, q) => (t < 0.6 ? { KeyA: true } : t < 1.3 ? { KeyD: true } : t < 1.7 ? { KeyA: true } : crucero(90)(t, q)), s, flat, (q) => { b = Math.max(b, Math.abs(deriva(q))); rol = Math.max(rol, Math.abs(attitude(q).roll)); });
    Object.assign(r, { esquive: deg(b), rolido: deg(rol), esquiveFin: Math.abs(deg(p.yaw)) });
  }
  const curva = (v, k, seg = 3) => { const p = auto(n, v); let b = 0; correr(p, 1.2, (t, q) => ({ KeyD: true, ...crucero(v)(t, q) }), s); correr(p, seg, { KeyD: true, ...k }, s, flat, (q) => vel(q) > 4 && (b = Math.max(b, Math.abs(deriva(q))))); return deg(b); };
  r.frenaCurva = curva(80, { KeyS: true }); r.sueltaCurva = curva(80, {}); r.gasCurva = curva(50, { KeyW: true }, 4); r.gasCurva30 = curva(28, { KeyW: true }, 4);
  { // Freno de mano medio segundo doblando a 60, y soltar todo: ¿se endereza o hace el trompo? Y contravolanteando.
    for (const [k, contra] of [["mano", false], ["manoContra", true]]) {
      const p = auto(n, 60); let b = 0; correr(p, 0.5, { KeyD: true }, s); correr(p, 0.55, { KeyD: true, Space: true }, s);
      correr(p, 3, (t, q) => { const d = deriva(q); return contra && Math.abs(d) > 0.08 ? { [d < 0 ? "KeyA" : "KeyD"]: true, KeyW: true } : { KeyW: contra }; }, s, flat, (q) => vel(q) > 3 && (b = Math.max(b, Math.abs(deriva(q)))));
      r[k] = deg(b); r[k + "Fin"] = Math.abs(deg(p.yaw));
    }
  }
  { let d = 0; const p = auto(n, 100); for (let i = 0; i < 3000 && vel(p) > 0.1; i++) { const { x, z } = p; drive(p, { KeyS: true }, H, s, flat); d += Math.hypot(p.x - x, p.z - z); } r.frena = d; r.frenaTuerce = Math.abs(deg(p.h)); }
  { // Lomo de burro a 40 y cordón de 13 cm de frente a 30.
    const lomo = (x, z) => { const t = -z - 12; return Math.abs(t) < 1.6 ? 0.1 * Math.cos((Math.PI * t) / 3.2) ** 2 : 0; }, p = auto(n, 40, lomo); let a = 0, y = 0, sigue = 0;
    correr(p, 4, crucero(40), s, lomo, (q, t) => { y = Math.max(y, q.rb.P[1] - C.hcg); if (q.air) a += H; if (Math.abs(q.rb.V[1]) > 0.06) sigue = t; }); Object.assign(r, { lomoSube: y, lomoAire: a, lomoSigue: sigue - 14 / (40 / 3.6) });
  }
  { // Pozo de 9 cm y 90 cm de largo bajo las ruedas de un lado, a 60: cuánto tuerce.
    const pozo = (x, z) => { const t = -z - 16.6; return x > 0.2 && Math.abs(t) < 0.45 ? -0.09 * Math.cos((Math.PI * t) / 0.9) ** 2 : 0; }, p = auto(n, 60, pozo); let g = 0; correr(p, 3, crucero(60), s, pozo, (q) => (g = Math.max(g, Math.abs(deg(q.h))))); r.pozoTuerce = g;
  }
  { // Teclas al azar un minuto: nada raro, y en liso no vuelca solo a menos de 60.
    let semilla = 9, k = {}; const rnd = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647, p = auto(n, 0); let malo = 0, vuelca = 0;
    correr(p, 60, (t) => { if (Math.round(t * 120) % 40 === 0) k = { KeyW: rnd() < 0.65, KeyS: rnd() < 0.25, KeyA: rnd() < 0.35, KeyD: rnd() < 0.35, Space: rnd() < 0.12 }; return k; }, s, flat, (q) => { if (!Number.isFinite(q.x + q.h + q.yaw)) malo++; if (attitude(q).up < 0.5) vuelca = 1; }); r.azar = malo; r.vuelca = vuelca;
  }
  { // Lo mismo a 25, 60 y 144 cuadros por segundo (con el resto, como en main.js).
    const fin = [25, 60, 144].map((fps) => { const p = auto(n, 50); for (let f = 0; f < fps * 3; f++) { const t = f / fps; for (let left = 1 / fps; left > 1e-9; left -= H) drive(p, { KeyW: true, KeyD: t > 0.6 && t < 1.4 }, Math.min(left, H), s, flat); } return p; });
    r.cuadros = Math.max(Math.hypot(fin[0].x - fin[1].x, fin[0].z - fin[1].z), Math.hypot(fin[2].x - fin[1].x, fin[2].z - fin[1].z));
  }
  return r;
}
// Lo que se espera (en asfalto; [mín, máx]).
export const ESPERADO = { resp60: [0.05, 0.3], resp100: [0.08, 0.35], pasa60: [0, 0.2], pasa100: [0, 0.25], suelta60: [0, 0.6], suelta100: [0, 0.7], rebote60: [0, 0.15], rebote100: [0, 0.2], esquive: [0, 9], frenaCurva: [0, 10], sueltaCurva: [0, 9], gasCurva: [0, 14], gasCurva30: [0, 25], mano: [20, 100], manoContra: [15, 75], manoContraFin: [0, 12], pozoTuerce: [0, 2.5], lomoAire: [0, 0.35], lomoSigue: [0, 1.4], azar: [0, 0], cuadros: [0, 1.2], torcido: [0, 1], frenaTuerce: [0, 3] };
if (process.argv[1]?.endsWith("sensacion.mjs")) {
  const autos = process.argv[2] ? process.argv[2].split(",") : AUTOS, todo = {};
  for (const donde of Object.keys(PISOS)) {
    const m = autos.map((n) => medir(n, donde)); todo[donde] = Object.fromEntries(autos.map((n, i) => [n, m[i]]));
    console.log("\n" + donde.padEnd(14) + autos.map((n) => n.padStart(9)).join(""));
    for (const k of Object.keys(m[0])) console.log(k.padEnd(14) + m.map((r) => { const e = ESPERADO[k], v = r[k]; return ((e && (v < e[0] || v > e[1]) ? "!" : "") + v.toFixed(Math.abs(v) >= 20 ? 0 : 2)).padStart(9); }).join(""));
  }
  if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify(todo));
}
// Freno de mano mantenido: cuánto gira en 1 y en 2 s desde 60 (la vuelta en U).
if (process.argv[1]?.endsWith("sensacion.mjs")) for (const d of ["asfalto", "tierra"]) console.log("vuelta en U, " + d, AUTOS.map((n) => { const p = auto(n, 60); let a = 0; correr(p, 2.5, { KeyD: true, Space: true }, piso(d), flat, (q, t) => { if (t < 1) a = deg(q.h); }); return n + " " + a.toFixed(0) + "/" + deg(p.h).toFixed(0); }).join("  "));
