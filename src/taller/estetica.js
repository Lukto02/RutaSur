// El tuneo estético del auto propio: lo que se elige en el taller y cómo se guarda, un juego por modelo. No cambia nada de la física (eso es
// tune.js). Sin three.js: se prueba en node. Lo dibujan pintura.js (la chapa), piezas.js (lo que se agrega) y llantas.js.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** Listas: [clave]: { label, levels }. El 0 es siempre como salió de fábrica. */
export const OPCIONES = {
  acabado: { label: "Terminación", levels: ["Brillante", "Metalizada", "Perlada", "Mate"] },
  tonos: { label: "Dos tonos", levels: ["Un solo color", "Techo", "Parte de abajo"] },
  vinilo: { label: "Vinilo", levels: ["Sin vinilo", "Franja central", "Doble franja", "Celeste y blanca", "Lateral", "Cuña", "Ajedrez", "Fileteado", "Llamas", "Camuflado"] },
  llanta: { label: "Llantas", levels: ["De fábrica", "Cinco rayos", "Diez rayos", "Malla", "Rayos en Y", "Clásica", "Tres rayos", "Turbina", "Rally", "Chapa con taza", "Multirrayo", "Cuatro rayos"] },
  rodado: { label: "Rodado", levels: ["De fábrica", "Una pulgada más", "Dos pulgadas más", "Tres pulgadas más"] },
  labio: { label: "Labio delantero", levels: ["Sin labio", "Labio", "Splitter de pista"] },
  faldon: { label: "Faldones", levels: ["Sin faldones", "Del color del auto", "Negros, con aleta"] },
  difusor: { label: "Difusor", levels: ["Sin difusor", "Con aletas"] },
  ala: { label: "Alerón", levels: ["Según la puesta a punto", "Sin alerón", "Discreto", "Deportivo", "De competición", "Cola de pato", "Turismo de carretera"] },
  toma: { label: "Capó", levels: ["De fábrica", "Toma de aire", "Ventilaciones", "Toma grande", "Trompetas"] },
  cano: { label: "Salida de escape", levels: ["De fábrica", "Simple", "Doble", "Lateral", "Boca ancha", "Doble al medio"] },
  polarizado: { label: "Vidrios", levels: ["Claros", "Polarizado suave", "Polarizado medio", "Polarizado oscuro"] },
  opticas: { label: "Ópticas", levels: ["De fábrica", "Ahumadas", "Oscuras"] },
  neon: { label: "Luz baja", levels: ["Apagada", "Prendida", "Respira", "Titila"] },
  auxiliares: { label: "Faros auxiliares", levels: ["Sin auxiliares", "Dos redondos", "Cuatro redondos", "Barra larga"] },
  barrero: { label: "Barreros", levels: ["Sin barreros", "Negros", "Rojos", "Blancos"] },
  portaequipaje: { label: "Portaequipaje", levels: ["Sin portaequipaje", "Barras", "Parrilla", "Parrilla cargada"] },
  enganche: { label: "Enganche", levels: ["Sin enganche", "Bocha"] },
  butaca: { label: "Butacas", levels: ["De fábrica", "Deportivas", "De competición, con jaula"] },
  volante: { label: "Volante", levels: ["De fábrica", "Deportivo", "De madera", "Achatado"] },
  colgante: { label: "Colgante del espejo", levels: ["Nada", "Cinta roja", "Dados", "Banderín", "Rosario"] },
};
/** [mínimo, máximo, paso] y cómo se lee. */
export const MEDIDAS = {
  caida: { label: "Caída de ruedas", range: [0, 4, 0.5], text: (v) => (v ? "−" + v.toLocaleString("es-AR") + "°" : "De fábrica") },
  trocha: { label: "Trocha", range: [0, 30, 5], text: (v) => (v ? "+" + v + " mm por lado" : "De fábrica") },
};
/** Colores; null: el de fábrica (o el que corresponde a la pieza). */
export const COLORES = {
  color: { label: "Color" },
  color2: { label: "Segundo color", solo: (e) => e.tonos > 0 },
  colorVinilo: { label: "Color del vinilo", solo: (e) => e.vinilo > 0 && ![3, 7].includes(e.vinilo) },
  colorLlanta: { label: "Color de las llantas" },
  colorFreno: { label: "Color de los calipers" },
  colorNeon: { label: "Color de la luz", solo: (e) => e.neon > 0 },
  tapizado: { label: "Color del tapizado" },
};
export const MUESTRAS = {
  color: [0xffae06, 0xd4562b, 0xb3272d, 0x6d1f2b, 0x7b3f8c, 0x1f3a63, 0x2f6f9f, 0x5fb0d6, 0x1f6f63, 0x2d5b3f, 0xa8b531, 0xc9b68a, 0xe9ebec, 0xb4babd, 0x6b7176, 0x2b2f36, 0x0c0d0f],
  color2: [0x0c0d0f, 0x2b2f36, 0x6b7176, 0xb4babd, 0xe9ebec, 0xe8dcc0, 0xb3272d, 0x6d1f2b, 0x1f3a63, 0x2f6f9f, 0x2d5b3f, 0xffae06],
  colorVinilo: [0xe9ebec, 0x0c0d0f, 0xb3272d, 0xd4562b, 0xffc21a, 0xa8b531, 0x2d5b3f, 0x5fb0d6, 0x1f3a63, 0x7b3f8c],
  colorLlanta: [0xb9bdc1, 0x6b7176, 0x33363a, 0x0f1012, 0xf0f1f1, 0xb08a4a, 0x8a5a33, 0xb3272d, 0x1f3a63, 0x3d6b4c],
  colorFreno: [0x33363a, 0xb3141c, 0xf2b705, 0x1d56a5, 0x2f8f46, 0xe2621b, 0xe9ebec],
  colorNeon: [0x2f7bff, 0x19d3ff, 0x27e07a, 0xffffff, 0xffb02a, 0xff5a1f, 0xff2438, 0xb04bff],
  tapizado: [0x3a3d43, 0x17181a, 0x6b675f, 0xc9b68a, 0x6d5236, 0x4a2f22, 0x8f1f24, 0x1f3a63, 0x2d5b3f],
};
export const FABRICA = Object.freeze({
  ...Object.fromEntries(Object.keys(OPCIONES).map((k) => [k, 0])),
  ...Object.fromEntries(Object.keys(MEDIDAS).map((k) => [k, 0])),
  ...Object.fromEntries(Object.keys(COLORES).map((k) => [k, null])),
  numero: "",
  patente: "",
});
export const CLAVES = Object.keys(FABRICA);

