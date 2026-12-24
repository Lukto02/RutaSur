// Grafitis y pintadas: firmas, bombas, murales, pintadas de clubes y políticas a la cal, esténciles, afiches,
// pasacalles, y las manchas del piso (papeles, tierra, baldosas rotas, yuyos). Agente "conurbano"; ver README,
// "Grafitis, basura y vereda vivida".
//
// - Todo está en un solo atlas de 2048 × 2048 dibujado por código una vez. Las letras son un abecedario de trazos
//   propio (TRAZOS): finito y tembloroso es una firma; gordo, con borde y brillo, una bomba; con pincel chato, una
//   pintada a la cal.
// - Clubes, partidos y apellidos son inventados: nada de personas, partidos ni hinchadas reales.
// - `Calcos` junta los rectángulos de una celda en una sola malla. No escribe profundidad y va corrida 2 cm de la
//   pared con polygonOffset: no titila, y lo que se agrega después queda pintado encima.
import { vientoUniforms } from "../cielo/viento.js";
import * as T from "three";
import { nightUniforms } from "../cielo/daylight.js";
import { rainUniforms } from "../cielo/rain.js";

export const LADO = 2048;
// El alto: abajo de los grafitis van los dibujos de las calles vividas (calle-piezas.js), para no sumar otra malla por celda.
export const ALTO = 2560;

// ---------------------------------------------------------------- letras

const TRAZOS = {
  A: [[0, 1, 0.5, 0, 1, 1], [0.2, 0.64, 0.8, 0.64]],
  B: [[0, 0.48, 0.7, 0.45, 0.88, 0.22, 0.68, 0, 0, 0, 0, 1, 0.75, 1, 1, 0.75, 0.75, 0.48, 0.3, 0.48]],
  C: [[1, 0.16, 0.75, 0, 0.25, 0, 0, 0.25, 0, 0.75, 0.25, 1, 0.75, 1, 1, 0.84]],
  D: [[0, 0, 0.65, 0, 1, 0.3, 1, 0.7, 0.65, 1, 0, 1, 0, 0]],
  E: [[1, 0, 0, 0, 0, 1, 1, 1], [0, 0.5, 0.75, 0.5]],
  F: [[1, 0, 0, 0, 0, 1], [0, 0.5, 0.75, 0.5]],
  G: [[1, 0.16, 0.75, 0, 0.25, 0, 0, 0.25, 0, 0.75, 0.25, 1, 0.75, 1, 1, 0.8, 1, 0.55, 0.6, 0.55]],
  H: [[0, 0, 0, 1], [1, 0, 1, 1], [0, 0.5, 1, 0.5]],
  I: [[0.5, 0, 0.5, 1]],
  J: [[0.9, 0, 0.9, 0.75, 0.65, 1, 0.25, 1, 0, 0.78]],
  K: [[0, 0, 0, 1], [1, 0, 0.05, 0.55], [0.35, 0.4, 1, 1]],
  L: [[0, 0, 0, 1, 0.95, 1]],
  M: [[0, 1, 0, 0, 0.5, 0.6, 1, 0, 1, 1]],
  N: [[0, 1, 0, 0, 1, 1, 1, 0]],
  Ñ: [[0, 1, 0, 0.12, 1, 1, 1, 0.12], [0.2, -0.1, 0.4, -0.2, 0.6, -0.1, 0.8, -0.2]],
  O: [[0.3, 0, 0.7, 0, 1, 0.28, 1, 0.72, 0.7, 1, 0.3, 1, 0, 0.72, 0, 0.28, 0.3, 0]],
  P: [[0, 1, 0, 0, 0.75, 0, 1, 0.2, 1, 0.36, 0.75, 0.56, 0, 0.56]],
  Q: [[0.3, 0, 0.7, 0, 1, 0.28, 1, 0.72, 0.7, 1, 0.3, 1, 0, 0.72, 0, 0.28, 0.3, 0], [0.6, 0.7, 1.05, 1.08]],
  R: [[0, 1, 0, 0, 0.75, 0, 1, 0.2, 1, 0.34, 0.75, 0.53, 0, 0.53], [0.5, 0.53, 1, 1]],
  S: [[0.95, 0.14, 0.7, 0, 0.25, 0, 0.02, 0.2, 0.2, 0.42, 0.8, 0.56, 1, 0.78, 0.75, 1, 0.25, 1, 0, 0.85]],
  T: [[0, 0, 1, 0], [0.5, 0, 0.5, 1]],
  U: [[0, 0, 0, 0.72, 0.28, 1, 0.72, 1, 1, 0.72, 1, 0]],
  V: [[0, 0, 0.5, 1, 1, 0]],
  W: [[0, 0, 0.22, 1, 0.5, 0.35, 0.78, 1, 1, 0]],
  X: [[0, 0, 1, 1], [1, 0, 0, 1]],
  Y: [[0, 0, 0.5, 0.5, 1, 0], [0.5, 0.5, 0.5, 1]],
  Z: [[0, 0, 1, 0, 0, 1, 1, 1]],
  0: [[0.3, 0, 0.7, 0, 1, 0.28, 1, 0.72, 0.7, 1, 0.3, 1, 0, 0.72, 0, 0.28, 0.3, 0]],
  1: [[0.2, 0.25, 0.55, 0, 0.55, 1]],
  2: [[0, 0.2, 0.3, 0, 0.75, 0, 1, 0.25, 0.8, 0.55, 0, 1, 1, 1]],
  3: [[0, 0.1, 0.3, 0, 0.75, 0, 0.95, 0.22, 0.7, 0.46, 0.4, 0.48, 0.75, 0.5, 1, 0.75, 0.75, 1, 0.25, 1, 0, 0.88]],
  4: [[0.75, 1, 0.75, 0, 0, 0.68, 1, 0.68]],
  5: [[0.95, 0, 0.1, 0, 0.05, 0.45, 0.7, 0.42, 1, 0.7, 0.75, 1, 0.2, 1, 0, 0.86]],
  7: [[0, 0, 1, 0, 0.35, 1]],
  8: [[0.5, 0.47, 0.12, 0.25, 0.3, 0, 0.7, 0, 0.88, 0.25, 0.5, 0.47, 0, 0.75, 0.25, 1, 0.75, 1, 1, 0.75, 0.5, 0.47]],
  "!": [[0.5, 0, 0.5, 0.66], [0.5, 0.92, 0.5, 1]],
  ".": [[0.4, 0.95, 0.4, 1]],
  "-": [[0.15, 0.5, 0.85, 0.5]],
};
const ANCHO = { I: 0.35, "!": 0.35, 1: 0.6, ".": 0.25, " ": 0.55, M: 1.2, W: 1.25, J: 0.85, L: 0.85 };
const TILDES = { Á: "A", É: "E", Í: "I", Ó: "O", Ú: "U" };

