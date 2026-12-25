// La lámina de lo que va impreso adentro del auto propio: relojes con sus números, radio, aire, teclas, la perilla de cambios y las etiquetas. Una por
// modelo, dibujada en un lienzo la primera vez que hace falta (tableros.js dice qué lleva cada uno). Sin marcas.
import * as T from "three";

export const LADO = 1024;
const R = (x, y, w, h) => [x / LADO, 1 - (y + h) / LADO, (x + w) / LADO, 1 - y / LADO];
/** Dónde está cada cosa. Los relojes ocupan el ancho entero y el alto que pida su proporción (hasta 400). */
export const LUGAR = {
  relojes: (w, h) => R(0, 0, LADO, Math.min(400, (LADO * h) / w)),
  radio: R(4, 408, 504, 176),
  clima: R(4, 592, 504, 144),
  hora: R(516, 408, 176, 176),
  perilla: R(700, 408, 120, 120),
  digitos: R(0, 744, 704, 64),
  rejilla: R(828, 408, 188, 188),
  etiqueta: R(516, 600, 300, 128),
  oblea: R(828, 604, 124, 124),
};
/** Las teclas: ICONOS[nombre] es su lugar en la fila. */
const NOMBRES = ["baliza", "luneta", "niebla", "aire", "candado", "ventana", "bocina", "mas", "menos", "encendedor", "luces", "pista", "fono", "recircula", "airbag", "usb"];
export const ICONOS = Object.fromEntries(NOMBRES.map((n, i) => [n, R(i * 64 + 2, 818, 60, 60)]));

const arco = (g, x, y, r, a0, a1, w, c) => {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.beginPath();
  // Los ángulos, como en matemática (para arriba y contra las agujas); el lienzo va al revés.
  g.arc(x, y, r, -a0, -a1, false);
  g.stroke();
};
const texto = (g, t, x, y, px, c, { peso = "bold", al = "center", fuente = "Arial, Helvetica, sans-serif" } = {}) => {
  g.fillStyle = c;
  g.font = `${peso} ${px}px ${fuente}`;
  g.textAlign = al;
  g.textBaseline = "middle";
  g.fillText(t, x, y);
};
/** El ángulo de la aguja de un reloj para una parte `k` (0 a 1) de su escala. */
export const angulo = (q, k) => q.a0 + (q.a1 - q.a0) * Math.min(1, Math.max(0, k));

