// Los motores sin navegador: maneja cada auto con sus fichas (vueltas, marchas, cambios y petardeos) y escribe un WAV
// corto por auto: ralentí, acelerada a fondo con los cambios, soltar, otro acelerón, soltar y crucero.
//   node survey/sonido-autos.mjs [salida=survey/cache/sonido/ahora] [--de carpeta-con-sound.js-de-antes] [--solo gol,r12] [--interior] [--calle abierta|calle|canon|tunel] [--piso ripio] [--mojado 1]
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { specFor } from "../src/fisica/physics.js";
import { tuned, PRESETS } from "../src/taller/tune.js";
import { PROPIOS } from "../src/vehiculos/garaje.js";

const args = process.argv.slice(2),
  opcion = (n) => {
    const i = args.indexOf(n);
    return i < 0 ? null : args.splice(i, 2)[1];
  };
const de = resolve(opcion("--de") || "."),
  solo = opcion("--solo")?.split(","),
  // Lo que hay alrededor (calle.js): campo abierto, calle de barrio, avenida entre edificios, bajo nivel.
  CALLES = { abierta: { izq: [99, 0], der: [99, 0], cerrado: 0, tunel: 0 }, calle: { izq: [7, 0.6], der: [9, 0.6], cerrado: 0.35, tunel: 0 }, canon: { izq: [9, 1], der: [14, 1], cerrado: 1, tunel: 0 }, tunel: { izq: [4, 1], der: [7, 1], cerrado: 0.4, tunel: 1 } },
  calle = CALLES[opcion("--calle")] || null,
  piso = opcion("--piso") || "asfalto",
  mojado = +(opcion("--mojado") || 0),
  dentro = args.includes("--interior"),
  salida = resolve(args.find((a) => !a.startsWith("--")) || "survey/cache/sonido/ahora");
mkdirSync(salida, { recursive: true });
const { Sintetizador } = await import(pathToFileURL(de + "/public/sonido/sintesis.js"));
const { Exhaust } = await import(pathToFileURL(de + "/src/sonido/escape.js"));
const SR = 48000;

export function wav(archivo, L, R) {
  const n = L.length,
    b = Buffer.alloc(44 + n * 4),
    corto = (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32767)));
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + n * 4, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24);
  b.writeUInt32LE(SR * 4, 28);
  b.writeUInt16LE(4, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    b.writeInt16LE(corto(L[i]), 44 + i * 4);
    b.writeInt16LE(corto(R[i]), 46 + i * 4);
  }
  writeFileSync(archivo, b);
}

const par = (C, rpm) => {
  const t = C.torque;
  for (let i = 1; i < t.length; i++) if (rpm <= t[i][0]) return t[i - 1][1] + ((t[i][1] - t[i - 1][1]) * Math.max(0, rpm - t[i - 1][0])) / (t[i][0] - t[i - 1][0]);
  return t.at(-1)[1];
};
// Acelerador según el momento: [hasta (s), pie].
const PIE = [[1.8, 0], [10.5, 1], [13, 0], [15.5, 1], [18, 0], [21, 0.22]];

