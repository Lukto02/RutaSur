// La lámina de las flores bajas (flores.js), hecha por código: una columna de 128 px por planta. Vistas de costado, como las demás matas.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { conViento } from "../cielo/viento.js";
import { litFromAbove } from "./foliage.js";

const COL = 128,
  N = 5;
// [espiga (lupino) o ramillete, tonos de flor (hsl), tonos de hoja]
const PLANTAS = [
  { espiga: 1, flor: [262, 48, 50], punta: [270, 40, 72], hoja: [96, 30, 34] }, // lupino violeta
  { espiga: 1, flor: [326, 52, 62], punta: [330, 55, 82], hoja: [96, 30, 34] }, // rosa
  { espiga: 1, flor: [236, 38, 66], punta: [50, 30, 90], hoja: [98, 28, 36] }, // celeste y blanco
  { espiga: 0, flor: [268, 46, 46], punta: [285, 45, 58], hoja: [92, 20, 38] }, // flor morada
  { espiga: 0, flor: [53, 88, 52], punta: [56, 90, 64], hoja: [84, 26, 36] }, // nabo
];
function lamina() {
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.canvas.width = COL * N;
  ctx.canvas.height = COL;
  let s = 4177;
  const r = () => (s = (1664525 * s + 1013904223) >>> 0) / 4294967296,
    hsl = ([h, a, l], dl = 0) => `hsl(${h + (r() - 0.5) * 10}, ${a}%, ${Math.max(5, l + dl)}%)`;
  PLANTAS.forEach((p, k) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(k * COL + 1, 0, COL - 2, COL);
    ctx.clip();
    ctx.translate(k * COL, 0);
    ctx.fillStyle = `hsla(${p.hoja[0]}, 20%, 45%, 0.02)`; // el fondo del color de la hoja (ver tuftTexture en campo.js)
    ctx.fillRect(0, 0, COL, COL);
    // Hojas: abajo, de la base hacia los lados; oscuras adentro.
    for (let n = 0; n < 170; n++) {
      const t = n / 170,
        x = COL / 2 + (r() - 0.5) * COL * 0.72,
        y = COL - 4 - r() * COL * (p.espiga ? 0.42 : 0.62) * (1 - Math.abs(x / COL - 0.5) * 1.2);
      ctx.fillStyle = hsl(p.hoja, -12 + 22 * t + r() * 8);
      for (let q = 0; q < (p.espiga ? 5 : 2); q++) {
        const a = -Math.PI / 2 + (q - 2) * 0.62 + (r() - 0.5) * 0.4;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 5.5, 1.7, a, 0, 6.29);
        ctx.fill();
      }
    }
    if (p.espiga)
      // Espigas paradas, de abajo ancha a la punta fina y más clara.
      for (let n = 0; n < 9; n++) {
        const x = COL * (0.14 + 0.09 * n) + (r() - 0.5) * 6,
          alto = COL * (0.36 + 0.16 * r()),
          top = COL * (0.03 + 0.2 * r() + 0.18 * Math.abs(n / 8 - 0.5)),
          lean = (x / COL - 0.5) * 14;
        ctx.strokeStyle = hsl(p.hoja, 4);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(COL / 2 + (x - COL / 2) * 0.6, COL * 0.95);
        ctx.lineTo(x, top + alto);
        ctx.stroke();
        for (let q = 0; q < 95; q++) {
          const v = r(),
            w = 6.2 * (0.25 + 0.75 * v);
          ctx.fillStyle = v < 0.2 ? hsl(p.punta, r() * 8) : hsl(p.flor, (r() - 0.45) * 22);
          ctx.beginPath();
          ctx.ellipse(x + lean * (1 - v) + (r() - 0.5) * 2 * w, top + v * alto, 2.6, 2, r() * 3, 0, 6.29);
          ctx.fill();
        }
      }
    else
      for (let n = 0; n < 210; n++) {
        const x = COL / 2 + (r() - 0.5) * COL * 0.86,
          y = COL * (0.08 + 0.5 * r() ** 1.3 + 0.35 * Math.abs(x / COL - 0.5));
        ctx.fillStyle = r() < 0.25 ? hsl(p.punta, 0) : hsl(p.flor, (r() - 0.4) * 18);
        ctx.beginPath();
        ctx.ellipse(x, y, 3.1, 2.4, r() * 3, 0, 6.29);
        ctx.fill();
      }
    ctx.restore();
  });
  const tex = new T.CanvasTexture(ctx.canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.generateMipmaps = false; // con mipmaps los huecos se llenan del fondo
  tex.minFilter = T.LinearFilter;
  return tex;
}
let hecho = null;
/** { formas: una geometría por columna, material }: se arman una vez y se comparten. */
export function floresDibujo() {
  if (hecho) return hecho;
  const formas = PLANTAS.map((_, k) => {
    const g = mergeGeometries([0, 1, 2].map((a) => new T.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateY((a * Math.PI) / 3))),
      { normal, uv } = g.attributes;
    for (let i = 0; i < normal.count; i++) normal.setXYZ(i, 0, 1, 0), uv.setX(i, (k + 0.01 + 0.98 * uv.getX(i)) / N);
    return g;
  });
  const material = new T.MeshLambertMaterial({ map: lamina(), alphaTest: 0.45, side: T.DoubleSide });
  material.userData.local = false; // compartido entre teselas
  return (hecho = { formas, material: conViento(litFromAbove(material), "mata") });
}
