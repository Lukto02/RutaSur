// Puesta a punto del auto propio (se cambia en los talleres, taller.js): lo que se elige y la ficha que sale para la
// física (physics.js, rigid.js). De fábrica la ficha es la misma de siempre, el mismo objeto.
import { specFor, clamp } from "../fisica/physics.js";

export const PARTS = {
  motor: { label: "Motor", levels: ["De fábrica", "Admisión y escape", "Leva y compresión", "Turbo"] },
  escape: { label: "Escape", levels: ["Según el motor", "Silencioso", "Libre"] },
  peso: { label: "Peso", levels: ["De fábrica", "Sin asiento trasero", "Interior pelado", "Fibra y acrílico"] },
  frenos: { label: "Frenos", levels: ["De fábrica", "Pastillas deportivas", "Discos ventilados", "De competición"] },
  gomas: { label: "Gomas", levels: ["De calle", "Deportivas", "Semi slick", "Slick", "De tierra"] },
  traccion: { label: "Tracción", levels: ["De fábrica", "Delantera", "Trasera", "4x4"] },
  aleron: { label: "Alerón", levels: ["De fábrica", "Chico", "Grande"] },
  tc: { label: "Control de tracción", levels: ["No", "Sí"] },
};
// [mínimo, máximo, paso, cómo se lee]
export const SLIDERS = {
  altura: { label: "Altura", range: [-70, 80, 5], text: (v) => (v ? (v > 0 ? "+" : "−") + Math.abs(v) + " mm" : "De fábrica") },
  dureza: { label: "Dureza", range: [-1, 1, 0.1], ends: ["Blanda", "Dura"] },
  caja: { label: "Relación de caja", range: [-1, 1, 0.1], ends: ["Larga: más final", "Corta: más pique"] },
  direccion: { label: "Dirección", range: [-1, 1, 0.1], ends: ["Suave", "Rápida"] },
  balance: { label: "Balance en curva", range: [-1, 1, 0.1], ends: ["Se va de trompa", "Suelta la cola"] },
};
export const STOCK = Object.freeze({ motor: 0, escape: 0, peso: 0, frenos: 0, gomas: 0, traccion: 0, aleron: 0, tc: 0, altura: 0, dureza: 0, caja: 0, direccion: 0, balance: 0 });
export const PRESETS = {
  Calle: STOCK,
  Pista: { motor: 2, escape: 0, peso: 2, frenos: 3, gomas: 3, traccion: 0, aleron: 2, tc: 1, altura: -50, dureza: 0.7, caja: 0.1, direccion: 0.4, balance: 0.2 },
  // Lo que traían los chicos con turbo de los 90. En el Uno da unos 105 CV y 170 Nm (la Turbo i.e. declaraba 118 y 161).
  Turbo: { motor: 3, escape: 0, peso: 0, frenos: 2, gomas: 1, traccion: 0, aleron: 0, tc: 0, altura: -20, dureza: 0.3, caja: 0, direccion: 0.2, balance: 0 },
  Picadas: { motor: 3, escape: 2, peso: 3, frenos: 2, gomas: 2, traccion: 3, aleron: 0, tc: 1, altura: -20, dureza: 0.2, caja: 0.3, direccion: 0, balance: 0 },
  Rally: { motor: 2, escape: 2, peso: 1, frenos: 2, gomas: 4, traccion: 3, aleron: 1, tc: 0, altura: 50, dureza: 0, caja: 0.4, direccion: 0.5, balance: 0.3 },
  Derrape: { motor: 2, escape: 2, peso: 2, frenos: 1, gomas: 0, traccion: 2, aleron: 1, tc: 0, altura: -30, dureza: 0.6, caja: 0.4, direccion: 1, balance: 1 },
};
const MOTOR = [1, 1.13, 1.3, 1.6],
  VUELTAS = [0, 200, 500, 300],
  PESO = [1, 0.95, 0.89, 0.82],
  FRENO = [1, 1.1, 1.2, 1.3],
  // Agarre en asfalto, en tierra y cuánto de eso queda bajo la lluvia.
  GOMA = [[1, 1, 1], [1.09, 0.96, 0.98], [1.19, 0.82, 0.84], [1.32, 0.62, 0.62], [0.93, 1.28, 1]],
  // Alerón: carga (Cz·área, m²) y lo que suma de resistencia (Cx·área).
  ALERON = [[0, 0], [0.55, 0.03], [1.5, 0.1]];

/** Lo guardado puede venir de otra versión o estar roto: siempre sale algo válido. */
export function clean(t = {}) {
  const out = { ...STOCK };
  for (const [k, p] of Object.entries(PARTS)) if (Number.isInteger(t?.[k]) && p.levels[t[k]]) out[k] = t[k];
  for (const [k, { range }] of Object.entries(SLIDERS)) if (Number.isFinite(t?.[k])) out[k] = clamp(t[k], range[0], range[1]);
  return out;
}
export const isStock = (t) => Object.keys(STOCK).every((k) => t[k] === STOCK[k]);