/** Hace andar el auto `C` 21 s. Devuelve el audio y, por cuadro, vueltas, marcha y pie. */
export function vuelta(C, nombre) {
  const s = new Sintetizador(SR, 4242),
    x = new Exhaust(((a) => () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646)(77)),
    n = Math.round((21 * SR) / 128),
    L = new Float32Array(n * 128),
    R = new Float32Array(n * 128),
    tel = [],
    pops = [];
  if (s.cargar && existsSync(de + "/public/sonido/motores.bin")) {
    const f = readFileSync(de + "/public/sonido/motores.bin");
    s.cargar(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength), true);
  }
  if (s.cargarPetardeos) {
    const f = readFileSync(de + "/public/sonido/petardeos.bin");
    s.cargarPetardeos(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength));
  }
  let v = 0,
    marcha = 1,
    cambio = 0,
    rpm = C.idle,
    prox = 0;
  const l = new Float32Array(128),
    r = new Float32Array(128);
  for (let i = -300; i < n; i++) {
    const t = (i * 128) / SR;
    if (t >= prox || i === -300) {
      if (t >= 0) prox += 1 / 60;
      const pie = PIE.find(([h]) => t < h)?.[1] ?? 0,
        dt = t >= 0 ? 1 / 60 : 0,
        rel = C.gears[marcha - 1] * C.final,
        rueda = (v / C.r) * rel * (30 / Math.PI);
      cambio = Math.max(0, cambio - dt);
      const meta = Math.max(C.idle, cambio ? rueda : Math.max(rueda, C.idle + pie * (C.launch - C.idle) * (marcha === 1 ? 1 : 0)));
      rpm += (meta - rpm) * Math.min(1, dt / 0.05 || 1);
      const F = cambio || rpm > C.cut ? 0 : pie ? (pie * par(C, rpm) * rel * C.eff) / C.r : -(0.012 * rpm * rel) / C.r;
      v = Math.max(0, v + ((Math.min(F, 0.55 * C.m * 9.8) - 0.6 * C.cda * v * v - C.crr * C.m * 9.8 * (v > 0.1 ? 1 : 0)) / C.m) * dt);
      if (!cambio && pie > 0.5 && rpm > C.up && marcha < C.gears.length) (marcha++, (cambio = 0.28));
      else if (!cambio && pie < 0.5 && rueda < C.downCoast && marcha > 1) (marcha--, (cambio = 0.2));
      const eventos = x.update(dt, { open: C.escape || 0, throttle: pie, rpm, cut: C.cut, shift: cambio, gear: marcha, diesel: C.diesel, turbo: C.turbo, name: C.name });
      // Antes devolvía sólo la fuerza.
      for (const o of eventos) {
        const e = typeof o === "number" ? { f: o, en: 0, azul: 0 } : o;
        s.evento({ t: "golpe", tipo: "estampido", f: e.f, en: e.en });
        pops.push([t + e.en, e.f, e.azul]);
      }
      s.set({ rpm, carga: pie, cambio: cambio > 0, marcha, v, auto: nombre, diesel: C.diesel, corte: C.cut, escape: C.escape || 0, turbo: !!C.turbo, interior: dentro ? 1 : 0, cerca: 1, piso, mojado, calle, zona: { ciudad: 0, barrio: 0, ruta: 0 }, voces: [] });
      if (t >= 0) tel.push([t, rpm, marcha, pie]);
    }
    s.render(l, r);
    if (i >= 0) (L.set(l, i * 128), R.set(r, i * 128));
  }
  return { L, R, tel, pops, sint: s };
}

const autos = PROPIOS.filter((a) => !solo || solo.includes(a));
const lista = autos.map((a) => [a, specFor(a), a]);
for (const [a, p] of [["gol", "Picadas"], ["r12", "Rally"], ["hilux", "Picadas"]]) if (autos.includes(a)) lista.push([a + "-potenciado", tuned(a, PRESETS[p]), a]);
for (const [archivo, C, nombre] of lista) {
  const { L, R, tel, pops } = vuelta(C, nombre);
  wav(`${salida}/${archivo}${dentro ? "-interior" : ""}.wav`, L, R);
  let pico = 0,
    salto = 0;
  for (let i = 1; i < L.length; i++) ((pico = Math.max(pico, Math.abs(L[i]))), (salto = Math.max(salto, Math.abs(L[i] - L[i - 1]))));
  const db = (a, b) => {
    let e = 0;
    for (let i = Math.round(a * SR); i < b * SR; i++) e += L[i] * L[i];
    return (10 * Math.log10(e / ((b - a) * SR) + 1e-12)).toFixed(1);
  };
  writeFileSync(`${salida}/${archivo}${dentro ? "-interior" : ""}.json`, JSON.stringify({ tel: tel.map((f) => f.map((v) => +v.toFixed(3))), pops }));
  console.log(archivo.padEnd(18), `ralentí ${db(0.5, 1.7)} dB, a fondo ${db(2.5, 10)}, soltando ${db(11, 12.8)}, crucero ${db(19, 21)}, pico ${pico.toFixed(2)}, salto ${salto.toFixed(3)}, ${pops.length} petardeos, ${Math.max(...tel.map((f) => f[1])).toFixed(0)} rpm`);
}
