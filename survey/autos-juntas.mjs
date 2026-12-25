// Las juntas de la carrocería de un modelo preparado, de costado y de arriba, con la cuadrícula en metros de los ejes del auto propio (trompa a -z):
// para leer los contornos de la puerta y del capó (aberturas.js) y dónde caen las ópticas. Escribe <salida>-lado.jpg, -arriba.jpg, -frente.jpg y -cola.jpg.
//   node survey/autos-juntas.mjs modelo.glb salida [L=largo si no está a escala]
import sharp from "sharp";
import { acomoda, lee } from "./autos-mira.mjs";
const [modelo, salida, ...resto] = process.argv.slice(2), o = Object.fromEntries(resto.map((r) => r.split("=")));
const T = await lee(modelo), nombres = T.mats.map((m) => m.getName());
if (o.L) acomoda(T, { L: +o.L, yaw: +(o.yaw || 0) });
const TINTE = { chapa: [1, 1, 1], vidrio: [0.55, 0.75, 1], plastico: [0.75, 0.7, 0.6], negro: [0.6, 0.6, 0.6], goma: [0.6, 0.5, 0.7], ambar: [1, 0.7, 0.3], faro: [1, 1, 0.6], roja: [1, 0.4, 0.4], trasera: [1, 0.5, 0.5], cromo: [0.7, 1, 0.9] };
// Cada vista: qué ejes van de costado y para arriba (con su signo) y de dónde se mira.
const VISTAS = { lado: [[2, -1], [1, 1], [0, -1]], arriba: [[2, -1], [0, 1], [1, 1]], frente: [[0, 1], [1, 1], [2, 1]], cola: [[0, -1], [1, 1], [2, -1]] };
for (const [vista, [[a, sa], [b, sb], [c, sc]]] of Object.entries(VISTAS)) {
  const chico = vista === "frente" || vista === "cola", E = chico ? 900 : 440, A = [1e9, -1e9], B = [1e9, -1e9];
  for (let i = 0; i < T.P.length; i += 3) { const u = T.P[i + a] * sa, v = T.P[i + b] * sb; A[0] = Math.min(A[0], u); A[1] = Math.max(A[1], u); B[0] = Math.min(B[0], v); B[1] = Math.max(B[1], v); }
  if (vista === "arriba") B[0] = -0.02;
  const u0 = A[0] - 0.03, v1 = B[1] + 0.03, w = Math.ceil((A[1] + 0.03 - u0) * E), h = Math.ceil((v1 - B[0] + 0.03) * E), Z = new Float32Array(w * h).fill(-9), M = new Int16Array(w * h).fill(-1), px = Buffer.alloc(w * h * 3, 30);
  for (let f = 0; f < T.n; f++) {
    const q = [0, 1, 2].map((k) => [(T.P[9 * f + 3 * k + a] * sa - u0) * E, (v1 - T.P[9 * f + 3 * k + b] * sb) * E, T.P[9 * f + 3 * k + c] * sc]),
      ar = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]);
    if (Math.abs(ar) < 1e-9) continue;
    const [x0, y0] = [0, 1].map((k) => Math.max(0, Math.ceil(Math.min(q[0][k], q[1][k], q[2][k])))), [x1, y1] = [0, 1].map((k) => Math.min([w, h][k] - 1, Math.max(q[0][k], q[1][k], q[2][k])));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const s = ((x - q[0][0]) * (q[2][1] - q[0][1]) - (y - q[0][1]) * (q[2][0] - q[0][0])) / ar, t = ((q[1][0] - q[0][0]) * (y - q[0][1]) - (q[1][1] - q[0][1]) * (x - q[0][0])) / ar;
        if (s < 0 || t < 0 || s + t > 1) continue;
        const z = q[0][2] + s * (q[1][2] - q[0][2]) + t * (q[2][2] - q[0][2]), i = y * w + x;
        if (z > Z[i]) (Z[i] = z), (M[i] = T.M[f]);
      }
  }
  // Lo hundido contra lo que lo rodea, en negro.
  for (let y = 4; y < h - 4; y++) for (let x = 4; x < w - 4; x++) {
    const i = y * w + x;
    if (M[i] < 0) continue;
    const l = [[4, 0], [0, 4], [3, 3], [3, -3]].map(([dx, dy]) => Math.min(Z[i + dy * w + dx], Z[i - dy * w - dx]) - Z[i]), hondo = Math.max(...l), g = Math.hypot(Z[i + 1] - Z[i - 1], Z[i + w] - Z[i - w]) * E * 0.5;
    const luz = hondo > 0.0015 ? Math.max(0, 0.4 - hondo * 60) : 0.55 + 0.45 / (1 + g), t = TINTE[nombres[M[i]]] || [0.8, 0.6, 1];
    for (let k = 0; k < 3; k++) px[3 * i + k] = 255 * luz * t[k];
  }
  const lineas = [], paso = chico ? 0.05 : 0.1;
  for (let u = Math.ceil(u0 / paso) * paso; u < u0 + w / E; u += paso) { const x = (u - u0) * E, r = Math.round(u * 100) / 100; lineas.push(`<path d="M${x} 0V${h}" stroke="${Math.abs(r % 0.5) < 0.01 || Math.abs(r % 0.5) > 0.49 ? "#f40" : "#08f"}" stroke-width=".6" opacity=".55"/><text x="${x + 1}" y="10" font-size="10" fill="#ff0">${(r * 1).toFixed(chico ? 2 : 1)}</text>`); }
  for (let v = Math.ceil((v1 - h / E) / paso) * paso; v < v1; v += paso) { const y = (v1 - v) * E, r = Math.round(v * 100) / 100; lineas.push(`<path d="M0 ${y}H${w}" stroke="${Math.abs(r % 0.5) < 0.01 || Math.abs(r % 0.5) > 0.49 ? "#f40" : "#08f"}" stroke-width=".6" opacity=".55"/><text x="1" y="${y - 1}" font-size="10" fill="#ff0">${r.toFixed(chico ? 2 : 1)}</text>`); }
  await sharp(px, { raw: { width: w, height: h, channels: 3 } }).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${lineas.join("")}</svg>`) }]).jpeg({ quality: 88 }).toFile(`${salida}-${vista}.jpg`);
}
