// Los dibujos de las copas, hechos por código: ramilletes de cada clase de hoja (HOJA, especies.js) para la copa de cerca y la silueta de
// cada porte para la de lejos. Casi grises y claros: el color lo pone la instancia.
// Antes había un solo ramillete para todas las especies y una sola mancha para todas las copas lejanas.
import { HOJA } from "./especies.js";

/** Casillas del dibujo de hojas: una por clase y la última con ramitas peladas. */
export const CASILLAS = [3, 2],
  RAMAS = Object.keys(HOJA).length;
const azarDe = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const lienzo = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d");
};

// Una hoja (o folíolo) que sale de (0, 0) hacia +x. `b` es el lienzo de la inclinación (Ultra): el mismo contorno con para dónde está volcada.
function hoja(a, b, r, x, y, ang, L, ancho, luz, fina) {
  const W = L * ancho,
    h = 72 + r() * 32,
    sat = 14 + r() * 18,
    inclina = b && `rgb(${Math.floor(128 + 120 * (r() * 2 - 1))},${Math.floor(150 + 100 * (r() * 2 - 1))},128)`;
  for (const c of b ? [a, b] : [a]) {
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(L * 0.25, -W, L * 0.7, -W * 0.8, L, 0);
    c.bezierCurveTo(L * 0.7, W * 0.8, L * 0.25, W, 0, 0);
    c.fillStyle = c === a ? `hsl(${h},${sat}%,${luz}%)` : inclina;
    c.fill();
    if (c === a && !fina) {
      // Media hoja en penumbra: se lee el doblez.
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(L * 0.25, W, L * 0.7, W * 0.8, L, 0);
      c.fillStyle = `hsla(${h + 8},${sat}%,${luz * 0.74}%,.55)`;
      c.fill();
      if (L > 26) {
        c.strokeStyle = `hsla(${h - 10},${sat}%,${Math.min(94, luz * 1.18)}%,.6)`;
        c.lineWidth = L * 0.035;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(L * 0.95, 0);
        c.stroke();
      }
    }
    c.restore();
  }
}
// Cómo es la ramita de cada clase, en partes de la casilla. n: cuántas; largo; pasos: nudos; L: largo de la hoja; ancho: sobre el largo;
// abre: el ángulo con la ramita; pares: folíolos por hoja compuesta; cuelga: cuánto tira para abajo.
const RAMITA = {
  [HOJA.ancha]: { n: 92, largo: [0.09, 0.15], pasos: 5, L: [0.036, 0.06], ancho: [0.36, 0.5], abre: [0.5, 1.3] },
  [HOJA.fina]: { n: 78, largo: [0.16, 0.26], pasos: 11, L: [0.026, 0.044], ancho: [0.17, 0.27], abre: [1, 1.35], pares: 1 },
  [HOJA.larga]: { n: 58, largo: [0.16, 0.28], pasos: 6, L: [0.08, 0.13], ancho: [0.085, 0.13], abre: [0.35, 0.9], cuelga: 0.55 },
  [HOJA.aguja]: { n: 100, largo: [0.12, 0.2], pasos: 11, L: [0.05, 0.075], ancho: [0.03, 0.045], abre: [0.35, 1], pares: 1 },
  [HOJA.menuda]: { n: 112, largo: [0.09, 0.15], pasos: 6, L: [0.024, 0.038], ancho: [0.32, 0.46], abre: [0.5, 1.2] },
};
function ramillete(a, b, S, capa, ox, oy) {
  const q = RAMITA[capa],
    r = azarDe(90210 + capa * 733),
    en = ([x, y]) => x + (y - x) * r(),
    // El contorno entra y sale: ramilletes sueltos y huecos por donde pasa el cielo, no un disco lleno.
    borde = (t) => 0.8 + 0.12 * Math.cos(t * 5 + capa) + 0.08 * Math.cos(t * 8 + 2 * capa);
  for (let n = 0; n < q.n; n++) {
    const cap = n / q.n, // de atrás, oscuras, para adelante, claras
      t = r() * Math.PI * 2,
      d0 = 0.4 * r() ** 0.62 * borde(t),
      largo = en(q.largo) * S;
    let dir = t + (r() - 0.5) * 1.7,
      x = ox + (0.5 + Math.cos(t) * d0) * S - Math.cos(dir) * largo * 0.6,
      y = oy + (0.5 + Math.sin(t) * d0) * S - Math.sin(dir) * largo * 0.6;
    const puntos = [[x, y, dir]];
    for (let k = 0; k < q.pasos; k++) {
      dir += (r() - 0.5) * 0.3;
      if (q.cuelga) dir += Math.sin(Math.PI / 2 - dir) * q.cuelga * 0.35;
      x += (Math.cos(dir) * largo) / q.pasos;
      y += (Math.sin(dir) * largo) / q.pasos;
      puntos.push([x, y, dir]);
    }
    a.strokeStyle = "hsl(44,14%,38%)";
    a.lineWidth = Math.max(0.8, S * 0.0032);
    a.beginPath();
    puntos.forEach(([u, v], k) => a[k ? "lineTo" : "moveTo"](u, v));
    a.stroke();
    const luz = 46 + 36 * cap + 8 * r();
    puntos.forEach(([u, v, d], k) => {
      if (Math.hypot(u - ox - S / 2, v - oy - S / 2) > 0.44 * S) return;
      // La hoja compuesta se afina hacia la punta.
      const f = q.pares ? 1 - 0.55 * (k / q.pasos) ** 2 : 1;
      for (const lado of [-1, 1]) {
        if (!q.pares && r() < 0.14) continue;
        const L = en(q.L) * S * f,
          // Que la punta no pase el borde de la casilla.
          ang = d + lado * en(q.abre);
        if (Math.hypot(u + Math.cos(ang) * L - ox - S / 2, v + Math.sin(ang) * L - oy - S / 2) < 0.485 * S) hoja(a, b, r, u, v, ang, L, en(q.ancho), luz + 10 * r() - 5, q.pares);
      }
    });
  }
}
function ramitas(a, S, ox, oy) {
  const r = azarDe(4242),
    rama = (x, y, d, largo, w) => {
      if (w < 0.0016) return;
      a.strokeStyle = `hsl(38,9%,${52 + r() * 16}%)`;
      a.lineWidth = Math.max(0.9, w * S);
      a.beginPath();
      a.moveTo(x, y);
      const hijos = [];
      for (let k = 0; k < 5; k++) {
        d += (r() - 0.5) * 0.42;
        x += Math.cos(d) * largo * 0.2 * S;
        y += Math.sin(d) * largo * 0.2 * S;
        if (Math.hypot(x - ox - S / 2, y - oy - S / 2) > 0.47 * S) break;
        a.lineTo(x, y);
        if (r() < 0.75) hijos.push([x, y, d + (r() < 0.5 ? -1 : 1) * (0.45 + 0.4 * r())]);
      }
      a.stroke();
      for (const [u, v, e] of hijos) rama(u, v, e, largo * 0.62, w * 0.55);
    };
  for (let k = 0; k < 8; k++) rama(ox + S / 2, oy + S / 2, (k / 8) * 6.28 + r() * 0.5, 0.42 + 0.1 * r(), 0.011);
}
/** El dibujo de todas las hojas, S puntos por casilla. Con `vuelco`, también el de la inclinación de cada una. */
export function dibujaHojas(S, vuelco = false) {
  const [nx, ny] = CASILLAS,
    a = lienzo(S * nx, S * ny),
    b = vuelco ? lienzo(S * nx, S * ny) : null;
  if (b) {
    b.fillStyle = "rgb(128,128,128)";
    b.fillRect(0, 0, S * nx, S * ny);
  }
  const en = (k) => [(k % nx) * S, (ny - 1 - Math.floor(k / nx)) * S]; // la v de la textura va de abajo para arriba
  for (const capa of Object.values(HOJA)) ramillete(a, b, S, capa, ...en(capa));
  ramitas(a, S, ...en(RAMAS));
  return { color: a.canvas, vuelco: b?.canvas };
}