/** Largo de un texto en altos de letra (para que entre en su lugar). */
export function largoTexto(texto, gordo = 0.72, aire = 0.26) {
  let n = -aire;
  for (const l of texto) n += (ANCHO[TILDES[l] || l] ?? 1) * gordo + aire;
  return n;
}
/** Los trazos de un texto: [[x, y, x, y, ...], ...] desde (x, y) con letras de `alto`. */
export function trazosDe(texto, x, y, alto, { gordo = 0.72, aire = 0.26, temblor = 0, baile = 0, inclina = 0, rnd = () => 0.5 } = {}) {
  const out = [];
  for (const l0 of texto) {
    const l = TILDES[l0] || l0,
      w = (ANCHO[l] ?? 1) * gordo * alto,
      dy = (rnd() - 0.5) * baile * alto,
      k = 1 + (rnd() - 0.5) * baile;
    for (const linea of TRAZOS[l] || []) {
      const p = [];
      for (let q = 0; q < linea.length; q += 2) {
        const v = linea[q + 1] * k;
        p.push(x + linea[q] * w + (1 - v) * inclina * alto + (rnd() - 0.5) * temblor * alto, y + dy + v * alto + (rnd() - 0.5) * temblor * alto);
      }
      out.push(p);
    }
    if (l !== l0) out.push([x + w * 0.45, y + dy - alto * 0.12, x + w * 0.65, y + dy - alto * 0.28]);
    x += w + aire * alto;
  }
  return out;
}
function trazar(g, lineas, curvo) {
  g.beginPath();
  for (const p of lineas) {
    g.moveTo(p[0], p[1]);
    if (!curvo || p.length < 6) for (let q = 2; q < p.length; q += 2) g.lineTo(p[q], p[q + 1]);
    else {
      for (let q = 2; q + 3 < p.length; q += 2) g.quadraticCurveTo(p[q], p[q + 1], (p[q] + p[q + 2]) / 2, (p[q + 1] + p[q + 3]) / 2);
      g.lineTo(p.at(-2), p.at(-1));
    }
  }
  g.stroke();
}

// ---------------------------------------------------------------- qué hay en el atlas

const FIRMAS = ["KERO", "NAZO", "TUKI", "REKS", "SMOG", "LEMO", "YARA", "DOKO", "MUTA", "TENO", "ROMA", "OVNI", "KBZA", "SIKO", "BRUM", "PULGA", "LOLA 7", "ZETA", "GUIDO", "NOEL", "EL TANO", "MILO", "3 AM", "FARO"];
const BOMBAS = ["KERO", "NAZO", "BOOM", "REK", "SMO", "TUK", "OLA", "DOKO", "MUT", "ROE", "ZAP", "LUZ"];
// [renglón, color, segundo color]
const POLITICAS = [
  ["TREVALDO INTENDENTE", "#1f56a8", "#c22f26", "FRENTE DEL OMBÚ"],
  ["MORELUZ CONDUCCIÓN", "#b3241d", "#1b1b1b", "LISTA CEIBO"],
  ["CON BARRAQUEL SE PUEDE", "#16713f", "#1f56a8", "ALBORADA VECINAL"],
  ["AGUA Y CLOACAS YA!", "#1b1b1b", "#b3241d", "VECINOS EN ASAMBLEA"],
  ["VOTE ZARATEGUÍN", "#1f56a8", "#d98a1c", "ACUERDO DEL CEIBO"],
  ["MÁS LUZ PARA EL BARRIO", "#b3241d", "#1b1b1b", "MESA DE VECINOS"],
];
const CLUBES = [
  ["SPORTIVO OMBÚ", "#1d7a45", "#f4f0e4"],
  ["AGUANTE CHAJÁ", "#c5281f", "#f4f0e4"],
  ["LA BANDA DEL ÑANDÚ", "#2a6fc0", "#f2c230"],
  ["JUVENTUD DEL CEIBO", "#232323", "#e9b62a"],
];
const CARTELES = [
  ["ALMACÉN", "#f3efe2", "#a32a22"],
  ["KIOSCO", "#f2c230", "#20407a"],
  ["DESPENSA", "#e9e4d6", "#1d6a3c"],
  ["VERDULERÍA", "#2f7d3c", "#f7f3e0"],
  ["PELUQUERÍA", "#efd9e4", "#7a2358"],
  ["MERENDERO", "#f6e7b0", "#b3241d"],
  ["CAPILLA", "#f7f4ea", "#2a5ea8"],
  ["COMEDOR", "#cfe6ef", "#1f4f8a"],
];

/**
 * Los lugares del atlas: por grupo, [{ x, y, w, h, m }] en píxeles; m: ancho de verdad en metros (el alto sale de
 * la proporción). Sin canvas: también lo usan las pruebas.
 */
const LETRAS = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789.-$%+";
export function plano() {
  const grupos = {};
  let y = 0;
  const fila = (nombre, cantidad, w, h, m) => {
    const lista = (grupos[nombre] ||= []);
    let x = 0;
    for (let k = 0; k < cantidad; k++) {
      if (x + w > LADO) (x = 0), (y += h);
      lista.push({ x, y, w, h, m: Array.isArray(m) ? m[lista.length % m.length] : m });
      x += w;
    }
    y += h;
  };
  fila("politica", POLITICAS.length, 1024, 138, 12);
  fila("club", CLUBES.length, 1024, 120, 9.5);
  fila("bomba", BOMBAS.length, 340, 160, [3.2, 2.6, 3, 2.4]);
  fila("firma", FIRMAS.length, 204, 96, [1.1, 0.8, 1.4, 0.95]);
  fila("mural", 4, 512, 250, 6.2);
  // Lo chico en una misma banda de 190 px.
  const y0 = y;
  let x = 0;
  const suelto = (nombre, cantidad, w, h, m) => {
    for (let k = 0; k < cantidad; k++) (grupos[nombre] ||= []).push({ x, y: y0, w, h, m }), (x += w);
  };
  suelto("afiche", 5, 134, 190, 0.74);
  suelto("tira", 2, 300, 190, 2.4);
  suelto("stencil", 4, 100, 100, 0.55);
  y += 190;
  fila("pasacalle", 4, 512, 72, 6.5);
  fila("cartel", CARTELES.length, 256, 62, 1.9);
  const y1 = y;
  x = 0;
  const piso = (nombre, cantidad, w, h, m) => {
    for (let k = 0; k < cantidad; k++) (grupos[nombre] ||= []).push({ x, y: y1, w, h, m }), (x += w);
  };
  piso("papeles", 3, 230, 200, 2.6);
  piso("rota", 3, 230, 200, 2.3);
  piso("barro", 1, 230, 200, 3);
  piso("yuyo", 2, 200, 180, 1.1);
  y += 200;
  // Calles vividas: el abecedario de los carteles (blanco, se tiñe), ropa, mercadería, plantas y lo de las obras.
  const banda = (alto, piezas) => {
    let x = 0;
    for (const [nombre, cantidad, w, h, m] of piezas) for (let k = 0; k < cantidad; k++) (grupos[nombre] ||= []).push({ x, y, w, h, m }), (x += w);
    y += alto;
  };
  banda(64, [["letra", LETRAS.length, 48, 64, 0.2]]);
  banda(128, [["ropa", 3, 384, 128, 1.9], ["perchero", 2, 256, 128, 1.5], ["fruta", 3, 120, 100, 0.5]]);
  banda(256, [["sombra", 2, 256, 256, 4], ["planta", 4, 160, 200, 0.7], ["cinta", 1, 400, 40, 1.5], ["pizarra", 3, 110, 170, 0.54]]);
  grupos.alto = y;
  return grupos;
}
export const PLANO = plano();
/** El lugar de una letra de imprenta en el atlas, o undefined. */
export const glifo = (c) => PLANO.letra[LETRAS.indexOf(c)];

