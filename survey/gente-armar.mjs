// Lo que deja survey/gente-cuerpos.py, reducido a tres niveles y guardado para el juego:
//    node survey/gente-armar.mjs      -> public/gente/cuerpos.bin y ropa.webp
// Los tres niveles leen los mismos vértices (el de lejos es un subconjunto del de cerca): en la placa hay una sola copia de cada cuerpo.
// Formato: largo del encabezado (u32), encabezado JSON y los bloques que nombra, cada uno alineado a 4 bytes.
import fs from "node:fs";
import sharp from "sharp";
import { MeshoptSimplifier as S } from "meshoptimizer";
await S.ready;
S.useExperimentalFeatures = true;
const dir = "survey/cache/gente/armado",
  meta = JSON.parse(fs.readFileSync(`${dir}/piezas.json`)),
  crudo = fs.readFileSync(`${dir}/piezas.bin`),
  buf = crudo.buffer.slice(crudo.byteOffset, crudo.byteOffset + crudo.byteLength),
  K = meta.cuerpos.length;
// Triángulos por nivel: a menos de 9 m, hasta 28 y más lejos (0: no va).
const META = {
  cara: [1500, 460, 110], cuello: [160, 60, 20], mano: [900, 200, 40], ante: [150, 60, 24], brazo: [180, 72, 24], hombro: [160, 60, 0], muslo: [130, 70, 24], canilla: [170, 80, 32], empeine: [140, 50, 0],
  remera: [760, 280, 90], camisa: [1000, 330, 104], campera: [1300, 420, 0], buzo: [850, 300, 0], saco: [1400, 420, 0], musculosa: [640, 240, 0], mameluco: [1100, 360, 0], bajomameluco: [340, 130, 0],
  jean: [860, 300, 90], calza: [600, 240, 0], bermuda: [520, 210, 60], pollera: [300, 130, 44], larga: [640, 240, 64], zapatilla: [560, 160, 0], zapato: [440, 140, 40], bota: [440, 130, 0], chatita: [420, 120, 0],
  corto: [800, 300, 70], medio: [700, 280, 0], largo: [900, 320, 80], cola: [1000, 340, 0], tirante: [300, 130, 0], melena: [800, 280, 0], gorra: [560, 180, 44], boina: [340, 130, 40], sombrero: [440, 160, 50], ojos: [172, 60, 0],
  casco: [256, 130, 60], lana: [280, 120, 40], rodete: [120, 60, 0], faldon: [360, 140, 40], mochila: [156, 90, 40], tiras: [36, 36, 0], bolsa: [86, 50, 24], cartera: [20, 20, 0], paraguas: [60, 60, 24], mate: [86, 40, 0],
  termo: [68, 40, 0], paja: [44, 30, 14], silla: [160, 120, 60], bombilla: [8, 0, 0], celular: [12, 12, 0], mango: [10, 10, 0], escoba: [12, 12, 12], baston: [24, 12, 12],
};
// De lejos varias prendas se dibujan con la misma malla. slot: 0 arriba, 1 abajo, 2 calzado, 3 pelo, 4 gorro (gente-dibujo.js).
const bits = (...n) => n.reduce((a, b) => a | (1 << b), 0),
  LEJOS = { remera: bits(0, 6, 7), camisa: bits(1, 2, 3, 4, 5), jean: bits(0, 1, 5, 6), zapato: 0xfff, corto: bits(1, 2), largo: bits(3, 4, 5, 7), gorra: bits(1, 5) };
let at = 0;
const lee = (T, n) => new T(buf, (at += n * 4) - n * 4, n);
const V = { uv: [], hueso: [], P: Array.from({ length: K }, () => []), N: Array.from({ length: K }, () => []) };
let nv = 0;
const niveles = [[], [], []],
  tabla = [];
