// Los sonidos cortos del taller, armados con nodos sueltos sobre el volumen general de sound.js (como la voz de los animales). Nada
// queda sonando: cada uno se apaga solo.
let ruido = null;
function siseo(ctx) {
  if (ruido?.sampleRate === ctx.sampleRate) return ruido;
  ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = ruido.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ruido;
}
/** Un tramo de ruido filtrado: tipo y frecuencia del filtro, y la envolvente [[s, ganancia]...]. */
function soplo(ctx, dest, { tipo = "bandpass", f, f1 = f, q = 1, env, t0 = 0 }) {
  const t = ctx.currentTime + t0,
    fin = env.at(-1)[0],
    s = ctx.createBufferSource(),
    filtro = ctx.createBiquadFilter(),
    g = ctx.createGain();
  s.buffer = siseo(ctx);
  s.loop = true;
  filtro.type = tipo;
  filtro.Q.value = q;
  filtro.frequency.setValueAtTime(f, t);
  filtro.frequency.linearRampToValueAtTime(f1, t + fin);
  g.gain.setValueAtTime(0, t);
  for (const [a, x] of env) g.gain.linearRampToValueAtTime(x, t + a);
  s.connect(filtro).connect(g).connect(dest);
  s.start(t, Math.random() * 0.5);
  s.stop(t + fin + 0.02);
}
/** Un golpe de metal: parciales que no son armónicos y se apagan rápido. */
function metal(ctx, dest, { f, gan, dura = 0.16, t0 = 0, parciales = [1, 2.76, 5.4] }) {
  const t = ctx.currentTime + t0;
  parciales.forEach((k, i) => {
    const o = ctx.createOscillator(),
      g = ctx.createGain(),
      d = dura / (1 + i * 0.7);
    o.frequency.value = f * k;
    g.gain.setValueAtTime(gan / (1 + i * 1.3), t);
    g.gain.exponentialRampToValueAtTime(1e-4, t + d);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + d + 0.02);
  });
}
function golpe(ctx, dest, { f = 70, gan, dura = 0.16, t0 = 0 }) {
  const t = ctx.currentTime + t0,
    o = ctx.createOscillator(),
    g = ctx.createGain();
  o.frequency.setValueAtTime(f * 1.5, t);
  o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
  g.gain.setValueAtTime(gan, t);
  g.gain.exponentialRampToValueAtTime(1e-4, t + dura);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + dura + 0.02);
}
const TOQUES = {
  // La persiana: las tablillas pasan de a una por la guía.
  persiana(ctx, d, { dura = 0.95 }) {
    soplo(ctx, d, { f: 520, f1: 640, q: 0.8, env: [[0.05, 0.05], [dura - 0.1, 0.045], [dura, 0]] });
    for (let t = 0.03, n = 0; t < dura; t += 0.058, n++) metal(ctx, d, { f: 310 + (n % 3) * 34 + Math.random() * 30, gan: 0.02 + 0.01 * Math.random(), dura: 0.05, t0: t });
  },
  cierra(ctx, d) {
    golpe(ctx, d, { f: 62, gan: 0.34, dura: 0.24 });
    metal(ctx, d, { f: 190, gan: 0.07, dura: 0.3 });
    soplo(ctx, d, { f: 900, q: 0.6, env: [[0.006, 0.12], [0.14, 0]] });
  },
  // Pistola neumática: ráfaga de golpes con aire.
  llave(ctx, d) {
    soplo(ctx, d, { f: 2600, f1: 3100, q: 0.7, env: [[0.03, 0.05], [0.36, 0.045], [0.46, 0]] });
    for (let i = 0; i < 12; i++) metal(ctx, d, { f: 950 + Math.random() * 90, gan: 0.035, dura: 0.04, t0: 0.03 + i * 0.03, parciales: [1, 1.9] });
  },
  gato(ctx, d) {
    soplo(ctx, d, { f: 340, f1: 520, q: 5, env: [[0.06, 0.1], [0.34, 0.08], [0.45, 0]] });
    soplo(ctx, d, { tipo: "highpass", f: 4200, env: [[0.04, 0.014], [0.4, 0.008], [0.5, 0]] });
  },
  apoya(ctx, d) {
    golpe(ctx, d, { f: 58, gan: 0.26 });
    soplo(ctx, d, { tipo: "highpass", f: 3000, env: [[0.01, 0.03], [0.22, 0]] });
  },
  clac(ctx, d) {
    metal(ctx, d, { f: 620 + Math.random() * 200, gan: 0.07, dura: 0.12 });
    golpe(ctx, d, { f: 120, gan: 0.1, dura: 0.07 });
  },
  // Una pieza que entra en sus grampas.
  encaja(ctx, d) {
    golpe(ctx, d, { f: 95, gan: 0.2, dura: 0.1 });
    metal(ctx, d, { f: 430, gan: 0.05, dura: 0.09 });
    soplo(ctx, d, { f: 1500, q: 0.8, env: [[0.004, 0.07], [0.06, 0]] });
  },
  // La goma rodando en el piso del taller.
  rueda(ctx, d) {
    golpe(ctx, d, { f: 74, gan: 0.12, dura: 0.12 });
    soplo(ctx, d, { f: 210, f1: 330, q: 1.2, env: [[0.08, 0.1], [0.32, 0.08], [0.45, 0]] });
  },
  // La espátula alisando el vinilo o el film: tres pasadas.
  vinilo(ctx, d) {
    for (const [t0, x] of [[0, 1], [0.36, 0.9], [0.7, 0.7]]) soplo(ctx, d, { f: 1500, f1: 2700, q: 2.4, t0, env: [[0.05, 0.05 * x], [0.22, 0.04 * x], [0.3, 0]] });
  },
  // Los tubos de la luz de abajo: arrancan titilando y queda un zumbido que se va.
  neon(ctx, d) {
    for (const t0 of [0.05, 0.13, 0.22, 0.3, 0.45]) metal(ctx, d, { f: 2300, gan: 0.014, dura: 0.03, t0, parciales: [1, 1.7] });
    metal(ctx, d, { f: 100, gan: 0.05, dura: 0.55, t0: 0.45, parciales: [1, 2, 3] });
  },
  freno(ctx, d) {
    soplo(ctx, d, { f: 2900, f1: 2300, q: 14, env: [[0.04, 0.16], [0.3, 0.12], [0.45, 0]] });
  },
  pintura(ctx, d) {
    soplo(ctx, d, { tipo: "highpass", f: 3600, f1: 5200, env: [[0.06, 0.07], [0.7, 0.06], [0.95, 0]] });
  },
  luces(ctx, d) {
    for (const t0 of [0, 0.13, 0.3]) metal(ctx, d, { f: 1700 + 500 * t0, gan: 0.022, dura: 0.05, t0, parciales: [1, 1.5] });
  },
  bip(ctx, d) {
    metal(ctx, d, { f: 1180, gan: 0.05, dura: 0.12, parciales: [1] });
    metal(ctx, d, { f: 1570, gan: 0.05, dura: 0.16, t0: 0.12, parciales: [1] });
  },
};
/** Toca `nombre` si hay sonido. sound: el Sonido de sound.js. */
export function tocar(sound, nombre, datos = {}) {
  if (!sound?.on || sound.ctx?.state !== "running" || !TOQUES[nombre]) return false;
  try {
    TOQUES[nombre](sound.ctx, sound.master, datos);
    return true;
  } catch (e) {
    console.warn("taller:", e?.message || e);
    return false;
  }
}