// ---------------------------------------------------------------- dibujo

function dibujar() {
  const c = document.createElement("canvas");
  c.width = LADO;
  c.height = ALTO;
  // En la memoria de la CPU: los lienzos 2D en la GPU hacían perder el contexto (README, "Memoria de video").
  const g = c.getContext("2d", { willReadFrequently: true });
  let estado = 7717;
  const rnd = () => (estado = (estado * 1664525 + 1013904223) >>> 0) / 4294967296;
  const uno = (l) => l[Math.floor(rnd() * l.length)];
  g.lineJoin = g.lineCap = "round";
  // Cada dibujo, recortado a su lugar: un chorreado no pasa al de al lado.
  const en = (r, fn) => {
    g.save();
    g.beginPath();
    g.rect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    g.clip();
    g.translate(r.x, r.y);
    fn(r.w, r.h);
    g.restore();
  };
  const texto = (t, x, y, alto, ancho, color, grueso, o = {}) => {
    const h = Math.min(alto, ancho / largoTexto(t, o.gordo, o.aire));
    g.strokeStyle = color;
    g.lineWidth = grueso * h;
    const lineas = trazosDe(t, x + (ancho - h * largoTexto(t, o.gordo, o.aire)) * (o.centro ?? 0.5), y + (alto - h) / 2, h, { rnd, ...o });
    trazar(g, lineas, o.curvo);
    return { lineas, h };
  };
  // Desgaste: la pintura salta en manchitas.
  const gastar = (w, h, n, r) => {
    g.globalCompositeOperation = "destination-out";
    for (let k = 0; k < n; k++) {
      g.fillStyle = `rgba(0,0,0,${0.25 + rnd() * 0.6})`;
      g.beginPath();
      g.ellipse(rnd() * w, rnd() * h, 0.6 + rnd() * r, 0.6 + rnd() * r * 0.7, rnd() * 3, 0, 7);
      g.fill();
    }
    g.globalCompositeOperation = "source-over";
  };
  const chorros = (w, h, y0, color, n) => {
    g.strokeStyle = color;
    for (let k = 0; k < n; k++) {
      const x = w * (0.1 + rnd() * 0.8);
      g.lineWidth = 1 + rnd() * 2;
      g.beginPath();
      g.moveTo(x, y0);
      g.lineTo(x + rnd() * 2, y0 + rnd() * (h - y0));
      g.stroke();
    }
  };
  // Mano de cal: pasadas de rodillo con los bordes desparejos.
  const cal = (w, h, color) => {
    g.fillStyle = color;
    for (let k = 0; k * 26 < w - 30; k++) {
      const a = 6 + rnd() * 9,
        b = h - 6 - rnd() * 12;
      g.fillRect(8 + k * 26, a, 31, b - a);
    }
  };

  PLANO.politica.forEach((r, k) => {
    const [t, a, b, firma] = POLITICAS[k];
    en(r, (w, h) => {
      cal(w, h, ["#e9e5da", "#e4e2dc", "#ece6d2"][k % 3]);
      // Letra de pincel chato, con la sombra del segundo color corrida.
      g.lineCap = "butt";
      g.lineJoin = "miter";
      g.miterLimit = 1.6; // sin esto la N y la M salen con pinches
      const { lineas, h: H } = texto(t, 34, 20, 78, w - 68, b, 0.27, { temblor: 0.025, gordo: 0.66, aire: 0.33 });
      g.save();
      g.translate(-3.5, -3.5);
      g.strokeStyle = a;
      g.lineWidth = 0.27 * H;
      trazar(g, lineas);
      g.restore();
      g.lineCap = g.lineJoin = "round";
      g.fillStyle = b;
      g.fillRect(30, 110, w * 0.3, 7);
      g.fillRect(w * 0.7, 110, w * 0.3 - 36, 7);
      texto(firma, w * 0.32, 106, 24, w * 0.36, b, 0.2, { temblor: 0.02 });
      chorros(w, h, 96, a + "88", 9);
      gastar(w, h, 420, 3.4);
    });
  });
  PLANO.club.forEach((r, k) => {
    const [t, a, b] = CLUBES[k];
    en(r, (w, h) => {
      cal(w, h, a);
      g.fillStyle = b;
      g.fillRect(12, 16, w - 24, 9);
      g.fillRect(12, h - 27, w - 24, 9);
      // Escudo: con bastones y las iniciales.
      g.beginPath();
      g.moveTo(34, 26);
      g.lineTo(114, 26);
      g.lineTo(114, 72);
      g.quadraticCurveTo(106, 96, 74, 106);
      g.quadraticCurveTo(42, 96, 34, 72);
      g.closePath();
      g.fill();
      g.fillStyle = a;
      for (const x of [46, 68, 90]) g.fillRect(x, 32, 11, 54);
      texto(t, 136, 38, 50, w - 170, b, 0.22, { temblor: 0.02 });
      gastar(w, h, 380, 3.2);
    });
  });
  const RELLENOS = [["#b9c0c4", "#e8ecee"], ["#e2569a", "#f7a9cb"], ["#3fa9d6", "#b7e6f5"], ["#f0c22e", "#fbeaa0"], ["#6fbf4a", "#cdeeb0"], ["#e8e6df", "#ffffff"], ["#e8772c", "#ffd08a"], ["#9b6bc4", "#dcc2ef"]];
  PLANO.bomba.forEach((r, k) =>
    en(r, (w, h) => {
      const [a, claro] = RELLENOS[k % RELLENOS.length],
        o = { gordo: 0.62, aire: 0.2, baile: 0.2, curvo: true, inclina: 0.06 };
      const H = Math.min(h * 0.5, (w - 96) / largoTexto(BOMBAS[k], o.gordo, o.aire)),
        lineas = trazosDe(BOMBAS[k], (w - H * largoTexto(BOMBAS[k], o.gordo, o.aire)) / 2, h * 0.24, H, { ...o, rnd });
      for (const [color, grosor, dx, dy] of [["#141414", H * 0.62, 5, 5], ["#141414", H * 0.56, 0, 0], [a, H * 0.42, 0, 0]]) {
        g.save();
        g.translate(dx, dy);
        g.strokeStyle = color;
        g.lineWidth = grosor;
        trazar(g, lineas, true);
        g.restore();
      }
      // Líneas finitas adentro y brillos.
      g.strokeStyle = "#141414";
      g.lineWidth = 2.2;
      trazar(g, lineas, true);
      g.strokeStyle = claro;
      g.lineWidth = 4;
      for (const p of lineas) {
        g.beginPath();
        g.moveTo(p[0] - H * 0.12, p[1] - H * 0.1);
        g.lineTo(p[0] - H * 0.12 + H * 0.1, p[1] - H * 0.13);
        g.stroke();
      }
      chorros(w, h, h * 0.8, "#141414", 3);
      gastar(w, h, 40, 1.8);
    }),
  );
  const AEROSOL = ["#161616", "#161616", "#20242c", "#a5241e", "#e6e4de", "#2f5fae", "#161616", "#187048", "#7b3a94"];
  PLANO.firma.forEach((r, k) =>
    en(r, (w, h) => {
      const color = AEROSOL[k % AEROSOL.length];
      const { lineas, h: H } = texto(FIRMAS[k], 20, 22, h * 0.48, w - 46, color, 0.09, { gordo: 0.6, aire: 0.08, baile: 0.42, temblor: 0.16, curvo: k % 3 > 0, inclina: 0.3 });
      g.lineWidth = 0.08 * H;
      const fin = lineas.at(-1);
      g.beginPath();
      if (k % 4 === 0) {
        // Subrayado que vuelve.
        g.moveTo(fin.at(-2), fin.at(-1));
        g.quadraticCurveTo(w * 0.9, h * 0.92, w * 0.5, h * 0.84);
        g.lineTo(w * 0.12, h * 0.88);
      } else if (k % 4 === 1) {
        for (let q = 0; q < 3; q++) g.moveTo(w * 0.78 + q * 9, 10), g.lineTo(w * 0.76 + q * 9, 21);
      } else if (k % 4 === 2) g.ellipse(w * 0.5, h * 0.5, w * 0.46, h * 0.42, -0.05, 0.4, 6.1);
      g.stroke();
      chorros(w, h, h * 0.68, color, 2);
    }),
  );
  // Murales: cuatro escenas planas de colores, con el fondo hasta el borde.
  PLANO.mural.forEach((r, k) =>
    en(r, (w, h) => {
      const fondo = [["#3fa3b8", "#f1c65a"], ["#e58a4e", "#f6d9a0"], ["#7b5fa8", "#ef8f9c"], ["#5b9f62", "#cfe3a2"]][k],
        gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, fondo[0]);
      gr.addColorStop(1, fondo[1]);
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      const circulo = (x, y, R, color) => ((g.fillStyle = color), g.beginPath(), g.arc(x, y, R, 0, 7), g.fill());
      const flor = (x, y, R, color) => {
        g.strokeStyle = "#2f6b3a";
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + 14, (y + h) / 2, x - 6, h);
        g.stroke();
        for (let q = 0; q < 7; q++) circulo(x + Math.cos(q * 0.9) * R, y + Math.sin(q * 0.9) * R, R * 0.62, color);
        circulo(x, y, R * 0.55, "#f3d04a");
      };
      const casa = (x, W, H, color) => {
        g.fillStyle = color;
        g.fillRect(x, h - H, W, H);
        g.fillStyle = "#2b2b33";
        g.fillRect(x + W * 0.18, h - H * 0.8, W * 0.22, H * 0.24);
        g.fillRect(x + W * 0.6, h - H * 0.62, W * 0.24, H * 0.62);
      };
      if (k === 0) {
        // Sol y casitas de colores.
        circulo(w * 0.5, h * 0.52, 58, "#f6d04d");
        g.strokeStyle = "#f6d04d";
        g.lineWidth = 9;
        for (let q = 0; q < 14; q++) {
          g.beginPath();
          g.moveTo(w * 0.5 + Math.cos(q * 0.449) * 72, h * 0.52 + Math.sin(q * 0.449) * 72);
          g.lineTo(w * 0.5 + Math.cos(q * 0.449) * 104, h * 0.52 + Math.sin(q * 0.449) * 104);
          g.stroke();
        }
        ["#d6533f", "#e9e2cf", "#4b7fc0", "#eab04a", "#c96c9a", "#5fa86b", "#e9e2cf", "#d6533f"].forEach((col, q) => casa(q * 66 - 6, 68, 62 + ((q * 37) % 50), col));
      } else if (k === 1) {
        // Flores grandes.
        [[60, 80, "#c9405a"], [150, 130, "#f3efe2"], [240, 70, "#4b7fc0"], [335, 120, "#c9405a"], [425, 76, "#8d5cb0"]].forEach(([x, y, col]) => flor(x, y, 26, col));
      } else if (k === 2) {
        // Pájaros y cerros.
        g.fillStyle = "#4a3b76";
        g.beginPath();
        g.moveTo(0, h);
        g.lineTo(90, h * 0.5);
        g.lineTo(190, h * 0.85);
        g.lineTo(310, h * 0.42);
        g.lineTo(430, h * 0.8);
        g.lineTo(w, h * 0.55);
        g.lineTo(w, h);
        g.fill();
        circulo(410, 60, 34, "#fbe6b0");
        for (const [x, y, e, col] of [[120, 80, 1.3, "#f4efe0"], [250, 60, 1, "#f2c230"], [330, 130, 1.1, "#f4efe0"]]) {
          g.fillStyle = col;
          g.beginPath();
          g.moveTo(x - 50 * e, y - 26 * e);
          g.quadraticCurveTo(x - 10 * e, y - 24 * e, x, y);
          g.quadraticCurveTo(x + 12 * e, y - 30 * e, x + 52 * e, y - 30 * e);
          g.quadraticCurveTo(x + 24 * e, y + 6 * e, x, y + 16 * e);
          g.quadraticCurveTo(x - 22 * e, y + 4 * e, x - 50 * e, y - 26 * e);
          g.fill();
        }
      } else {
        // Manos de colores y la pelota.
        for (let q = 0; q < 6; q++) {
          const x = 45 + q * 84,
            y = h * (0.62 + 0.1 * (q % 2)),
            col = ["#d6533f", "#f3efe2", "#4b7fc0", "#f2c230", "#8d5cb0", "#e58a4e"][q];
          circulo(x, y, 25, col);
          g.strokeStyle = col;
          g.lineWidth = 13;
          for (let d = 0; d < 5; d++) {
            const a = -2.5 + d * 0.46;
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + Math.cos(a) * 50, y + Math.sin(a) * (d ? 54 : 40));
            g.stroke();
          }
        }
        circulo(w / 2, 50, 32, "#f6f4ec");
        circulo(w / 2, 50, 11, "#26262a");
        for (let q = 0; q < 5; q++) circulo(w / 2 + Math.cos(q * 1.257) * 26, 50 + Math.sin(q * 1.257) * 26, 6, "#26262a");
      }
      gastar(w, h, 260, 2.6);
    }),
  );
  const afiche = (x, y, w, h, k) => {
    const [papel, tinta, a, b] = [
      ["#f2d23a", "#c22a22", "BAILANTA", "SÁBADO"],
      ["#e9e6dd", "#1d1d1d", "COMPRO", "AUTOS"],
      ["#d8432f", "#f8efd8", "GRAN", "CIRCO"],
      ["#e4ecef", "#1c5aa0", "FLETES", "Y MUDANZAS"],
      ["#59b0a0", "#231f33", "CUMBIA", "EN VIVO"],
      ["#efece2", "#b1261f", "ALQUILO", "PIEZA"],
    ][k % 6];
    g.fillStyle = papel;
    g.fillRect(x, y, w, h);
    g.fillStyle = tinta + "33";
    g.fillRect(x + w * 0.1, y + h * 0.36, w * 0.8, h * 0.34);
    texto(a, x + w * 0.08, y + h * 0.08, h * 0.2, w * 0.84, tinta, 0.2);
    texto(b, x + w * 0.08, y + h * 0.78, h * 0.13, w * 0.84, tinta, 0.18);
    g.fillStyle = tinta;
    g.beginPath();
    g.arc(x + w * 0.5, y + h * 0.53, h * 0.12, 0, 7);
    g.fill();
    // Arrugas del engrudo y un pedazo arrancado.
    for (let q = 0; q < 5; q++) (g.fillStyle = q % 2 ? "#00000014" : "#ffffff22"), g.fillRect(x + rnd() * w * 0.8, y, 2 + rnd() * 5, h);
    if (rnd() < 0.65) {
      g.globalCompositeOperation = "destination-out";
      g.fillStyle = "#000";
      g.beginPath();
      const lado = rnd() < 0.5 ? x - 3 : x + w + 3,
        s = lado < x ? 1 : -1,
        y0 = y + h * rnd() * 0.5;
      g.moveTo(lado, y0);
      for (let q = 1; q < 6; q++) g.lineTo(lado + s * w * (0.12 + rnd() * 0.36), y0 + (h * 0.5 * q) / 6);
      g.lineTo(lado, y0 + h * 0.5);
      g.fill();
      g.globalCompositeOperation = "source-over";
    }
  };
  PLANO.afiche.forEach((r, k) => en(r, (w, h) => afiche(8, 8, w - 16, h - 16, k)));
  PLANO.tira.forEach((r, k) => en(r, (w, h) => [0, 1, 2].forEach((q) => afiche(6 + q * (w / 3 - 3), 10 + rnd() * 8, w / 3 - 8, h - 26, k ? 1 + q : 4))));
  PLANO.stencil.forEach((r, k) =>
    en(r, () => {
      g.fillStyle = g.strokeStyle = ["#1a1a1a", "#a5241e", "#1a1a1a", "#1f5a96"][k];
      g.lineWidth = 7;
      g.beginPath();
      if (k === 0) {
        // Bicicleta.
        g.arc(28, 62, 17, 0, 7);
        g.moveTo(89, 62);
        g.arc(72, 62, 17, 0, 7);
        g.moveTo(28, 62);
        g.lineTo(44, 36);
        g.lineTo(66, 36);
        g.lineTo(72, 62);
        g.moveTo(44, 36);
        g.lineTo(52, 62);
        g.lineTo(66, 36);
        g.lineWidth = 4;
        g.stroke();
      } else if (k === 1) {
        // Corazón.
        g.moveTo(50, 84);
        g.bezierCurveTo(-8, 44, 24, 6, 50, 32);
        g.bezierCurveTo(76, 6, 108, 44, 50, 84);
        g.fill();
      } else if (k === 2) {
        // Mate con la bombilla.
        g.ellipse(48, 62, 25, 26, 0, 0, 7);
        g.fill();
        g.beginPath();
        g.moveTo(52, 44);
        g.lineTo(76, 12);
        g.lineTo(86, 16);
        g.stroke();
      } else {
        // Paraguas.
        g.arc(50, 50, 34, Math.PI, 0);
        g.fill();
        g.beginPath();
        g.moveTo(50, 50);
        g.lineTo(50, 84);
        g.quadraticCurveTo(62, 94, 64, 80);
        g.stroke();
      }
      gastar(100, 100, 30, 1.6);
    }),
  );
  const PASACALLES = [["FELIZ CUMPLE MILI", "#c43a7a"], ["BIENVENIDOS AL BARRIO", "#1f56a8"], ["TE AMO GUADA", "#b3241d"], ["PEÑA EN SPORTIVO OMBÚ", "#1d6a3c"]];
  PLANO.pasacalle.forEach((r, k) =>
    en(r, (w, h) => {
      g.fillStyle = "#f0ede4";
      g.fillRect(4, 6, w - 8, h - 12);
      texto(PASACALLES[k][0], 26, 20, h - 40, w - 52, PASACALLES[k][1], 0.2, { temblor: 0.02 });
      for (let q = 0; q < 8; q++) (g.fillStyle = "#00000012"), g.fillRect(rnd() * w, 6, 3 + rnd() * 9, h - 12);
    }),
  );
  PLANO.cartel.forEach((r, k) =>
    en(r, (w, h) => {
      g.fillStyle = CARTELES[k][1];
      g.fillRect(4, 4, w - 8, h - 8);
      g.strokeStyle = CARTELES[k][2];
      g.lineWidth = 3;
      g.strokeRect(9, 9, w - 18, h - 18);
      texto(CARTELES[k][0], 20, 19, h - 38, w - 40, CARTELES[k][2], 0.21);
      gastar(w, h, 40, 1.4);
    }),
  );
  // Papeles, bolsitas, botellas y tapitas sueltas, vistas de arriba.
  PLANO.papeles.forEach((r) =>
    en(r, (w, h) => {
      for (let k = 0; k < 40; k++) {
        const a = rnd() * 7,
          d = Math.sqrt(rnd()) * 0.46;
        g.save();
        g.translate(w * (0.5 + Math.cos(a) * d), h * (0.5 + Math.sin(a) * d));
        g.rotate(rnd() * 7);
        g.fillStyle = uno(["#e6e2d6", "#d5d0c2", "#c9c1ae", "#e9e9e6", "#a98f6a", "#5a86a8", "#b5473a", "#6f8f5c", "#2b2b2b"]);
        const s = 2 + rnd() * rnd() * 7; // 2 a 18 cm: más grandes parecían diarios abiertos
        g.beginPath();
        g.moveTo(-s, -s * 0.5);
        g.lineTo(s * (0.4 + rnd() * 0.6), -s * 0.7);
        g.lineTo(s, s * 0.4);
        g.lineTo(-s * 0.5, s * (0.4 + rnd() * 0.4));
        g.fill();
        g.fillStyle = "#00000028";
        g.fillRect(-s * 0.4, 0, s, 1.4);
        g.restore();
      }
    }),
  );
  // Vereda rota: baldosas que faltan con la tierra a la vista y grietas.
  const manchon = (w, h, color, n, r) => {
    for (let k = 0; k < n; k++) {
      const a = rnd() * 7,
        d = rnd() * 0.3,
        R = r * (0.6 + rnd() * 0.8),
        x = w * (0.5 + Math.cos(a) * d),
        y = h * (0.5 + Math.sin(a) * d),
        gr = g.createRadialGradient(x, y, R * 0.3, x, y, R);
      gr.addColorStop(0, color + "e0");
      gr.addColorStop(1, color + "00");
      g.fillStyle = gr;
      g.fillRect(x - R, y - R, R * 2, R * 2);
    }
  };
  PLANO.rota.forEach((r) =>
    en(r, (w, h) => {
      for (let k = 0; k < 26; k++) {
        const x = 5 + Math.floor((0.15 + rnd() * 0.7) * 11),
          y = Math.floor((0.12 + rnd() * 0.72) * 9);
        const lejos = Math.hypot(x / 11 - 0.95, y / 9 - 0.45);
        if (lejos > 0.62) continue;
        g.fillStyle = uno(["#7b6a53", "#6d5e4a", "#857660", "#8f887b"]);
        g.fillRect((x - 5) * 20 + 6, y * 20 + 8, 19, 19);
        g.fillStyle = "#00000030";
        g.fillRect((x - 5) * 20 + 6, y * 20 + 8, 19, 2.5);
      }
      g.strokeStyle = "#4a443a";
      for (let k = 0; k < 7; k++) {
        g.lineWidth = 1 + rnd() * 1.6;
        let x = w * (0.3 + rnd() * 0.4),
          y = h * (0.3 + rnd() * 0.4),
          a = rnd() * 7;
        g.beginPath();
        g.moveTo(x, y);
        for (let q = 0; q < 6; q++) (a += (rnd() - 0.5) * 1.3), g.lineTo((x += Math.cos(a) * 14), (y += Math.sin(a) * 14));
        g.stroke();
      }
    }),
  );
  PLANO.barro.forEach((r) => en(r, (w, h) => manchon(w, h, "#6a5842", 16, 60)));
  PLANO.yuyo.forEach((r) =>
    en(r, (w, h) => {
      for (let k = 0; k < 110; k++) {
        const x = w * (0.5 + (rnd() - 0.5) * 0.8),
          top = h * (0.06 + rnd() * 0.72) + Math.abs(x - w / 2) * 0.5;
        g.strokeStyle = rnd() < 0.25 ? `hsl(${42 + rnd() * 12},34%,${48 + rnd() * 14}%)` : `hsl(${78 + rnd() * 26},${26 + rnd() * 16}%,${26 + rnd() * 18}%)`;
        g.lineWidth = 1.6 + rnd() * 2;
        g.beginPath();
        g.moveTo(x, h);
        g.quadraticCurveTo(x, (h + top) / 2, x + (rnd() - 0.5) * 34, Math.min(h - 8, top));
        g.stroke();
      }
    }),
  );
  calleViva({ g, en, rnd, uno });
  return c;
}
/** Lo de las calles vividas (calle-piezas.js). */
function calleViva({ g, en, rnd, uno }) {
  PLANO.letra.forEach((r, k) =>
    en(r, () => {
      g.fillStyle = "#fff";
      g.font = "700 60px 'Arial Narrow', Arial, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      const w = g.measureText(LETRAS[k]).width;
      g.translate(24, 54);
      g.scale(Math.min(1.25, 42 / w), LETRAS[k] === "Ñ" ? 0.92 : 1.12);
      g.fillText(LETRAS[k], 0, 0);
    }),
  );
  const COLORES = ["#e8e6df", "#d9dce0", "#3f6d9e", "#27384f", "#b8433a", "#d9a441", "#5d8a62", "#7f5a8c", "#2b2c2e", "#cf8d9d", "#8fb4cc"];
  // Una prenda colgada en (x, y): remera, pantalón, toalla, media o vestido.
  const prenda = (x, y, w, h, tipo) => {
    g.fillStyle = uno(COLORES);
    g.beginPath();
    if (tipo === 0) {
      // Remera, de las mangas.
      g.moveTo(x + w * 0.2, y), g.lineTo(x + w * 0.8, y), g.lineTo(x + w, y + h * 0.3), g.lineTo(x + w * 0.82, y + h * 0.36), g.lineTo(x + w * 0.8, y + h * 0.86), g.lineTo(x + w * 0.2, y + h * 0.86), g.lineTo(x + w * 0.18, y + h * 0.36), g.lineTo(x, y + h * 0.3);
    } else if (tipo === 1) {
      g.moveTo(x + w * 0.16, y), g.lineTo(x + w * 0.84, y), g.lineTo(x + w * 0.86, y + h), g.lineTo(x + w * 0.56, y + h), g.lineTo(x + w * 0.5, y + h * 0.36), g.lineTo(x + w * 0.44, y + h), g.lineTo(x + w * 0.14, y + h);
    } else if (tipo === 2) g.rect(x + 2, y, w - 4, h * (0.6 + rnd() * 0.35));
    else {
      g.moveTo(x + w * 0.3, y), g.lineTo(x + w * 0.7, y), g.lineTo(x + w * 0.66, y + h * 0.35), g.lineTo(x + w * 0.94, y + h), g.lineTo(x + w * 0.06, y + h), g.lineTo(x + w * 0.34, y + h * 0.35);
    }
    g.fill();
    g.save();
    g.clip();
    // Pliegues, y a veces rayas.
    if (rnd() < 0.3) for (let q = 0; q < 6; q++) (g.fillStyle = "#ffffff60"), g.fillRect(x, y + (q * h) / 6, w, h / 14);
    for (let q = 0; q < 5; q++) (g.fillStyle = q % 2 ? "#00000020" : "#ffffff1c"), g.fillRect(x + rnd() * w, y, 2 + rnd() * 5, h);
    g.restore();
  };
  PLANO.ropa.forEach((r) =>
    en(r, (w, h) => {
      g.fillStyle = "#c9c6bb";
      g.fillRect(0, 3, w, 2);
      let x = 6;
      while (x < w - 40) {
        const a = 38 + rnd() * 34;
        if (x + a > w - 4) break;
        prenda(x, 5, a, h * (0.6 + rnd() * 0.34), Math.floor(rnd() * 4));
        g.fillStyle = "#c9a04a";
        for (const q of [0.25, 0.75]) g.fillRect(x + a * q, 1, 3, 9);
        x += a + 3 + rnd() * rnd() * 50;
      }
    }),
  );
  PLANO.perchero.forEach((r) => en(r, (w, h) => { for (let x = 4; x < w - 26; x += 11 + rnd() * 5) prenda(x, 6, 26 + rnd() * 10, h * (0.62 + rnd() * 0.32), rnd() < 0.7 ? 0 : 3); }));
  [["#c2321f", "#d9472c"], ["#e08a1e", "#eda23a"], ["#4e8b34", "#79a848"]].forEach((c, k) =>
    en(PLANO.fruta[k], (w, h) => {
      g.fillStyle = "#3a2a1a";
      g.fillRect(0, 0, w, h);
      const R = [11, 12, 15][k];
      for (let y = 4; y < h + R; y += R * 1.5)
        for (let x = (Math.round(y / R) % 2) * R; x < w + R; x += R * 1.9) {
          const p = g.createRadialGradient(x - R * 0.3, y - R * 0.35, 1, x, y, R);
          p.addColorStop(0, c[1]), p.addColorStop(0.7, c[0]), p.addColorStop(1, "#2a1a10");
          g.fillStyle = p;
          g.beginPath(), g.ellipse(x, y, R, k === 2 ? R * 0.75 : R, rnd(), 0, 7), g.fill();
        }
    }),
  );
  // Media sombra: la trama deja ver el andamio; más oscura en los pliegues.
  PLANO.sombra.forEach((r, k) =>
    en(r, (w, h) => {
      g.fillStyle = ["rgba(38,74,52,.8)", "rgba(44,48,52,.76)"][k];
      g.fillRect(0, 0, w, h);
      for (let q = 0; q < 22; q++) {
        const x = rnd() * w,
          b = 5 + rnd() * 22,
          p = g.createLinearGradient(x, 0, x + b, 0);
        p.addColorStop(0, "#00000000"), p.addColorStop(0.5, rnd() < 0.5 ? "#00000048" : "#ffffff20"), p.addColorStop(1, "#00000000");
        g.fillStyle = p;
        g.fillRect(x, 0, b, h);
      }
      g.globalCompositeOperation = "destination-out";
      for (let y = 0; y < h; y += 4) (g.fillStyle = "#00000038"), g.fillRect(0, y, w, 1.4);
      g.globalCompositeOperation = "source-over";
    }),
  );
  PLANO.planta.forEach((r, k) =>
    en(r, (w, h) => {
      const verdes = [["#33502a", "#4c7038", "#6a8c48"], ["#2f4a30", "#416642", "#5b8052"], ["#4b6a2e", "#6d8c3e", "#8fa956"], ["#2c4426", "#3f5f33", "#587a42"]][k];
      for (let q = 0; q < 150; q++) {
        const a = -Math.PI * rnd(),
          d = Math.sqrt(rnd()) * w * 0.44,
          x = w / 2 + Math.cos(a) * d,
          y = h * 0.52 + Math.sin(a) * d * 0.95 + (k === 1 ? rnd() * 70 : 0);
        g.strokeStyle = "#3b3a24", (g.lineWidth = 1);
        if (q % 9 === 0) g.beginPath(), g.moveTo(w / 2, h), g.quadraticCurveTo(w / 2, y, x, y), g.stroke();
        g.fillStyle = uno(verdes);
        g.beginPath(), g.ellipse(x, y, k === 2 ? 4 : 9, k === 2 ? 20 : 6, a + 1.57 + rnd() - 0.5, 0, 7), g.fill();
      }
      // Malvones.
      if (k === 0 || k === 3) for (let q = 0; q < 16; q++) (g.fillStyle = k ? "#d9a0b4" : "#c93a2c"), g.beginPath(), g.arc(w / 2 + (rnd() - 0.5) * w * 0.7, h * (0.12 + rnd() * 0.42), 5, 0, 7), g.fill();
      g.fillStyle = verdes[0], g.fillRect(w / 2 - 5, h * 0.55, 10, h * 0.45);
    }),
  );
  en(PLANO.cinta[0], (w, h) => {
    g.fillStyle = "#e9e7df", g.fillRect(0, 0, w, h);
    g.fillStyle = "#c8321f";
    for (let x = -h; x < w; x += 50) g.beginPath(), g.moveTo(x, h), g.lineTo(x + h, 0), g.lineTo(x + h + 25, 0), g.lineTo(x + 25, h), g.fill();
  });
  [["MENÚ", "DEL DÍA", "MILANESA", "C/FRITAS"], ["OFERTA", "HOY", "2 X 1", "EFECTIVO"], ["HAY", "PAN", "CALIENTE", "FACTURAS"]].forEach((t, k) =>
    en(PLANO.pizarra[k], (w, h) => {
      g.fillStyle = "#20262a", g.fillRect(0, 0, w, h);
      g.strokeStyle = "#6b4a2c", (g.lineWidth = 9), g.strokeRect(2, 2, w - 4, h - 4);
      g.textAlign = "center", (g.textBaseline = "middle");
      t.forEach((s, q) => { g.fillStyle = q === 2 ? "#f0cf5a" : "#ece9df"; g.font = `${q < 2 ? 26 : 20}px 'Comic Sans MS', cursive`; g.fillText(s, w / 2, 32 + q * 34, w - 22); });
    }),
  );
}