/** La patente escrita de cualquier manera, como va estampada: "AB 123 CD" (Mercosur) o "ABC 123" (la de 1995). "" si no es ninguna. */
export function patente(texto) {
  const t = String(texto ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (/^[A-Z]{2}\d{3}[A-Z]{2}$/.test(t)) return `${t.slice(0, 2)} ${t.slice(2, 5)} ${t.slice(5)}`;
  if (/^[A-Z]{3}\d{3}$/.test(t)) return `${t.slice(0, 3)} ${t.slice(3)}`;
  return "";
}
export const mercosur = (p) => p.length === 9;
export const numero = (t) => String(t ?? "").replace(/\D/g, "").slice(0, 3);

/** Lo guardado puede ser de otra versión o estar roto: siempre sale algo válido. */
export function limpia(e) {
  const out = { ...FABRICA };
  if (!e || typeof e !== "object") return out;
  for (const [k, { levels }] of Object.entries(OPCIONES)) if (Number.isInteger(e[k]) && levels[e[k]]) out[k] = e[k];
  for (const [k, { range }] of Object.entries(MEDIDAS)) if (Number.isFinite(e[k])) out[k] = Math.round(clamp(e[k], range[0], range[1]) / range[2]) * range[2];
  for (const k of Object.keys(COLORES)) if (Number.isInteger(e[k]) && e[k] >= 0 && e[k] <= 0xffffff) out[k] = e[k];
  out.numero = numero(e.numero);
  out.patente = patente(e.patente);
  return out;
}
export const deFabrica = (e) => CLAVES.every((k) => k === "color" || e[k] === FABRICA[k]);

/** Juegos armados, para empezar de algo. No tocan el color ni la patente. */
const JUEGO = (o) => Object.freeze({ ...FABRICA, ...o });
export const JUEGOS = {
  "De fábrica": JUEGO({}),
  Calle: JUEGO({ acabado: 1, llanta: 2, rodado: 2, colorLlanta: 0x33363a, colorFreno: 0xb3141c, labio: 1, faldon: 1, ala: 2, cano: 1, polarizado: 2, opticas: 1, caida: 1, trocha: 10 }),
  Pista: JUEGO({ vinilo: 5, colorVinilo: 0xe9ebec, numero: "17", llanta: 4, rodado: 2, colorLlanta: 0x0f1012, colorFreno: 0xf2b705, labio: 2, faldon: 2, difusor: 1, ala: 4, toma: 2, cano: 2, caida: 3, trocha: 20 }),
  Picadas: JUEGO({ acabado: 3, tonos: 1, color2: 0x0c0d0f, llanta: 1, rodado: 1, colorLlanta: 0x0f1012, colorFreno: 0xb3141c, toma: 1, cano: 3, ala: 2, polarizado: 3, opticas: 2 }),
  Clásico: JUEGO({ tonos: 1, color2: 0xe8dcc0, vinilo: 2, colorVinilo: 0xe8dcc0, llanta: 5, rodado: 1, colorLlanta: 0xb9bdc1, cano: 2 }),
  Rutero: JUEGO({ acabado: 1, llanta: 8, rodado: 1, colorLlanta: 0xf0f1f1, auxiliares: 2, barrero: 2, portaequipaje: 2, enganche: 1, cano: 1, colgante: 1 }),
  "De barrio": JUEGO({ vinilo: 7, llanta: 9, rodado: 1, colorLlanta: 0xb9bdc1, ala: 5, cano: 5, polarizado: 1, volante: 2, colgante: 2, tapizado: 0x8f1f24 }),
  Turismo: JUEGO({ vinilo: 1, colorVinilo: 0xe9ebec, numero: "7", llanta: 6, rodado: 2, colorLlanta: 0x33363a, colorFreno: 0xf2b705, labio: 2, faldon: 2, ala: 6, toma: 3, cano: 3, butaca: 2, volante: 3, caida: 2, trocha: 20 }),
  Turbo: JUEGO({ llanta: 11, rodado: 1, colorFreno: 0xb3141c, labio: 1, ala: 2, cano: 1, butaca: 1, volante: 1 }),
  Noche: JUEGO({ acabado: 2, llanta: 3, rodado: 3, colorLlanta: 0xb08a4a, colorFreno: 0xb3141c, labio: 1, faldon: 1, difusor: 1, ala: 3, cano: 2, polarizado: 3, opticas: 1, neon: 1, colorNeon: 0x2f7bff, caida: 2, trocha: 10 }),
};

// ---------- Lo guardado, por modelo ----------
const guardado = new Map();
export function esteticaDe(modelo) {
  if (!guardado.has(modelo)) {
    let e = null;
    try {
      e = JSON.parse(localStorage.getItem("estetica:" + modelo));
    } catch {}
    guardado.set(modelo, limpia(e));
  }
  return guardado.get(modelo);
}
export function ponEstetica(modelo, cambio) {
  const e = limpia({ ...esteticaDe(modelo), ...cambio });
  guardado.set(modelo, e);
  try {
    localStorage.setItem("estetica:" + modelo, JSON.stringify(e));
  } catch {}
  return e;
}
/** Lo de adentro: lo que mira interior.js. */
export const gustoDe = (e) => ({ butaca: e.butaca, volante: e.volante, colgante: e.colgante, tapizado: e.tapizado });
/** El alerón que se dibuja: el elegido o, si no se eligió, el de la puesta a punto (tune.js: 0, chico, grande). */
export const alaDe = (e, aleron = 0) => (e.ala ? e.ala - 1 : [0, 1, 3][aleron] || 0);
