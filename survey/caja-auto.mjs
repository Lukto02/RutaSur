// La caja automática de cada auto (rigid.js, sin navegador): cuántos cambios hace, en qué marcha queda y cuánto tarda en responder.
//   node survey/caja-auto.mjs [carpeta con rigid.js, physics.js y surface.js: para comparar con otra versión]
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const base = pathToFileURL(resolve(process.argv[2] || ".") + "/").href,
  [{ vehicle, specFor }, { drive, place }, { SURFACES }] = await Promise.all(["src/fisica/physics.js", "src/fisica/rigid.js", "src/fisica/surface.js"].map((f) => import(base + f)));
const H = 1 / 120, flat = () => 0, vel = (p) => Math.hypot(p.vx, p.vz) * 3.6;
export const AUTOS = ["gol", "p208", "r12", "uno", "corolla", "hilux", "p504", "furgon"];
const auto = (n, kmh, ground) => {
  const C = specFor(n), v = kmh / 3.6, p = vehicle(0, 0, 0, false, C);
  p.vz = -v;
  if (v) { const g = C.gears.findIndex((g) => ((v / C.r) * g * C.final * 30) / Math.PI < C.up * 0.75); p.gear = g < 0 ? C.gears.length : g + 1; }
  place(p, ground);
  return p;
};
const correr = (p, seg, teclas, piso, ground, cada) => {
  let g = p.gear, n = 0;
  for (let i = 0; i < seg * 120; i++) { drive(p, teclas(i * H, p), H, { s: new Array(4).fill(SURFACES[piso]), wet: 0 }, ground); if (p.gear !== g) n++, (g = p.gear); cada?.(p, i * H); }
  return n;
};
export function medir(n) {
  const r = {}, C = specFor(n);
  { const p = auto(n, 0, flat); let t = 0; r["0-100"] = 0; r.cambios100 = correr(p, 40, () => ({ KeyW: !t }), "asfalto", flat, (q, s) => { if (!t && vel(q) >= 100) t = s; }); r["0-100"] = t; }
  // A 80 de crucero, soltar un segundo (una curva) y pisar a fondo: marcha, vueltas y tiempo hasta ganar 15 km/h.
  { const p = auto(n, 80, flat); correr(p, 4, (t, q) => ({ KeyW: vel(q) < 80 }), "asfalto", flat); r.cambiosSoltar = correr(p, 1, () => ({}), "asfalto", flat);
    const v0 = vel(p); let t = 0; correr(p, 12, () => ({ KeyW: true }), "asfalto", flat, (q, s) => { if (!t && vel(q) > v0 + 15) t = s; if (Math.abs(s - 0.8) < H / 2) (r.marcha = q.gear), (r.vueltas = Math.round(q.rpm)); }); r.recupera = t; }
  // Tierra desde parado: cambios en 10 s y velocidad.
  { const p = auto(n, 0, flat); r.cambiosTierra = correr(p, 10, () => ({ KeyW: true }), "tierra", flat); r.vTierra = vel(p); }
  // Subida del 10 % a fondo un minuto: que no ande buscando marcha.
  { const sube = (x, z) => -z * 0.1, p = auto(n, 60, sube); correr(p, 25, () => ({ KeyW: true }), "asfalto", sube); r.cambiosSubida = correr(p, 35, () => ({ KeyW: true }), "asfalto", sube); r.vSubida = vel(p); }
  // Frenar de 110 a 40 y acelerar: hasta 60.
  { const p = auto(n, 110, flat); correr(p, 8, (t, q) => ({ KeyS: vel(q) > 40 && !q.listo && !(vel(q) < 41 && (q.listo = 1)) }), "asfalto", flat, () => {}); }
  { const p = auto(n, 110, flat); for (let i = 0; i < 1200 && vel(p) > 40; i++) drive(p, { KeyS: true }, H, { s: new Array(4).fill(SURFACES.asfalto), wet: 0 }, flat); let t = 0; correr(p, 8, () => ({ KeyW: true }), "asfalto", flat, (q, s) => { if (!t && vel(q) > 60) t = s; }); r["40-60"] = t; }
  // Pedaleo del teclado: acelerar y soltar cada 0,4 s durante 12 s a 70.
  { const p = auto(n, 70, flat); r.cambiosPedaleo = correr(p, 12, (t) => ({ KeyW: Math.floor(t / 0.4) % 2 === 0 }), "asfalto", flat); }
  return r;
}
if (process.argv[1]?.endsWith("caja-auto.mjs")) {
  const T = AUTOS.map(medir), K = Object.keys(T[0]).sort();
  console.log("".padEnd(16) + AUTOS.map((a) => a.padStart(8)).join(""));
  for (const k of K) console.log(k.padEnd(16) + T.map((r) => (Number.isInteger(r[k]) ? String(r[k]) : r[k].toFixed(1)).padStart(8)).join(""));
}
