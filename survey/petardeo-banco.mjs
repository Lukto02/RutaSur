// Arma public/sonido/petardeos.bin: estampidos de escape de verdad, uno por uno, que usa motores.js (Estampido).
//   node survey/petardeo-banco.mjs <grabación>       (ffmpeg)
// La grabación: "Audi R8 Idling Reving Backfire.wav", de Jonas_Jocys (freesound.org/s/457733, CC BY 4.0); va en creditos.html y no
// queda en el proyecto. Dos micrófonos: uno de arriba (canal 0) y otro atrás del auto (canal 1). Se eligen los golpes que salen
// limpios: mucho más fuertes que lo de antes, sin recortar y con un hueco después.
// El archivo: "RSP1", largo de la cabecera (u32), cabecera JSON { sr, golpes: [{ de, n, brillo, dura }] }, muestras en ley mu de 8 bits.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { banda, estampidos } from "./petardeo-medir.mjs";
const f = process.argv[2], SR = 32000, golpes = [];
for (const canal of [0, 1]) {
  const b = execFileSync("ffmpeg", ["-v", "error", "-i", f, "-af", `pan=mono|c0=c${canal},highpass=f=38`, "-ar", String(SR), "-f", "f32le", "-"], { maxBuffer: 1 << 28 }),
    x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)),
    rms = (a, n) => { let s = 0; for (let i = Math.max(0, a); i < a + n; i++) s += x[i] * x[i]; return Math.sqrt(s / n); };
  for (const o of estampidos(x, SR, { db: 13, junto: 0.02 })) {
    // Dónde arranca: la primera muestra que pasa la quinta parte del pico.
    const c = Math.round(o.t * SR);
    let pico = 0;
    for (let i = c - 100; i < c + 700; i++) pico = Math.max(pico, Math.abs(x[i] || 0));
    let i0 = c - 200;
    while (i0 < c + 400 && Math.abs(x[i0]) < pico * 0.2) i0++;
    const fondo = Math.max(rms(i0 - 1000, 840), 1e-5), P = 64, env = [];
    for (let k = 0; k < 60; k++) env.push(rms(i0 + k * P, P * 2));
    const top = Math.max(...env.slice(0, 16));
    if (pico < 0.06 || top < fondo * 5) continue;
    // Recortado en la toma: muchas muestras pegadas al pico.
    let pegadas = 0;
    for (let i = i0; i < i0 + 900; i++) if (Math.abs(x[i]) > pico * 0.97) pegadas++;
    if (pegadas > 9) continue;
    // Hasta que vuelve al motor, o hasta justo antes de que pegue otro más fuerte.
    let fin = env.findIndex((v, k) => k > 5 && v < Math.max(fondo * 1.7, top * 0.035));
    if (fin < 0) fin = 59;
    let n = fin * P + 64;
    for (let k = 12; k < fin; k++) if (env[k] > top * 1.05) { n = Math.min(n, k * P - 64); break; }
    if (n < 0.011 * SR) continue;
    const de = i0 - 26, y = x.slice(de, de + n + 26), L = y.length;
    for (let i = 0; i < 20; i++) y[i] *= (i / 20) ** 2;
    const cola = Math.min(400, L >> 1);
    for (let i = 0; i < cola; i++) y[L - 1 - i] *= (i / cola) ** 1.5;
    let e = 0, m = 0;
    for (const v of y) ((e += v * v), (m = Math.max(m, Math.abs(v))));
    const alto = banda(y, SR, 1500, 12000);
    let ea = 0;
    for (const v of alto) ea += v * v;
    golpes.push({ canal, t: o.t, y, m, brillo: +(ea / e).toFixed(3), dura: +(L / SR).toFixed(4), limpio: top / fondo });
  }
}
golpes.sort((a, b) => b.limpio - a.limpio);
golpes.length = Math.min(golpes.length, 40);
golpes.sort((a, b) => a.brillo - b.brillo);
const mu = (v) => { const a = Math.min(1, Math.abs(v)), q = Math.round((127 * Math.log(1 + 255 * a)) / Math.log(256)); return 128 + (v < 0 ? -q : q); };
let de = 0;
const cab = { sr: SR, golpes: [] }, partes = [];
for (const g of golpes) {
  cab.golpes.push({ de, n: g.y.length, brillo: g.brillo, dura: g.dura });
  partes.push(Uint8Array.from(g.y, (v) => mu(v / g.m)));
  de += g.y.length;
  console.log(g.canal, g.t.toFixed(2), (g.dura * 1000).toFixed(0) + " ms", "brillo", g.brillo, "sobre el motor ×" + g.limpio.toFixed(0));
}
let txt = JSON.stringify(cab);
const h = Buffer.alloc(8);
h.write("RSP1", 0);
h.writeUInt32LE(Buffer.byteLength(txt), 4);
writeFileSync(new URL("../public/sonido/petardeos.bin", import.meta.url), Buffer.concat([h, Buffer.from(txt), ...partes]));
console.log(golpes.length + " golpes, " + ((de + txt.length) / 1024).toFixed(0) + " KB");
