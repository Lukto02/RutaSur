// Chapa y caños con años: una textura chica compartida por los postes (luminarias, semáforos, carteles de calle, dorso de los carteles).
// Óxido y pintura saltada abajo, donde junta agua, y chorreado desde arriba. Va como `map` de un Lambert común: es el mismo programa que ya usan las
// lomas de burro (furniture.js), así que no suma ninguno. En las pruebas de node, sin lienzo, devuelve null.
import * as T from "three";

let tex;
export function chapaVieja() {
  if (typeof document === "undefined") return null;
  if (tex) return tex;
  const W = 64, H = 256, c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  let s = 91;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = "#f4f4f2";
  g.fillRect(0, 0, W, H);
  const mancha = (x, y, w, h, color) => {
    g.fillStyle = color;
    for (const d of [-W, 0, W]) g.beginPath(), g.ellipse(x + d, y, w, h, 0, 0, 7), g.fill();
  };
  // Rayas de agua sucia de arriba abajo.
  for (let k = 0; k < 26; k++) {
    const x = r() * W, y = r() * H * 0.6, h = 30 + r() * 130, q = g.createLinearGradient(0, y, 0, y + h);
    q.addColorStop(0, "rgba(120,98,78,.3)");
    q.addColorStop(1, "rgba(120,98,78,0)");
    g.fillStyle = q;
    g.fillRect(x, y, 1 + r() * 3, h);
  }
  for (let k = 0; k < 60; k++) mancha(r() * W, r() * H, 0.5 + r() * 1.4, 0.8 + r() * 2.5, `rgba(${125 + r() * 40},${72 + r() * 25},45,${0.35 + r() * 0.45})`);
  // El pie: la pintura saltada y el metal picado, cada vez más tupido.
  for (let k = 0; k < 170; k++) {
    const t = r() ** 2.6;
    mancha(r() * W, H - t * H * 0.42, 1 + r() * 4, 1 + r() * 5, `rgba(${115 + r() * 45},${66 + r() * 26},${40 + r() * 14},${0.25 + r() * 0.5})`);
  }
  tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  return tex;
}
