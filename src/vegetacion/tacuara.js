// Tacuara: la caña de la selva misionera y las yungas. Decenas de cañas salen de una misma base, suben juntas, se abren y cuelgan en la punta.
// Era una mata de pasto de 45 cm estirada a seis metros: un pinito amarillo de punta fina al lado del camino colorado.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const TACUARA = { ancho: 5.2, alto: 6.5, tonos: [0xffffff, 0xe9efcf, 0xd3e0bd] };

/** Las cañas de una mata en un cuadro de 1 x 1 (y para arriba): cada una, su recorrido de la base a la punta. r: sorteo de 0 a 1. */
export function canas(r, n = 46) {
  return Array.from({ length: n }, (_, k) => {
    const lado = (k + 0.5) / n - 0.5 + (r() - 0.5) * 0.12, // de -0,5 a 0,5: las de afuera se abren más y llegan menos alto
      base = 0.5 + lado * 0.22,
      alto = 0.95 - 0.55 * Math.abs(lado) - 0.2 * r(),
      abre = lado * (0.6 + 0.3 * r()),
      cuelga = 0.1 + 0.16 * r();
    return Array.from({ length: 15 }, (_, i) => {
      const t = i / 14;
      return [Math.min(0.97, Math.max(0.03, base + abre * t ** 2.2)), alto * (1 - (1 - t) ** 1.9) - cuelga * Math.max(0, t - 0.7) ** 2 * 8];
    });
  });
}
function dibujo() {
  const S = 256,
    g = document.createElement("canvas").getContext("2d");
  let s = 7;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  g.canvas.width = g.canvas.height = S;
  g.fillStyle = "rgba(96,116,52,0.02)"; // el tono de las hojas: con negro transparente, de lejos la mata se oscurecía
  g.fillRect(0, 0, S, S);
  g.lineCap = "round";
  const lista = canas(r);
  lista.forEach((c, k) => {
    // Las de atrás primero, en sombra.
    const luz = 0.62 + (0.5 * k) / lista.length;
    g.strokeStyle = `hsl(${66 + 14 * r()},${34 + 12 * r()}%,${34 * luz + 8 * r()}%)`;
    g.lineWidth = 1.8 + 1.1 * r();
    g.beginPath();
    c.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x * S, (1 - y) * S));
    g.stroke();
    // Ramitos de hojas angostas en los nudos, que cuelgan; abajo la caña está pelada.
    for (let i = 4; i < c.length; i++)
      for (let h = 0; h < 5; h++) {
        const x = c[i][0] * S, y = (1 - c[i][1]) * S, a = Math.PI * (0.5 + (r() - 0.5) * 1.1), L = 9 + 10 * r();
        g.fillStyle = `hsl(${76 + 18 * r()},${36 + 16 * r()}%,${(25 + 15 * r()) * luz}%)`;
        g.beginPath();
        g.ellipse(x + (Math.cos(a) * L) / 2, y + (Math.sin(a) * L) / 2, L / 2, 1.9, a, 0, Math.PI * 2);
        g.fill();
      }
  });
  const tex = new T.CanvasTexture(g.canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
/** { geometria, textura }: cuatro planos que se cruzan, el pie en y = 0. */
export function tacuara() {
  const geometria = mergeGeometries([0, 1, 2, 3].map((k) => new T.PlaneGeometry(1, 1).translate((k & 1) * 0.1 - 0.05, 0.5, 0).rotateY((k * Math.PI) / 4 + 0.1 * (k & 1)))),
    n = geometria.attributes.normal;
  for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, 1, 0);
  return { geometria, textura: dibujo() };
}