/** La ficha de `model` con la puesta a punto `t`. ride: cuánto subió la carrocería (m), para dibujarla. */
export function tuned(model, t) {
  const C = specFor(model);
  t = clean(t);
  if (isStock(t)) return C;
  const [mu, dirt, rain] = GOMA[t.gomas],
    m = C.m * PESO[t.peso],
    ride = t.altura / 1000,
    hz = C.hz ?? 1.5,
    bars = 1 + 0.9 * Math.max(0, t.dureza) + 0.4 * Math.min(0, t.dureza),
    turbo = t.motor === 3;
  return {
    ...C,
    tune: t,
    ride,
    m,
    iz: (C.iz * m) / C.m,
    ip: (C.ip * m) / C.m,
    ir: (C.ir * m) / C.m,
    hcg: C.hcg + ride,
    // Bajarlo come recorrido de los resortes: los de competición son más duros para no pegar en los topes.
    travel: clamp((C.travel ?? 0.09) + ride * 0.55, 0.05, 0.16),
    droop: clamp((C.droop ?? 0.13) + ride * 0.3, 0.08, 0.18),
    hz: hz * (1 + (t.dureza > 0 ? 0.55 : 0.2) * t.dureza) * (ride < 0 ? 1 - ride * 2 : 1),
    damp: (C.damp ?? 0.4) * (1 + 0.35 * Math.max(0, t.dureza)),
    arbF: (C.arbF ?? 0.1) * bars * (1 - 0.35 * t.balance),
    arbR: ((C.arbR ?? 0) + (t.balance > 0 ? 0.25 * t.balance : 0)) * bars,
    br: C.br * (1 - 0.14 * t.balance),
    mu: C.mu * mu,
    muDirt: Math.min(C.muDirt * dirt, Math.max(1.02, C.muDirt)), // las de tierra en la Hilux, que ya trae todo terreno, no pasan al asfalto
    rain,
    // Hasta dónde dobla el volante de teclado: lo que aguanta la goma.
    turn: 0.7 * mu,
    // El turbo recién empuja desde las 2.200 vueltas.
    torque: C.torque.map(([n, q]) => [n, q * (turbo ? 1 + (MOTOR[3] - 1) * clamp((n - 1200) / (C.diesel ? 700 : 1300), 0, 1) : MOTOR[t.motor])]).concat(VUELTAS[t.motor] ? [[C.torque.at(-1)[0] + VUELTAS[t.motor], C.torque.at(-1)[1] * MOTOR[t.motor] * 0.92]] : []),
    cut: C.cut + VUELTAS[t.motor],
    up: C.up + VUELTAS[t.motor],
    launch: C.launch + (t.motor ? 300 : 0),
    final: C.final * (1 + (t.caja > 0 ? 0.3 : 0.2) * t.caja),
    brake: C.brake * FRENO[t.frenos] * (t.gomas > 1 && t.gomas < 4 ? 1.12 : 1),
    abs: C.abs || t.frenos >= 2,
    steer: C.steer * (1 + (t.direccion > 0 ? 0.4 : 0.15) * t.direccion),
    under: C.under * (1 + 0.8 * t.direccion),
    tc: !!t.tc,
    cla: ALERON[t.aleron][0],
    cda: C.cda + ALERON[t.aleron][1],
    goma: t.gomas,
    // Para andar cruzado con teclas (rigid.js): la dirección rápida y la cola suelta traen el volante que contravolantea
    // solo; el cambio de tracción, un diferencial autoblocante.
    contra: clamp((C.contra ?? 0) + 0.55 * Math.max(0, t.balance) + 0.35 * Math.max(0, t.direccion), 0, 1),
    // Preparado para andar cruzado, la ayuda que cierra la cola casi no actúa.
    estable: 1 - 0.85 * clamp(1.3 * Math.max(0, t.balance), 0, 1),
    lsd: [0, 0, 1, 0.5][t.traccion],
    // Para el sonido y las llamaradas (escape.js, sintesis.js).
    escape: [[0, 0.4, 0.75, 0.9][t.motor], 0, 1][t.escape],
    turbo,
    front: [C.front, 1, 0, 0.45][t.traccion],
    doble: t.traccion ? 0 : C.doble,
  };
}

// ---------- Lo guardado, por modelo ----------
const saved = new Map();
export function tuneOf(model) {
  if (!saved.has(model)) {
    let t;
    try {
      t = JSON.parse(localStorage.getItem("puesta:" + model));
    } catch {}
    saved.set(model, { t: clean(t), spec: null });
  }
  return saved.get(model).t;
}
/** La ficha en uso: el mismo objeto hasta que se cambia algo (rigid.js rearma el cuerpo cuando cambia). */
export function ownSpec(model) {
  const t = tuneOf(model),
    s = saved.get(model);
  return (s.spec ||= tuned(model, t));
}
export function setTune(model, change) {
  const t = clean({ ...tuneOf(model), ...change });
  saved.set(model, { t, spec: null });
  try {
    localStorage.setItem("puesta:" + model, JSON.stringify(t));
  } catch {}
  return t;
}
