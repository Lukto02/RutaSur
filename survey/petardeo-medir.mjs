// Mide los estampidos de una grabación (o de lo que sale de survey/sonido-autos.mjs): cuándo pegan, cuánto sobresalen del
// motor, cómo se reparte su energía, cuánto tardan en apagarse y cómo son los intervalos entre uno y otro.
//   node survey/petardeo-medir.mjs archivo.wav [desde hasta] [--lista]       (WAV de 16 bits, mono o estéreo)
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function leerWav(f) {
  const b = readFileSync(f);
  let i = 12, canales = 1, sr = 48000;
  for (;;) {
    const id = b.toString("ascii", i, i + 4), n = b.readUInt32LE(i + 4);
    if (id === "fmt ") ((canales = b.readUInt16LE(i + 10)), (sr = b.readUInt32LE(i + 12)));
    if (id === "data") {
      const s = new Int16Array(b.buffer.slice(b.byteOffset + i + 8, b.byteOffset + i + 8 + Math.min(n, b.length - i - 8 - ((b.length - i - 8) % 2)))),
        x = new Float32Array(Math.floor(s.length / canales));
      for (let k = 0; k < x.length; k++) for (let c = 0; c < canales; c++) x[k] += s[k * canales + c] / 32768 / canales;
      return { x, sr };
    }
    i += 8 + n + (n & 1);
  }
}
// Pasabanda de dos polos por lado (dos pasadas de un RBJ).
const filtra = (x, sr, tipo, f) => {
  const w = (2 * Math.PI * f) / sr, c = Math.cos(w), al = Math.sin(w) / 1.4142,
    [b0, b1] = tipo === "lp" ? [(1 - c) / 2, 1 - c] : [(1 + c) / 2, -(1 + c)], a0 = 1 + al, y = new Float32Array(x.length);
  let z1 = 0, z2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = (b0 / a0) * x[i] + z1;
    z1 = (b1 / a0) * x[i] + ((2 * c) / a0) * v + z2;
    z2 = (b0 / a0) * x[i] - ((1 - al) / a0) * v;
    y[i] = v;
  }
  return y;
};
export const banda = (x, sr, a, b) => filtra(filtra(filtra(filtra(x, sr, "hp", a), sr, "hp", a), sr, "lp", b), sr, "lp", b);
export const BANDAS = [[40, 150], [150, 500], [500, 1500], [1500, 4000], [4000, 12000]];

/** Los estampidos: subidas de más de `db` sobre lo de alrededor (mediana de 120 ms antes), en 700 a 9000 Hz. */
export function estampidos(x, sr, { db = 9, junto = 0.012 } = {}) {
  const h = banda(x, sr, 700, 9000), p = Math.round(sr * 0.002), n = Math.floor(h.length / p), e = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = i * p; k < (i + 1) * p; k++) s += h[k] * h[k];
    e[i] = 10 * Math.log10(s / p + 1e-10);
  }
  const out = [];
  for (let i = 60; i < n - 2; i++) {
    const antes = Array.from(e.subarray(i - 60, i - 1)).sort((a, b) => a - b)[30];
    if (e[i] > antes + db && e[i] >= e[i - 1] && e[i] >= e[i + 1] && e[i] > e[i - 3] + 4 && (!out.length || i * 0.002 - out.at(-1).t > junto)) out.push({ t: +(i * 0.002).toFixed(3), sobre: +(e[i] - antes).toFixed(1), nivel: e[i], i });
  }
  // Reparto de la energía en los 60 ms del golpe, y cuánto tarda en bajar 10 y 20 dB (todo el ancho).
  const todo = BANDAS.map(([a, b]) => banda(x, sr, a, b));
  for (const o of out) {
    const de = Math.max(0, Math.round((o.t - 0.003) * sr)), a = Math.min(x.length, de + Math.round(0.06 * sr)),
      E = todo.map((y) => { let s = 0; for (let k = de; k < a; k++) s += y[k] * y[k]; return s; }), t = E.reduce((p, v) => p + v, 1e-12);
    o.bandas = E.map((v) => Math.round((100 * v) / t));
    const env = (k) => { let s = 0; const d = de + k * 144; for (let j = d; j < d + 240 && j < x.length; j++) s += x[j] * x[j]; return 10 * Math.log10(s / 240 + 1e-10); };
    const L = Array.from({ length: 160 }, (_, k) => env(k)), top = Math.max(...L.slice(0, 8)), at = L.indexOf(top);
    o.cae = [10, 20].map((d) => { const k = L.findIndex((v, j) => j > at && v < top - d); return k < 0 ? null : Math.round(((k - at) * 144000) / sr); });
  }
  return out;
}
const est = (v) => { const s = [...v].sort((a, b) => a - b), m = v.reduce((a, b) => a + b, 0) / v.length; return { n: v.length, media: m, mediana: s[s.length >> 1], min: s[0], max: s.at(-1), cv: Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) / m }; };
export function resumen(l) {
  const d = l.slice(1).map((o, i) => o.t - l[i].t).filter((v) => v < 0.6), med = (f) => { const s = l.map(f).filter((v) => v !== null).sort((a, b) => a - b); return s[s.length >> 1]; };
  return { n: l.length, intervalo: d.length ? est(d) : null, sobre: l.length ? est(l.map((o) => o.sobre)) : null, bandas: BANDAS.map((_, i) => med((o) => o.bandas[i])), cae10: med((o) => o.cae[0]), cae20: med((o) => o.cae[1]) };
}
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const [f, de, a] = process.argv.slice(2).filter((v) => !v.startsWith("--")), { x, sr } = leerWav(f), z = x.subarray(Math.round((de || 0) * sr), a ? Math.round(a * sr) : x.length), l = estampidos(z, sr), r = resumen(l);
  if (process.argv.includes("--lista")) for (const o of l) console.log(o.t.toFixed(3), "+" + o.sobre + " dB", "bandas", o.bandas.join("/"), "cae 10/20 dB en", o.cae.join("/"), "ms");
  const k = (v) => +v.toFixed(3);
  console.log(f, `${r.n} estampidos`, r.intervalo && `intervalos: mediana ${k(r.intervalo.mediana)} s, media ${k(r.intervalo.media)}, de ${k(r.intervalo.min)} a ${k(r.intervalo.max)}, variación ${k(r.intervalo.cv)}`, r.sobre && `sobresalen ${k(r.sobre.min)} a ${k(r.sobre.max)} dB (mediana ${k(r.sobre.mediana)})`, "bandas", r.bandas.join("/"), "caen 10/20 dB en", r.cae10 + "/" + r.cae20, "ms");
}
