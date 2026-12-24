// Cómo anda cada auto fuera del asfalto con el teclado, piso por piso.   node survey/offroad.mjs [modelos] [pisos]
// 0-60 (s), g doblando a 50, 60-0 (m), pendiente que sube arrancando parado (°), cruzado peor (°) doblando a fondo de acelerador a 40, ídem al
// soltar en curva a 60, y si vuelca en un minuto de teclas al azar.
import { auto, correr, deriva } from "./sensacion.mjs";
import { SURFACES } from "../src/fisica/surface.js";
import { drive } from "../src/fisica/rigid.js";
const M = (process.argv[2] || "hilux,gol,corolla,p504").split(","), P = (process.argv[3] || "tosca,tierra,ripio,pasto,barro").split(","), flat = () => 0, vel = (p) => Math.hypot(p.vx, p.vz) * 3.6, deg = (x) => (x * 180) / Math.PI;
console.log("piso    auto       0-60  g a 50  60-0 m  sube °  cruce gas  cruce suelta  vuelca");
for (const n of P) for (const a of M) {
  const s = { s: new Array(4).fill(SURFACES[n === "barro" ? "tierra" : n]), wet: n === "barro" ? 1 : 0 };
  let t60 = 0, p = auto(a, 0); correr(p, 25, { KeyW: true }, s, flat, (q, t) => { if (!t60 && vel(q) >= 60) t60 = t; });
  p = auto(a, 50); let g = 0, c = 0; correr(p, 4, (t, q) => ({ KeyD: true, KeyW: vel(q) < 50 }), s, flat, (q, t) => { if (t > 2) (g += (Math.abs(q.yaw) * vel(q)) / 3.6 / 9.81), c++; });
  p = auto(a, 60); let d = 0; for (let i = 0; i < 2400 && vel(p) > 0.4; i++) { const { x, z } = p; drive(p, { KeyS: true }, 1 / 120, s, flat); d += Math.hypot(p.x - x, p.z - z); }
  let sube = 0; for (let A = 6; A <= 42; A += 2) { const k = Math.tan((A * Math.PI) / 180), cuesta = (x, z) => -z * k; p = auto(a, 0, cuesta); correr(p, 6, { KeyW: true }, s, cuesta); if (-p.z < 5) break; sube = A; }
  const cruce = (v, k) => { let b = 0; const q = auto(a, v); correr(q, 4, { KeyD: true, ...k }, s, flat, (q) => vel(q) > 10 && (b = Math.max(b, Math.abs(deg(deriva(q)))))); return b; };
  let sem = 9, k = {}, vu = 0; const rnd = () => (sem = (sem * 16807) % 2147483647) / 2147483647; p = auto(a, 0);
  correr(p, 60, (t) => { if (Math.round(t * 120) % 40 === 0) k = { KeyW: rnd() < 0.7, KeyS: rnd() < 0.2, KeyA: rnd() < 0.4, KeyD: rnd() < 0.4, Space: rnd() < 0.1 }; return k; }, s, flat, (q) => { if (q.rb.R ? q.rb.R[4] < 0.5 : 0) vu = 1; if (q.rb.P[1] < 0.2) vu = 1; if (q.rolled || q.volcado) vu = 1; });
  console.log(n.padEnd(7), a.padEnd(9), t60.toFixed(1).padStart(5), (g / c).toFixed(2).padStart(7), d.toFixed(1).padStart(7), String(sube).padStart(7), cruce(40, { KeyW: true }).toFixed(0).padStart(10), cruce(60, {}).toFixed(0).padStart(13), String(vu).padStart(7));
}
