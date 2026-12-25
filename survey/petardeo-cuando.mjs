// Cuándo petardea (escape.js), sin sonido: cuántos, de qué fuerza y con qué intervalos en cada situación, sobre muchas vueltas.
//   node survey/petardeo-cuando.mjs
import { Exhaust } from "../src/sonido/escape.js";
const rnd = (a) => () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646;
const casos = {
  "soltar a fondo, caliente, libre": { open: 1, calor: 0.9, f: (t) => ({ throttle: t < 1 ? 1 : 0, rpm: t < 1 ? 6000 : 6000 - 1500 * (t - 1) }) },
  "lo mismo, frío": { open: 1, calor: 0.05, f: (t) => ({ throttle: t < 0.3 ? 1 : 0, rpm: t < 0.3 ? 6000 : 6000 - 1500 * (t - 0.3) }) },
  "admisión y escape (0,4)": { open: 0.4, calor: 0.9, f: (t) => ({ throttle: t < 1 ? 1 : 0, rpm: t < 1 ? 6000 : 6000 - 1500 * (t - 1) }) },
  "soltar a media vuelta": { open: 1, calor: 0.6, f: (t) => ({ throttle: t < 1 ? 1 : 0, rpm: t < 1 ? 3600 : 3600 - 800 * (t - 1) }) },
  "cambio a fondo": { open: 1, calor: 0.9, f: (t) => ({ throttle: 1, rpm: t < 1 ? 6000 : 4300, shift: t > 1 && t < 1.28 ? 0.2 : 0, gear: t > 1 ? 3 : 2 }) },
  "contra el corte 2 s": { open: 1, calor: 0.9, f: () => ({ throttle: 1, rpm: 6750 }) },
  "retención larga (bajada)": { open: 1, calor: 0.6, f: () => ({ throttle: 0, rpm: 5000 }) },
  "crucero": { open: 1, calor: 0.6, f: () => ({ throttle: 0.3, rpm: 3000 }) },
  "diésel preparado, soltar": { open: 1, calor: 0.9, f: (t) => ({ diesel: true, cut: 4200, throttle: t < 1 ? 1 : 0, rpm: t < 1 ? 3900 : 3900 - 900 * (t - 1) }) },
};
for (const [n, c] of Object.entries(casos)) {
  const N = 200, gaps = [], fs = [], cuantos = [];
  for (let i = 0; i < N; i++) {
    const x = new Exhaust(rnd(31 + 977 * i)), ts = [];
    x.calor = c.calor;
    x.gear = 2;
    for (let t = 0; t < 4; t += 1 / 60) for (const e of x.update(1 / 60, { gear: 2, open: c.open, ...c.f(t) })) (ts.push(t + e.en), fs.push(e.f));
    for (let k = 1; k < ts.length; k++) gaps.push(ts[k] - ts[k - 1]);
    cuantos.push(ts.length);
  }
  const o = (a, q) => [...a].sort((x, y) => x - y)[Math.floor(q * (a.length - 1))]?.toFixed(3), m = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  console.log(n.padEnd(34), "por vez", o(cuantos, 0.1), o(cuantos, 0.5), o(cuantos, 0.9), "| fuerza 10/50/90 %", o(fs, 0.1), o(fs, 0.5), o(fs, 0.9), "| intervalo", o(gaps, 0.1), o(gaps, 0.5), o(gaps, 0.9), "variación", (Math.sqrt(gaps.reduce((a, b) => a + (b - m) ** 2, 0) / gaps.length) / m).toFixed(2));
}
