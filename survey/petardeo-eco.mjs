// Un estampido suelto según lo que hay alrededor (calle.js): cuánto baja (dB) a los 25, 50, 100, 200 y 400 ms del golpe, y lo que cuesta
// la síntesis. Al lado, lo mismo en una grabación: node survey/petardeo-eco.mjs [archivo.wav segundo]
import { readFileSync } from "node:fs";
import { Sintetizador } from "../public/sonido/sintesis.js";
import { leerWav } from "./petardeo-medir.mjs";
const SR = 48000, abre = (n) => { const b = readFileSync("public/sonido/" + n); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const CALLES = { "campo abierto": {}, "calle de barrio": { izq: [7, 0.6], der: [9, 0.6], cerrado: 0.35 }, "entre edificios": { izq: [9, 1], der: [14, 1], cerrado: 1 }, "bajo nivel": { izq: [4, 1], der: [7, 1], cerrado: 0.4, tunel: 1 } },
  MS = [25, 50, 100, 200, 400];
const curva = (x, sr, i0) => { const e = (t) => { let s = 0; const a = Math.round(i0 + t * sr); for (let i = a; i < a + sr * 0.012; i++) s += (x[i] || 0) ** 2; return 10 * Math.log10(s / (sr * 0.012) + 1e-12); }, top = Math.max(e(0), e(0.004), e(0.008)); return MS.map((m) => (e(m / 1000) - top).toFixed(0).padStart(5)).join(""); };
console.log("".padEnd(20) + MS.map((m) => (m + "ms").padStart(5)).join(""));
for (const [n, calle] of Object.entries(CALLES)) {
  const out = MS.map(() => 0), s = new Sintetizador(SR, 9), L = new Float32Array(128), R = new Float32Array(128);
  s.cargarPetardeos(abre("petardeos.bin"));
  for (const k in s.mix) s.mix[k] = +(k === "golpes");
  s.set({ rpm: 3000, zona: {}, voces: [], escape: 1, calle });
  s.evento({ t: "golpe", tipo: "estampido", f: 0.1, en: 0 });
  for (let i = 0; i < 3000; i++) s.render(L, R);
  const x = new Float32Array(SR);
  s.evento({ t: "golpe", tipo: "estampido", f: 0.8, en: 0 });
  for (let i = 0; i < 370; i++) (s.render(L, R), x.set(L, i * 128));
  console.log(n.padEnd(20) + curva(x, SR, 0));
}
if (process.argv[2]) { const { x, sr } = leerWav(process.argv[2]); console.log("grabación".padEnd(20) + curva(x, sr, +process.argv[3] * sr)); }
for (const calle of [null, CALLES["entre edificios"]]) {
  const s = new Sintetizador(SR, 9), L = new Float32Array(128), R = new Float32Array(128);
  s.cargar(abre("motores.bin"), true);
  s.cargarPetardeos(abre("petardeos.bin"));
  s.set({ auto: "gol", rpm: 4000, carga: 0.6, v: 25, escape: 1, turbo: true, calle, mojado: 1, zona: { ciudad: 0.5, barrio: 0.5, ruta: 0.3 }, voces: [1, 2, 3, 4].map((id) => ({ id, rpm: 2600, carga: 0.5, gan: 0.3, pan: 0, dop: 1, diesel: id === 4, v: 10, lp: 5000 })) });
  for (let i = 0; i < 1500; i++) s.render(L, R);
  const t0 = process.cpuUsage();
  for (let i = 0; i < 3750; i++) { if (i % 20 === 0) s.evento({ t: "golpe", tipo: "estampido", f: 0.5 }); s.render(L, R); }
  const c = process.cpuUsage(t0);
  console.log(calle ? "con calle" : "sin calle", ((c.user + c.system) / 1e6 / 10 * 100).toFixed(1) + " % de un núcleo (todo sonando, cuatro autos)");
}