for (const p of meta.piezas) {
  const tri = new Uint32Array(lee(Uint32Array, 3 * p.tri)),
    uv = lee(Float32Array, 2 * p.n),
    a = lee(Float32Array, p.n),
    b = lee(Float32Array, p.n),
    w = lee(Float32Array, p.n),
    P = [],
    N = [];
  for (let k = 0; k < K; k++) P.push(new Float32Array(lee(Float32Array, 3 * p.n))), N.push(lee(Float32Array, 3 * p.n));
  // Se reduce mirando el cuerpo del medio de los que la usan; uv, normal y hueso, como atributos.
  const m = META[p.nombre] || (p.nombre.startsWith("banda") ? [36, 36, 36] : null);
  if (!m) throw new Error("sin meta: " + p.nombre);
  const base = P[1],
    atr = new Float32Array(6 * p.n);
  for (let i = 0; i < p.n; i++) atr.set([N[1][3 * i], N[1][3 * i + 1], N[1][3 * i + 2], uv[2 * i] * 4, uv[2 * i + 1] * 2.5, a[i] * 0.1], 6 * i);
  const reduce = (idx, n) => {
    if (3 * n >= idx.length) return idx;
    let [r] = S.simplifyWithAttributes(idx, base, 3, atr, 6, [0.3, 0.3, 0.3, 0.6, 0.6, 0.3], null, 3 * n, 0.2, ["Prune"]);
    // Con las costuras de la textura puede no llegar: ahí se sueltan.
    if (r.length > 3 * n * 1.25) [r] = S.simplifyWithAttributes(idx, base, 3, atr, 6, [0.2, 0.2, 0.2, 0.2, 0.2, 0.2], null, 3 * n, 0.4, ["Prune", "Permissive"]);
    return r;
  };
  const suma = (idx, mascara) => {
    // Los vértices que usa, al final de la lista común; devuelve de viejo a nuevo.
    const nuevo = new Map();
    for (const i of idx) {
      if (nuevo.has(i)) continue;
      nuevo.set(i, nv++);
      V.uv.push(Math.round(uv[2 * i] * 65535), Math.round(uv[2 * i + 1] * 65535));
      V.hueso.push(a[i] + 16 * b[i], Math.round(w[i] * 255), p.tono, 0, p.slot + 8 * mascara);
      for (let k = 0; k < K; k++) {
        for (let c = 0; c < 3; c++) V.P[k].push(Math.max(-32767, Math.min(32767, Math.round((P[k][3 * i + c] / 2.1) * 32767))));
        const [x, y, z] = [0, 1, 2].map((c) => N[k][3 * i + c]),
          s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
        let ox = x / s,
          oy = z / s;
        if (y < 0) [ox, oy] = [(1 - Math.abs(oy)) * (ox >= 0 ? 1 : -1), (1 - Math.abs(ox)) * (oy >= 0 ? 1 : -1)];
        V.N[k].push(Math.round(ox * 127), Math.round(oy * 127));
      }
    }
    return nuevo;
  };
  const L0 = reduce(tri, m[0]),
    L1 = m[1] ? reduce(L0, m[1]) : new Uint32Array(0),
    L2 = m[2] ? reduce(L1, m[2]) : new Uint32Array(0);
  // Cada nivel en su orden: el de cerca no arrastra vértices del de lejos.
  const n1 = suma(L0, p.mascara);
  for (const i of L0) niveles[0].push(n1.get(i));
  for (const i of L1) niveles[1].push(n1.get(i));
  const otra = LEJOS[p.nombre],
    n2 = otra && L2.length ? suma(L2, otra) : n1;
  for (const i of L2) niveles[2].push(n2.get(i));
  tabla.push([p.nombre, p.tri, L0.length / 3, L1.length / 3, L2.length / 3]);
}
console.log(tabla.map((t) => t.join(" ")).join(" · "));
if (nv > 65535) throw new Error("no entra en 16 bits");
const bloques = [],
  cabeza = { v: 1, n: nv, cuerpos: meta.cuerpos, cara: meta.cara, bloques: {} };
let off = 0;
const pone = (n, arr) => {
  const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength),
    r = Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
  cabeza.bloques[n] = [off, arr.length];
  off += r.length;
  bloques.push(r);
};
niveles.forEach((l, i) => pone("i" + i, Uint16Array.from(l)));
pone("uv", Uint16Array.from(V.uv));
pone("hueso", Uint8Array.from(V.hueso.filter((_, i) => i % 5 < 4)));
pone("quien", Uint16Array.from(V.hueso.filter((_, i) => i % 5 === 4)));
for (let k = 0; k < K; k++) pone("p" + k, Int16Array.from(V.P[k])), pone("n" + k, Int8Array.from(V.N[k]));
let j = Buffer.from(JSON.stringify(cabeza));
j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]);
const largo = Buffer.alloc(4);
largo.writeUInt32LE(j.length);
fs.mkdirSync("public/gente", { recursive: true });
fs.writeFileSync("public/gente/cuerpos.bin", Buffer.concat([largo, j, ...bloques]));
await sharp(`${dir}/ropa.png`).webp({ quality: 86, alphaQuality: 90, exact: true }).toFile("public/gente/ropa.webp");
console.log(nv, "vértices;", niveles.map((l) => l.length / 3).join(" + "), "triángulos;", ["cuerpos.bin", "ropa.webp"].map((f) => `${f} ${(fs.statSync("public/gente/" + f).size / 1024).toFixed(0)} KB`).join(", "));
