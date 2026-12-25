// Las dos plantas altas del sotobosque de la selva misionera y las yungas: la tacuara y el chachí.
// Tacuara: decenas de cañas salen de una misma base, suben juntas, se abren y cuelgan en la punta. Era una mata de pasto de 45 cm estirada a
// seis metros: un pinito amarillo de punta fina al lado del camino colorado.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const TACUARA = { ancho: 5.6, alto: 6.5, tonos: [0xffffff, 0xe6f0d4, 0xcfdfc0] };

const azar = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
const lienzo = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d");
};
const textura = (g) => {
  const tex = new T.CanvasTexture(g.canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
};

/** Las cañas de una mata en un cuadro de 1 x 1 (y para arriba): cada una, su recorrido de la base a la punta. r: sorteo de 0 a 1. */
export function canas(r, n = 24) {
  return Array.from({ length: n }, (_, k) => {
    const lado = (((k * 7) % n) + 0.5) / n - 0.5 + (r() - 0.5) * 0.1, // de -0,5 a 0,5: las de afuera se abren más y llegan menos alto
      base = 0.5 + lado * 0.3,
      alto = 0.97 - 0.7 * Math.abs(lado) - 0.24 * r(),
      abre = lado * (0.42 + 0.36 * r()),
      cuelga = 0.08 + 0.16 * r();
    return Array.from({ length: 15 }, (_, i) => {
      const t = i / 14;
      return [Math.min(0.96, Math.max(0.04, base + abre * t ** 2.2)), alto * (1 - (1 - t) ** 1.9) - cuelga * Math.max(0, t - 0.7) ** 2 * 8];
    });
  });
}
export function dibujaTacuara(g, S) {
  const r = azar(7), u = S / 256;
  g.fillStyle = "rgba(58,80,36,0.02)"; // el tono de las hojas: con negro transparente, de lejos la mata se oscurecía
  g.fillRect(0, 0, S, S);
  g.lineCap = "round";
  const lista = canas(r);
  lista.forEach((c, k) => {
    // Las de atrás primero, en sombra; y el pie, tapado por las de adelante, más oscuro que la punta.
    const luz = 0.55 + (0.5 * k) / lista.length, pie = (y) => 0.5 + 0.5 * Math.min(1, y * 1.7);
    g.lineWidth = (1.5 + 0.9 * r()) * u;
    const tono = 72 + 16 * r(), sat = 30 + 14 * r(), lum = 27 + 9 * r();
    for (let i = 1; i < c.length; i++) {
      g.strokeStyle = `hsl(${tono},${sat}%,${lum * luz * pie(c[i][1])}%)`;
      g.beginPath();
      g.moveTo(c[i - 1][0] * S, (1 - c[i - 1][1]) * S);
      g.lineTo(c[i][0] * S, (1 - c[i][1]) * S);
      g.stroke();
    }
    // Ramitos de hojas angostas en los nudos, que cuelgan; abajo la caña está pelada. Por ramos, no parejas: entre uno y otro se ve del otro lado.
    for (let i = 5; i < c.length; i++) {
      const lado = r() < 0.5 ? -1 : 1, claro = 0.8 + 0.4 * r();
      for (let h = 0; h < 7; h++) {
        const x = (c[i][0] * S) + lado * h * 1.6 * u, y = (1 - c[i][1]) * S + h * 1.1 * u, a = Math.PI * 0.5 - lado * (0.15 + 0.9 * r()), L = (8 + 9 * r()) * u;
        g.fillStyle = `hsl(${84 + 18 * r()},${34 + 14 * r()}%,${(17 + 13 * r()) * luz * claro * pie(c[i][1])}%)`;
        g.beginPath();
        g.ellipse(x + (Math.cos(a) * L) / 2, y + (Math.sin(a) * L) / 2, L / 2, 1.35 * u, a, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
}
/** { geometria, textura }: cuatro planos que se cruzan, el pie en y = 0. */
export function tacuara() {
  const geometria = mergeGeometries([0, 1, 2, 3].map((k) => new T.PlaneGeometry(1, 1).translate((k & 1) * 0.1 - 0.05, 0.5, 0).rotateY((k * Math.PI) / 4 + 0.1 * (k & 1)))),
    n = geometria.attributes.normal,
    g = lienzo(512, 512);
  for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, 1, 0);
  dibujaTacuara(g, 512);
  return { geometria, textura: textura(g) };
}

/** Una hoja de chachí (Alsophila): nervio al medio y pinas dentadas que se achican en las dos puntas. Sube por v. */
export function dibujaFronda(g, W, H) {
  const r = azar(11);
  g.fillStyle = "rgba(48,78,34,0.02)";
  g.fillRect(0, 0, W, H);
  for (let y = H * 0.05; y < H * 0.985; y += H / 34)
    for (const lado of [-1, 1]) {
      const v = y / H, largo = W * 0.47 * Math.min(1, 0.35 + v * 3.2) * Math.min(1, (1 - v) * 2.4 + 0.08), cae = largo * 0.22;
      g.strokeStyle = g.fillStyle = `hsl(${96 + 12 * r()},${34 + 10 * r()}%,${25 + 9 * r()}%)`;
      // La pina: un huso con dientes.
      for (let t = 0.04; t < 1; t += 0.09) {
        const x = W / 2 + lado * largo * t, yy = H - y - cae * t, a = (H / 30) * (1 - t * 0.75);
        g.beginPath();
        g.ellipse(x, yy, largo * 0.05, a * 0.62, lado * 0.35, 0, Math.PI * 2);
        g.fill();
      }
    }
  g.strokeStyle = "hsl(70,28%,30%)";
  g.lineWidth = W / 42;
  g.beginPath();
  g.moveTo(W / 2, H);
  g.lineTo(W / 2, H * 0.03);
  g.stroke();
}
/** El penacho del chachí: hojas anchas de tres tramos que salen paradas del mismo punto y caen. Era el de la palmera achicado: varillas sueltas. */
export function chachi() {
  const hojas = [], TRAMO = 0.52;
  for (let k = 0; k < 13; k++) {
    let y = -0.04, z = 0;
    const a = (k / 13) * Math.PI * 2 + (k % 3) * 0.12, sale = [0.75, 1.05, 0.9][k % 3];
    for (let i = 0; i < 3; i++) {
      const inclina = sale + i * 0.42, g = new T.PlaneGeometry(0.62, TRAMO), uv = g.attributes.uv;
      for (let q = 0; q < 4; q++) uv.setY(q, (i + uv.getY(q)) / 3);
      hojas.push(g.translate(0, TRAMO / 2, 0).rotateX(inclina).translate(0, y, z).rotateY(a));
      y += TRAMO * Math.cos(inclina);
      z += TRAMO * Math.sin(inclina);
    }
  }
  const geometria = mergeGeometries(hojas), n = geometria.attributes.normal, g = lienzo(128, 256);
  for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, 1, 0);
  dibujaFronda(g, 128, 256);
  return { geometria, textura: textura(g) };
}