let material = null;
/** El material de todas las calcomanías (uno para el país). */
export function materialCalcos() {
  if (material) return material;
  let map = null;
  if (typeof document !== "undefined") {
    map = new T.CanvasTexture(dibujar());
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
  }
  material = new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide, transparent: true, depthWrite: false, alphaTest: 0.04, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  // Como las paredes (walls.js): el rebote del suelo en la cara a la sombra y el mojado. Sin esto la pintada a la
  // sombra salía más oscura que la pared.
  material.onBeforeCompile = (shader) => {
    shader.uniforms.night = nightUniforms.night;
    shader.uniforms.wet = rainUniforms.wet;
    // La ropa tendida se hamaca de la soga con el viento de viento.js: se la reconoce por su lugar en el atlas, así no hace falta otro atributo.
    const R = PLANO.ropa,
      x0 = Math.min(...R.map((r) => r.x)) / LADO,
      x1 = Math.max(...R.map((r) => r.x + r.w)) / LADO,
      y1 = 1 - R[0].y / ALTO,
      y0 = 1 - (R[0].y + R[0].h) / ALTO;
    shader.uniforms.aire = vientoUniforms.aire;
    shader.vertexShader =
      "uniform vec2 aire;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 if(uv.x>${x0.toFixed(5)}&&uv.x<${x1.toFixed(5)}&&uv.y>${y0.toFixed(5)}&&uv.y<${y1.toFixed(5)}){
  float rp=clamp((${y1.toFixed(5)}-uv.y)/${(y1 - y0).toFixed(5)},0.,1.), rs=dot(position.xz,vec2(1.3,1.1)), rk=.03+.045*min(aire.y,3.);
  float ra=rk*rp*(.8+sin(rs*2.1-aire.x*3.2)+.7*sin(rs*.6-aire.x*1.25)); transformed+=normal*ra; transformed.y+=1.1*ra*ra;
 }`,
      );
    shader.fragmentShader =
      "uniform float night; uniform float wet;\n" +
      shader.fragmentShader
        .replace("#include <color_fragment>", "#include <color_fragment>\n float claro=max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b);\n diffuseColor.rgb*=min(1.,.58/max(claro,.001))*(1.-.2*wet);")
        .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.2,.19,.17) * (1.-.97*night);");
  };
  material.customProgramCacheKey = () => "calcos";
  return material;
}

// ---------------------------------------------------------------- malla

const tintes = new Map();
const tinte = (hex) => {
  if (!tintes.has(hex)) tintes.set(hex, new T.Color(hex).toArray());
  return tintes.get(hex);
};
/** Las calcomanías de una celda: una sola malla. */
export class Calcos {
  xyz = [];
  nor = [];
  uv = [];
  rgb = [];
  idx = [];
  get cantidad() {
    return this.idx.length / 6;
  }
  /** Las cuatro puntas (abajo izquierda, abajo derecha, arriba derecha, arriba izquierda) con el dibujo r. luz: tinte. */
  /** columnas: en cuántas tiras se parte a lo ancho (la ropa tendida, para que la onda corra por la soga). */
  cuad(a, b, c, d, r, n, luz = 1, columnas = 1) {
    const k = this.xyz.length / 3,
      e = 2.5;
    const u0 = (r.x + e) / LADO,
      u1 = (r.x + r.w - e) / LADO,
      v0 = 1 - (r.y + r.h - e) / ALTO,
      v1 = 1 - (r.y + e) / ALTO;
    // Más de 1 es un color (0xrrggbb): las letras de los carteles.
    const t = luz > 1 ? tinte(luz) : [luz, luz, luz];
    if (columnas > 1) {
      for (let q = 0; q <= columnas; q++) {
        const s = q / columnas,
          p = (o, z) => o.map((v, i) => v + (z[i] - v) * s);
        this.xyz.push(...p(a, b), ...p(d, c));
        this.uv.push(u0 + (u1 - u0) * s, v0, u0 + (u1 - u0) * s, v1);
        this.nor.push(...n, ...n);
        this.rgb.push(...t, ...t);
        if (q) this.idx.push(k + 2 * q - 2, k + 2 * q, k + 2 * q + 1, k + 2 * q - 2, k + 2 * q + 1, k + 2 * q - 1);
      }
      return;
    }
    this.xyz.push(...a, ...b, ...c, ...d);
    this.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    for (let q = 0; q < 4; q++) this.nor.push(...n), this.rgb.push(...t);
    this.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /**
   * En una pared: p (x, z) es la punta izquierda mirando de afuera, (ux, uz) para la derecha, n = (uz, -ux) para
   * afuera. t: desde dónde; y: base; w × h en metros.
   */
  pared(p, u, t, y, w, h, r, luz = 1, afuera = 0.022) {
    const nx = -u[1],
      nz = u[0],
      P = (s, yy) => [p[0] + u[0] * s + nx * afuera, yy, p[1] + u[1] * s + nz * afuera];
    this.cuad(P(t, y), P(t + w, y), P(t + w, y + h), P(t, y + h), r, [nx, 0, nz], luz);
  }
  /** En el piso, centrada en (x, z) y girada `ang`; alto(x, z) da la altura en cada punta. */
  piso(x, z, w, h, ang, alto, r, sube = 0.03) {
    const c = Math.cos(ang),
      s = Math.sin(ang),
      P = (a, b) => {
        const X = x + a * c - b * s,
          Z = z + a * s + b * c;
        return [X, alto(X, Z) + sube, Z];
      };
    this.cuad(P(-w / 2, h / 2), P(w / 2, h / 2), P(w / 2, -h / 2), P(-w / 2, -h / 2), r, [0, 1, 0]);
  }
  /** Mata de yuyos: dos planos cruzados. */
  yuyo(x, y, z, w, h, ang, r) {
    for (const a of [ang, ang + 1.6]) {
      const c = (Math.cos(a) * w) / 2,
        s = (Math.sin(a) * w) / 2;
      this.cuad([x - c, y - 0.04, z - s], [x + c, y - 0.04, z + s], [x + c, y + h, z + s], [x - c, y + h, z - s], r, [-Math.sin(a), 0, Math.cos(a)]);
    }
  }
  mesh() {
    if (!this.idx.length) return null;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new T.Float32BufferAttribute(this.rgb, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    const m = new T.Mesh(g, materialCalcos());
    m.name = "calcos";
    m.receiveShadow = true;
    m.renderOrder = 4;
    return m;
  }
}

// ---------------------------------------------------------------- qué va en cada pared

// Para el lado derecho mirando de afuera: con la normal de afuera (nx, nz), la derecha es (nz, -nx).
export const derecha = (nx, nz) => [nz, -nx];
const altoDe = (r, w) => (w * r.h) / r.w;

/**
 * Pinta un paño de pared libre de `largo` × `alto` m. p: punta izquierda (x, z); u: hacia la derecha; y: el piso;
 * rnd: azar de esa pared; z: { firmas, politica, club, mural, afiches } de 0 a 1 (conurbano.js `nivelDe`).
 * Devuelve qué puso ("politica", "club", "mural", "bomba", "firma", "afiche" o null).
 */
export function pintarPared(calcos, { p, u, y, largo, alto, rnd, z, base = 0.12 }) {
  const P = PLANO,
    uno = (l) => l[Math.floor(rnd() * l.length)];
  let puso = null;
  const grande = (grupo, tipo, minimo, maximo) => {
    const r = uno(grupo),
      w = Math.min(largo - 0.3, r.m, ((alto - base - 0.1) * r.w) / r.h);
    if (w < minimo) return false;
    // Tapando casi toda la pared larga, o a un costado.
    const veces = Math.max(1, Math.min(maximo, Math.floor(largo / (w + 0.6))));
    const t0 = (largo - veces * w - (veces - 1) * 0.5) * rnd();
    for (let k = 0; k < veces; k++) calcos.pared(p, u, t0 + k * (w + 0.5), y + base + Math.max(0, Math.min(0.5, alto - base - altoDe(r, w) - 0.1)) * rnd(), w, altoDe(r, w), k ? uno(grupo) : r, 0.86 + rnd() * 0.14);
    puso = tipo;
    return true;
  };
  const s = rnd();
  if (largo > 5 && alto > 1.5) {
    if (s < z.politica) grande(P.politica, "politica", 5, 3);
    else if (s < z.politica + z.club) grande(P.club, "club", 5, 1);
    else if (s < z.politica + z.club + z.mural) grande(P.mural, "mural", 3.6, 2);
  }
  if (!puso && largo > 2.4 && alto > 1.3 && rnd() < z.firmas * 0.75) grande(P.bomba, "bomba", 1.8, 1 + Math.floor(rnd() * 3 * z.firmas));
  if (!puso && largo > 1 && alto > 1.6 && rnd() < z.afiches) {
    const r = largo > 2.6 && rnd() < 0.6 ? uno(P.tira) : uno(P.afiche),
      n = largo > 2.6 ? 1 + Math.floor(rnd() * 3) : 1;
    const t0 = rnd() * Math.max(0, largo - n * r.m),
      abajo = Math.max(0.12, Math.min(0.75, alto - altoDe(r, r.m) - 0.1));
    for (let k = 0; k < n && t0 + (k + 1) * r.m <= largo; k++) calcos.pared(p, u, t0 + k * r.m, y + abajo, r.m, altoDe(r, r.m), r, 0.9);
    puso = "afiche";
  }
  // Firmas, a la altura del brazo (de 0,6 a 1,9 m), sueltas o de a varias.
  const cuantas = rnd() < z.firmas ? 1 + Math.floor(rnd() * Math.min(5, largo * 0.8) * (0.4 + z.firmas)) : 0;
  for (let k = 0; k < cuantas; k++) {
    const r = rnd() < 0.12 ? uno(P.stencil) : uno(P.firma),
      w = Math.min(largo * 0.96, r.m * (0.8 + rnd() * 0.5)),
      h = altoDe(r, w),
      hasta = Math.min(alto - 0.1, 2.15) - h;
    if (w < 0.32 || hasta < 0.35) continue;
    calcos.pared(p, u, rnd() * (largo - w), y + 0.35 + rnd() * (hasta - 0.35), w, h, r, 0.9 + rnd() * 0.1);
    puso ||= "firma";
  }
  return puso;
}

/** Un cartel de comercio o institución (0 almacén … 5 merendero, 6 capilla, 7 comedor). */
export const cartelDe = (k) => PLANO.cartel[((k % PLANO.cartel.length) + PLANO.cartel.length) % PLANO.cartel.length];