/** Siluetas de lejos: casillas de 4 × 3, en el orden de `nombres`. */
export const SILUETAS = [4, 3];
/**
 * matas(nombre): [[x, y, medio ancho, medio alto], ...] en partes de la casilla, con y para arriba: las mismas de la copa de cerca.
 * capa(nombre): la clase de hoja. hojas: el lienzo de dibujaHojas(H). El sombreado (arriba claro, panza oscura) va pintado.
 */
export function dibujaSiluetas(S, nombres, matas, capa, hojas, H) {
  const [nx, ny] = SILUETAS,
    c = lienzo(S * nx, S * ny),
    M = S / 2, // un sello ocupa menos de media casilla: más grande no se ve y cuesta
    tenidas = new Map(),
    // La casilla de hojas oscurecida, una por clase y nivel de luz. Teñirla en cada sello eran más de mil copias enteras: 1,5 s de la carga.
    tenida = (hx, hy, nivel) => {
      const clave = `${hx},${hy},${nivel}`;
      if (!tenidas.has(clave)) {
        const m = lienzo(M, M);
        m.imageSmoothingQuality = "high";
        m.drawImage(hojas, hx, hy, H, H, 0, 0, M, M);
        m.globalCompositeOperation = "source-atop";
        m.fillStyle = `rgba(16,20,10,${(1 - nivel / NIVELES) * 0.85})`;
        m.fillRect(0, 0, M, M);
        tenidas.set(clave, m.canvas);
      }
      return tenidas.get(clave);
    },
    NIVELES = 24;
  nombres.forEach((nombre, k) => {
    const r = azarDe(777 + 131 * k),
      ox = (k % nx) * S,
      oy = (ny - 1 - Math.floor(k / nx)) * S,
      hx = (capa(nombre) % CASILLAS[0]) * H,
      hy = (CASILLAS[1] - 1 - Math.floor(capa(nombre) / CASILLAS[0])) * H,
      lista = matas(nombre);
    c.save();
    c.beginPath();
    c.rect(ox + 1, oy + 1, S - 2, S - 2);
    c.clip();
    // De atrás para adelante, oscuras primero.
    for (let vuelta = 0; vuelta < 3; vuelta++)
      for (const [x, y, w, h, alta] of lista)
        for (let q = 0; q < 4; q++) {
          const a = r() * 6.28,
            d = 0.5 * Math.sqrt(r()) * (1.1 - 0.2 * vuelta),
            px = x + Math.cos(a) * d * w,
            py = y + Math.sin(a) * d * h,
            // De costado, más clara cuanto más arriba en el dibujo; vista desde arriba (alta), según lo que asoma cada mata.
            luz = Math.min(1, 0.52 + 0.14 * vuelta + 0.3 * (alta ?? Math.max(0, Math.min(1, py))) + 0.14 * Math.sin(a));
          c.save();
          c.translate(ox + px * S, oy + (1 - py) * S);
          c.scale(w * 1.25, h * 1.25);
          c.rotate(r() * 6.28);
          c.drawImage(tenida(hx, hy, Math.round(luz * NIVELES)), -S / 2, -S / 2, S, S);
          c.restore();
        }
    c.restore();
  });
  return c.canvas;
}