function reloj(g, q, X, Y, K, S) {
  const r = q.r * K, claro = S.numeros || "#e9ecee", a = (k) => angulo(q, k);
  g.save();
  if (q.fondo) { g.fillStyle = q.fondo; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); }
  if (q.aro) arco(g, X, Y, r * 0.985, 0, -6.29, r * 0.03, q.aro);
  const marcas = (n, l, w, c, desde = 0, r1 = 0.94) => {
    for (let i = desde; i <= n; i++) {
      const t = a(i / n);
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(X + r * r1 * Math.cos(t), Y - r * r1 * Math.sin(t));
      g.lineTo(X + r * (r1 - l) * Math.cos(t), Y - r * (r1 - l) * Math.sin(t));
      g.stroke();
    }
  };
  if (q.q === "v" || q.q === "r") {
    const n = q.max / q.paso;
    if (q.rojo) arco(g, X, Y, r * 0.9, a(q.rojo / q.max), a(1), r * 0.075, "#c4281e");
    if (q.linea) arco(g, X, Y, r * 0.94, a(0), a(1), r * 0.012, claro);
    marcas(n * (q.fino || 5), 0.05, Math.max(1, r * 0.011), claro);
    marcas(n * 2, 0.085, Math.max(1.4, r * 0.016), claro);
    marcas(n, 0.13, Math.max(2, r * 0.028), claro);
    for (let i = 0; i <= n; i++) {
      const t = a(i / n), v = (i * q.paso) / (q.divide || 1);
      if (q.saltea && i % q.saltea) continue;
      texto(g, String(v), X + r * 0.66 * Math.cos(t), Y - r * 0.66 * Math.sin(t), r * (q.letra || 0.17), q.rojo && i * q.paso >= q.rojo ? "#e2483a" : claro, { fuente: S.fuente });
    }
    texto(g, q.uni, X, Y + r * (q.uniY ?? -0.36), r * 0.1, claro, { peso: "normal" });
    if (q.cuenta) {
      // El cuentakilómetros: tambores blancos sobre negro, con el último al revés, o una ventanita digital.
      const w = r * 0.62, h = r * 0.15, y = Y + r * (q.cuenta === 2 ? 0.52 : 0.4);
      g.fillStyle = q.cuenta === 2 ? S.pantalla || "#3b2408" : "#08090a";
      g.fillRect(X - w / 2, y - h / 2, w, h);
      if (q.cuenta === 2) texto(g, S.km || "128540", X, y, h * 0.85, S.digital || "#ff9a2c", { fuente: "Consolas, monospace" });
      else for (const [i, d] of [..."084317"].entries()) {
        const x = X - w / 2 + ((i + 0.5) * w) / 6;
        if (i === 5) (g.fillStyle = "#dfe2e4"), g.fillRect(x - w / 12, y - h / 2, w / 6, h);
        texto(g, d, x, y + h * 0.04, h * 0.86, i === 5 ? "#101113" : "#e9ecee");
        g.fillStyle = "#33363a";
        g.fillRect(x + w / 12 - 1, y - h / 2, 2, h);
      }
    }
  } else if (q.q === "p") {
    // Un manómetro, de 0 a 2.
    marcas(8, 0.12, Math.max(1.2, r * 0.03), claro);
    for (const v of [0, 1, 2]) texto(g, String(v), X + r * 0.6 * Math.cos(a(v / 2)), Y - r * 0.6 * Math.sin(a(v / 2)), r * 0.27, claro, { fuente: S.fuente });
    texto(g, q.dice, X, Y + r * 0.42, r * 0.19, claro, { peso: "normal" });
    texto(g, q.uni, X, Y + r * 0.68, r * 0.17, claro, { peso: "normal" });
  } else if (q.q === "t" || q.q === "n") {
    if (q.rojo !== 0) arco(g, X, Y, r * 0.86, q.q === "t" ? a(0.86) : a(0), q.q === "t" ? a(1) : a(0.12), r * 0.1, "#c4281e");
    marcas(4, 0.24, Math.max(1.6, r * 0.045), claro);
    marcas(8, 0.13, Math.max(1.1, r * 0.03), claro);
    const [b, c] = q.q === "t" ? ["C", "H"] : ["E", "F"];
    for (const [l, k] of [[b, 0], [c, 1]]) texto(g, l, X + r * 0.55 * Math.cos(a(k)), Y - r * 0.55 * Math.sin(a(k)), r * 0.26, claro);
    // El termómetro o el surtidor.
    icono(g, q.q === "t" ? "termo" : "nafta", X, Y - r * (q.icono ?? -0.45), r * 0.36, claro);
  } else if (q.q === "luces") {
    // Testigos grandes de color en gajos, como los de los setenta y ochenta.
    for (const [i, [c, ic]] of q.luces.entries()) {
      const n = q.luces.length, t0 = 2.35 - (i * 2 * Math.PI) / n, t1 = t0 - (2 * Math.PI) / n + 0.16;
      g.fillStyle = c;
      g.beginPath();
      g.arc(X, Y, r * 0.93, -t0, -t1, false);
      g.arc(X, Y, r * 0.52, -t1, -t0, true);
      g.fill();
      const m = (t0 + t1) / 2;
      icono(g, ic, X + r * 0.72 * Math.cos(m), Y - r * 0.72 * Math.sin(m), r * 0.3, "#120c08");
    }
  } else if (q.q === "hora") {
    marcas(12, 0.14, Math.max(1.5, r * 0.04), claro);
    marcas(60, 0.05, Math.max(1, r * 0.014), claro);
    g.strokeStyle = claro;
    g.lineCap = "round";
    for (const [t, l, w] of [[1.0, 0.5, 0.075], [-0.62, 0.76, 0.05]]) { g.lineWidth = r * w; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + r * l * Math.cos(t), Y - r * l * Math.sin(t)); g.stroke(); }
  }
  g.restore();
}
/** Los dibujitos, en un cuadrado de lado `s` con centro en (x, y). */
export function icono(g, n, x, y, s, c) {
  const k = s / 2;
  g.save();
  g.translate(x, y);
  g.strokeStyle = g.fillStyle = c;
  g.lineWidth = Math.max(1.2, s * 0.075);
  g.lineCap = g.lineJoin = "round";
  const linea = (...P) => { g.beginPath(); P.forEach(([a, b], i) => (i ? g.lineTo(a * k, b * k) : g.moveTo(a * k, b * k))); g.stroke(); },
    circ = (a, b, r, lleno) => { g.beginPath(); g.arc(a * k, b * k, r * k, 0, 7); lleno ? g.fill() : g.stroke(); };
  if (n === "baliza") linea([0, -0.75], [0.85, 0.65], [-0.85, 0.65], [0, -0.75]), linea([0, -0.25], [0.4, 0.4], [-0.4, 0.4], [0, -0.25]);
  else if (n === "luneta") { g.strokeRect(-0.8 * k, -0.55 * k, 1.6 * k, 1.1 * k); for (const a of [-0.4, 0, 0.4]) linea([a - 0.08, 0.3], [a + 0.1, 0.1], [a - 0.1, -0.08], [a + 0.08, -0.3]); }
  else if (n === "niebla") { g.beginPath(); g.arc(-0.05 * k, 0, 0.6 * k, -1.57, 1.57); g.closePath(); g.stroke(); for (const b of [-0.35, 0, 0.35]) linea([-0.9, b + 0.1], [-0.25, b]); }
  else if (n === "aire") for (let i = 0; i < 3; i++) { const t = (i * Math.PI) / 3; linea([0.75 * Math.cos(t), 0.75 * Math.sin(t)], [-0.75 * Math.cos(t), -0.75 * Math.sin(t)]); }
  else if (n === "candado") { g.fillRect(-0.5 * k, -0.05 * k, k, 0.75 * k); g.beginPath(); g.arc(0, -0.1 * k, 0.34 * k, Math.PI, 0); g.stroke(); }
  else if (n === "ventana") linea([-0.75, 0.65], [-0.75, 0], [0, -0.65], [0.75, -0.65], [0.75, 0.65], [-0.75, 0.65]), linea([-0.75, 0.1], [0.75, 0.1]);
  else if (n === "bocina") { linea([-0.75, -0.15], [-0.3, -0.15], [0.6, -0.6], [0.6, 0.6], [-0.3, 0.15], [-0.75, 0.15], [-0.75, -0.15]); g.beginPath(); g.arc(-0.35 * k, 0.2 * k, 0.28 * k, 0, 3.14); g.stroke(); }
  else if (n === "mas") linea([-0.55, 0], [0.55, 0]), linea([0, -0.55], [0, 0.55]);
  else if (n === "menos") linea([-0.55, 0], [0.55, 0]);
  else if (n === "encendedor") { g.strokeRect(-0.3 * k, 0.05 * k, 0.6 * k, 0.6 * k); for (const a of [-0.2, 0.2]) linea([a, -0.15], [a + 0.12, -0.35], [a - 0.05, -0.5], [a + 0.08, -0.75]); }
  else if (n === "luces") { g.beginPath(); g.arc(0.05 * k, 0, 0.55 * k, 1.57, 4.71, true); g.closePath(); g.stroke(); for (const b of [-0.4, -0.13, 0.13, 0.4]) linea([-0.85, b], [-0.2, b]); }
  else if (n === "pista") linea([-0.5, -0.45], [0.1, 0], [-0.5, 0.45], [-0.5, -0.45]), linea([0.45, -0.45], [0.45, 0.45]);
  else if (n === "fono") { g.lineWidth *= 2.4; g.beginPath(); g.arc(0.35 * k, -0.35 * k, 0.85 * k, 1.75, 2.95); g.stroke(); circ(-0.45, -0.3, 0.16, true); circ(0.25, 0.45, 0.16, true); }
  else if (n === "recircula") { g.beginPath(); g.arc(0, 0, 0.55 * k, -2.4, 2.2); g.stroke(); linea([-0.62, 0.62], [-0.3, 0.45], [-0.2, 0.8]); }
  else if (n === "airbag") circ(-0.25, -0.5, 0.2, true), linea([-0.4, -0.1], [-0.2, 0.55], [0.5, 0.55]), circ(0.35, 0, 0.32);
  else if (n === "usb") linea([0, 0.7], [0, -0.7]), linea([0, 0.3], [0.4, 0.05], [0.4, -0.2]), linea([0, 0.05], [-0.4, -0.2], [-0.4, -0.4]), circ(0, 0.72, 0.13, true);
  else if (n === "termo") linea([-0.15, -0.8], [-0.15, 0.2]), circ(-0.15, 0.4, 0.22, true), linea([0.05, -0.6], [0.35, -0.6]), linea([0.05, -0.25], [0.35, -0.25]), linea([-0.8, 0.8], [-0.4, 0.65], [0, 0.8], [0.4, 0.65], [0.8, 0.8]);
  else if (n === "nafta") { g.strokeRect(-0.55 * k, -0.7 * k, 0.75 * k, 1.35 * k); g.fillRect(-0.4 * k, -0.55 * k, 0.45 * k, 0.4 * k); linea([0.2, -0.1], [0.45, 0.05], [0.45, 0.45], [0.65, 0.45], [0.65, -0.3], [0.4, -0.6]); }
  else if (n === "aceite") linea([-0.85, -0.1], [-0.45, -0.1], [-0.3, 0.4], [0.35, 0.4], [0.85, -0.3], [0.25, -0.05], [-0.45, -0.1]), circ(0.88, 0.15, 0.09, true);
  else if (n === "bateria") g.strokeRect(-0.75 * k, -0.35 * k, 1.5 * k, 0.85 * k), linea([-0.5, 0.05], [-0.2, 0.05]), linea([0.2, 0.05], [0.5, 0.05]), linea([0.35, -0.1], [0.35, 0.2]), linea([-0.45, -0.5], [-0.25, -0.5]), linea([0.25, -0.5], [0.45, -0.5]);
  else if (n === "freno") circ(0, 0, 0.5), linea([0, -0.25], [0, 0.08]), circ(0, 0.25, 0.05, true), [2.4, 0.74, 3.9, -0.74].forEach((t) => {}), linea([-0.72, -0.5], [-0.85, 0], [-0.72, 0.5]), linea([0.72, -0.5], [0.85, 0], [0.72, 0.5]);
  else if (n === "motor") linea([-0.55, -0.3], [-0.2, -0.3], [-0.2, -0.5], [0.2, -0.5], [0.2, -0.3], [0.5, -0.3], [0.7, 0], [0.7, 0.5], [-0.3, 0.5], [-0.55, 0.25], [-0.55, -0.3]);
  else if (n === "cinturon") circ(0, -0.55, 0.2, true), linea([-0.35, 0.7], [-0.35, 0], [0, -0.2], [0.35, 0], [0.35, 0.7]), linea([-0.3, 0], [0.35, 0.55]);
  g.restore();
}

const RADIOS = {
  // De dos perillas (las perillas son piezas): la escala de AM con su aguja y las teclas.
  dial(g, x, y, w, h) {
    g.fillStyle = "#15161a"; g.fillRect(x, y, w, h);
    g.fillStyle = "#c9ccc6"; g.fillRect(x + w * 0.2, y + h * 0.1, w * 0.6, h * 0.42);
    g.fillStyle = "#16241a"; g.fillRect(x + w * 0.21, y + h * 0.12, w * 0.58, h * 0.38);
    for (const [i, t] of ["54", "60", "70", "90", "120", "160"].entries()) texto(g, t, x + w * (0.25 + i * 0.1), y + h * 0.24, h * 0.11, "#b9e6b0");
    for (let i = 0; i < 26; i++) (g.fillStyle = "#b9e6b0"), g.fillRect(x + w * (0.24 + i * 0.0208), y + h * (i % 5 ? 0.37 : 0.34), 1.6, h * (i % 5 ? 0.05 : 0.08));
    g.fillStyle = "#ff5a34"; g.fillRect(x + w * 0.53, y + h * 0.13, 3, h * 0.36);
    for (let i = 0; i < 5; i++) { g.fillStyle = "#dfe2df"; g.fillRect(x + w * (0.22 + i * 0.115), y + h * 0.66, w * 0.098, h * 0.2); g.fillStyle = "#8d918d"; g.fillRect(x + w * (0.22 + i * 0.115), y + h * 0.82, w * 0.098, h * 0.04); }
    texto(g, "AM · STEREO", x + w * 0.5, y + h * 0.93, h * 0.08, "#8d918d");
  },
  casete(g, x, y, w, h) {
    g.fillStyle = "#101114"; g.fillRect(x, y, w, h);
    g.fillStyle = "#050506"; g.fillRect(x + w * 0.27, y + h * 0.1, w * 0.52, h * 0.3);
    g.fillStyle = "#24262a"; g.fillRect(x + w * 0.29, y + h * 0.15, w * 0.48, h * 0.2);
    texto(g, "AUTO REVERSE", x + w * 0.53, y + h * 0.25, h * 0.075, "#7d8286");
    g.fillStyle = "#0b2a17"; g.fillRect(x + w * 0.27, y + h * 0.48, w * 0.34, h * 0.26);
    texto(g, "FM 98.3", x + w * 0.44, y + h * 0.615, h * 0.2, "#6df08f", { fuente: "Consolas, monospace" });
    for (let i = 0; i < 6; i++) { g.fillStyle = "#2a2d31"; g.fillRect(x + w * (0.27 + i * 0.087), y + h * 0.81, w * 0.078, h * 0.12); texto(g, String(i + 1), x + w * (0.309 + i * 0.087), y + h * 0.872, h * 0.085, "#cfd3d6"); }
    for (const [i, t] of ["AM/FM", "SCAN", "SEEK"].entries()) { g.fillStyle = "#2a2d31"; g.fillRect(x + w * 0.64, y + h * (0.47 + i * 0.1), w * 0.15, h * 0.08); texto(g, t, x + w * 0.715, y + h * (0.512 + i * 0.1), h * 0.062, "#cfd3d6"); }
  },
  cd(g, x, y, w, h, S) {
    g.fillStyle = "#0d0e10"; g.fillRect(x, y, w, h);
    g.fillStyle = "#000"; g.fillRect(x + w * 0.2, y + h * 0.1, w * 0.6, h * 0.05);
    g.fillStyle = S.lcdFondo || "#1a0d04"; g.fillRect(x + w * 0.22, y + h * 0.24, w * 0.56, h * 0.36);
    texto(g, "FM1  95.1", x + w * 0.46, y + h * 0.43, h * 0.24, S.lcd || "#ff8a2a", { fuente: "Consolas, monospace" });
    texto(g, "MP3", x + w * 0.73, y + h * 0.33, h * 0.08, S.lcd || "#ff8a2a");
    for (let i = 0; i < 6; i++) { g.fillStyle = "#26292d"; g.fillRect(x + w * (0.22 + i * 0.095), y + h * 0.72, w * 0.086, h * 0.16); texto(g, String(i + 1), x + w * (0.263 + i * 0.095), y + h * 0.805, h * 0.1, "#dfe3e6"); }
    for (const [i, t] of ["AM/FM", "CD", "SRC"].entries()) for (const s of [0, 1]) { g.fillStyle = "#26292d"; g.fillRect(x + w * (s ? 0.815 : 0.03), y + h * (0.62 + i * 0.11), w * 0.155, h * 0.09); texto(g, s ? ["BAS", "TRE", "MUTE"][i] : t, x + w * (s ? 0.892 : 0.107), y + h * (0.668 + i * 0.11), h * 0.066, "#dfe3e6"); }
  },
  pantalla(g, x, y, w, h) {
    // La táctil: el mapa a la izquierda, la radio y el aire a la derecha.
    const q = g.createLinearGradient(x, y, x, y + h); q.addColorStop(0, "#0b1622"); q.addColorStop(1, "#142b40"); g.fillStyle = q; g.fillRect(x, y, w, h);
    g.fillStyle = "#1c3a2c"; g.fillRect(x + w * 0.03, y + h * 0.16, w * 0.52, h * 0.66);
    g.strokeStyle = "#54708a"; g.lineWidth = 5;
    for (const L of [[0.03, 0.4, 0.55, 0.3], [0.2, 0.16, 0.3, 0.82], [0.42, 0.16, 0.38, 0.82], [0.03, 0.66, 0.55, 0.6]]) { g.beginPath(); g.moveTo(x + w * L[0], y + h * L[1]); g.lineTo(x + w * L[2], y + h * L[3]); g.stroke(); }
    g.strokeStyle = "#38c4ff"; g.lineWidth = 7; g.beginPath(); g.moveTo(x + w * 0.27, y + h * 0.82); g.lineTo(x + w * 0.236, y + h * 0.36); g.lineTo(x + w * 0.4, y + h * 0.335); g.lineTo(x + w * 0.42, y + h * 0.16); g.stroke();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(x + w * 0.262, y + h * 0.7, h * 0.045, 0, 7); g.fill();
    texto(g, "95.1", x + w * 0.76, y + h * 0.3, h * 0.2, "#f2f6f9"); texto(g, "FM · RADIO", x + w * 0.76, y + h * 0.45, h * 0.075, "#9fc4dc");
    for (const [i, c] of ["#2d516c", "#2d516c", "#2f86c0", "#2d516c"].entries()) (g.fillStyle = c), g.fillRect(x + w * (0.6 + i * 0.09), y + h * 0.58, w * 0.078, h * 0.2);
    for (const [i, n] of ["pista", "fono", "aire", "luces"].entries()) icono(g, n, x + w * (0.639 + i * 0.09), y + h * 0.68, h * 0.12, "#eaf4fb");
    texto(g, "21°", x + w * 0.08, y + h * 0.075, h * 0.09, "#eaf4fb"); texto(g, "21°", x + w * 0.92, y + h * 0.92, h * 0.09, "#eaf4fb");
  },
};
const CLIMAS = {
  palancas(g, x, y, w, h) {
    g.fillStyle = "#121315"; g.fillRect(x, y, w, h);
    for (const [i, c] of [0.3, 0.68].entries()) {
      const Y = y + h * c, l = g.createLinearGradient(x + w * 0.12, 0, x + w * 0.88, 0);
      l.addColorStop(0, i ? "#d9dcdf" : "#2f6fd0"); l.addColorStop(1, i ? "#d9dcdf" : "#c9302a");
      g.fillStyle = l; g.fillRect(x + w * 0.12, Y - h * 0.13, w * 0.76, h * 0.035);
      g.fillStyle = "#000"; g.fillRect(x + w * 0.1, Y - h * 0.03, w * 0.8, h * 0.08);
    }
    icono(g, "aire", x + w * 0.055, y + h * 0.3, h * 0.16, "#cfd3d6"); icono(g, "luneta", x + w * 0.945, y + h * 0.68, h * 0.16, "#cfd3d6");
  },
  perillas(g, x, y, w, h, S) {
    g.fillStyle = S.climaFondo || "#141518"; g.fillRect(x, y, w, h);
    for (const [i, c] of [0.18, 0.5, 0.82].entries()) {
      const X = x + w * c, Y = y + h * 0.52, r = h * 0.4;
      if (i === 0) arco(g, X, Y, r, 3.9, 1.6, 4, "#3a78d8"), arco(g, X, Y, r, 1.5, -0.76, 4, "#d0352c");
      if (i === 1) for (let k = 0; k < 5; k++) texto(g, String(k), X + r * 1.05 * Math.cos(3.9 - k * 1.16), Y - r * 1.05 * Math.sin(3.9 - k * 1.16), h * 0.12, "#e6e9eb");
      if (i === 2) for (let k = 0; k < 5; k++) icono(g, ["ventana", "aire", "recircula", "luneta", "ventana"][k], X + r * 1.08 * Math.cos(3.9 - k * 1.16), Y - r * 1.08 * Math.sin(3.9 - k * 1.16), h * 0.13, "#e6e9eb");
    }
  },
  teclas(g, x, y, w, h) {
    g.fillStyle = "#08090a"; g.fillRect(x, y, w, h);
    for (const [i, n] of ["pista", "aire", "ventana", "baliza", "luneta", "candado", "fono", "luces"].entries()) { g.fillStyle = "#17191b"; g.fillRect(x + w * (0.01 + i * 0.1235), y + h * 0.1, w * 0.115, h * 0.8); icono(g, n, x + w * (0.0675 + i * 0.1235), y + h * 0.5, h * 0.34, n === "baliza" ? "#ff4a3a" : "#e6e9eb"); }
  },
};

/** Dibuja la lámina. I: los instrumentos del modelo (tableros.js, `lamina`). */
export function dibuja(g, I) {
  g.clearRect(0, 0, LADO, LADO);
  g.fillStyle = "#fff";
  g.fillRect(960, 612, 64, 64); // un blanco, por si acaso
  // Los relojes.
  const K = LADO / I.w, H = Math.min(400, K * I.h);
  g.fillStyle = I.fondo || "#0a0b0c";
  g.fillRect(0, 0, LADO, H);
  if (I.dibuja) I.dibuja(g, LADO, H, { texto, icono, arco });
  for (const q of I.relojes) reloj(g, q, LADO / 2 + q.x * K, H / 2 - q.y * K, K, I);
  // Los testigos, apagados: apenas se adivinan.
  for (const [n, x, y, c] of I.testigos || []) icono(g, n, LADO / 2 + x * K, H / 2 - y * K, 0.0085 * K, c || "#33383c");
  RADIOS[I.radio]?.(g, 4, 408, 504, 176, I);
  CLIMAS[I.clima]?.(g, 4, 592, 504, 144, I);
  g.fillStyle = I.horaFondo || "#0c0d0e";
  g.fillRect(516, 408, 176, 176);
  reloj(g, { q: "hora", x: 0, y: 0, r: 0.5, a0: Math.PI / 2, a1: Math.PI / 2 - 2 * Math.PI }, 604, 496, 168, I);
  // La perilla: la H con sus números.
  g.fillStyle = "#0b0b0c";
  g.fillRect(700, 408, 120, 120);
  g.strokeStyle = "#e9ecee";
  g.lineWidth = 4;
  g.lineCap = "round";
  const c5 = I.marchas === 4 ? [-28, 0] : [-32, 0, 32];
  g.beginPath();
  for (const x of c5) (g.moveTo(760 + x, 446), g.lineTo(760 + x, 490));
  g.moveTo(760 + c5[0], 468); g.lineTo(760 + (c5[2] ?? 28), 468);
  if (I.marchas === 4) g.lineTo(788, 490);
  g.stroke();
  const M = I.marchas === 4 ? [["1", -28, -34], ["2", -28, 35], ["3", 0, -34], ["4", 0, 35], ["R", 28, 35]] : I.marchas === 6 ? [["1", -32, -34], ["2", -32, 35], ["3", 0, -34], ["4", 0, 35], ["5", 32, -34], ["6", 32, 35]] : [["1", -32, -34], ["2", -32, 35], ["3", 0, -34], ["4", 0, 35], ["5", 32, -34], ["R", 32, 35]];
  for (const [t, x, y] of M) texto(g, t, 760 + x, 468 + y, 20, "#e9ecee");
  // Los dígitos que cambian: 0 a 9 y un vacío.
  for (let i = 0; i < 10; i++) texto(g, String(i), i * 64 + 32, 778, 58, "#ffffff", { peso: I.pesoDigitos || "bold", fuente: I.fuenteDigitos || "Consolas, monospace" });
  // La rejilla del parlante.
  g.fillStyle = "#17181a";
  g.fillRect(828, 408, 188, 188);
  g.fillStyle = "#030303";
  for (let r = 0; r < 12; r++) for (let k = 0, n = Math.max(1, r * 6); k < n; k++) { const t = (k / n) * 2 * Math.PI; g.beginPath(); g.arc(922 + r * 7.8 * Math.cos(t), 502 + r * 7.8 * Math.sin(t), 2.5, 0, 7); g.fill(); }
  // La etiqueta del parasol y la oblea de la verificación en el parabrisas.
  g.fillStyle = "#e8e4d6"; g.fillRect(516, 600, 300, 128);
  g.fillStyle = "#d8a21c"; g.fillRect(516, 600, 300, 34);
  texto(g, "ATENCIÓN", 666, 618, 24, "#141414");
  for (let i = 0; i < 6; i++) (g.fillStyle = "#6b6860"), g.fillRect(530, 646 + i * 13, 272 - ((i * 53) % 90), 5);
  g.fillStyle = "#1c5fa8"; g.fillRect(828, 604, 124, 124);
  g.fillStyle = "#f1efe8"; g.beginPath(); g.arc(890, 666, 52, 0, 7); g.fill();
  texto(g, "V T V", 890, 646, 24, "#1c5fa8"); texto(g, "08 | 27", 890, 678, 24, "#141414");
  for (const [i, n] of NOMBRES.entries()) icono(g, n, i * 64 + 32, 848, 44, n === "baliza" ? "#ff3a2c" : "#e6e9eb");
}

const hechas = new Map();
/** La textura de un modelo. Se guardan las dos últimas: ir y volver en el garaje no la dibuja de nuevo. */
export function lamina(nombre, I) {
  if (hechas.has(nombre)) return hechas.get(nombre);
  const c = document.createElement("canvas");
  c.width = c.height = LADO;
  dibuja(c.getContext("2d"), I);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  hechas.set(nombre, t);
  if (hechas.size > 2) { const [k, v] = hechas.entries().next().value; hechas.delete(k); v.dispose(); }
  return t;
}
