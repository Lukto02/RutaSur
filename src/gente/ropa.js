// Quién es cada persona de gente.js y qué lleva puesto: contextura, edad, ropa según el clima, la hora y el lugar. Sin three (gente.test.js).
//
// La figura (gente-dibujo.js) tiene cinco lugares donde va una prenda de las que hay (`codigo`) y una bolsa de cosas sueltas (`cosas`). Lo que ya usaban
// otros archivos (agentes.js, choque-transito.js) sigue mandando: `corta`, `short`, `pollera`, `gorra`, `abrigo`, `chaleco` y los colores.

export const TOP = { remera: 0, camisa: 1, campera: 2, buzo: 3, saco: 4, guardapolvo: 5, mameluco: 6, musculosa: 7 },
  BAJO = { jean: 0, calza: 1, bermuda: 2, pollera: 3, larga: 4, mameluco: 5, vestir: 6 },
  CALZADO = { zapatilla: 0, zapato: 1, bota: 2, chatita: 3 },
  PEINADO = { pelado: 0, corto: 1, medio: 2, largo: 3, cola: 4, melena: 5, rapado: 6, rodete: 7 },
  GORRO = { nada: 0, gorra: 1, boina: 2, sombrero: 3, casco: 4, lana: 5 },
  COSA = { mochila: 0, bolsa: 1, paraguas: 2, chaleco: 3, celular: 4, mate: 5, escoba: 6, baston: 7, termo: 8, cartera: 9, silla: 10 },
  // Los de public/gente/cuerpos.bin, en su orden. Entre dos vecinos del mismo grupo se puede pedir una mezcla (1,4).
  CUERPO = { flaco: 0, hombre: 1, gordo: 2, viejo: 3, flaca: 4, mujer: 5, rellena: 6, vieja: 7, chico: 8, chica: 9 },
  // Estampas de la remera, la camisa y el buzo (gente-dibujo.js): lisa, a rayas, a cuadros, bastones (la de fútbol), franja en el pecho.
  ESTAMPA = { lisa: 0, rayas: 1, cuadros: 2, bastones: 3, franja: 4 };
const CORTAS = new Set(["remera", "mameluco", "musculosa"]);

/** Los cinco lugares en un número (4 bits cada uno). */
export function codigo(r) {
  const top = r.chaleco ? "campera" : r.corta ? (CORTAS.has(r.top) ? r.top : "remera") : r.top && !CORTAS.has(r.top) ? r.top : r.abrigo ? "campera" : "buzo",
    bajo = r.pollera ? (r.bajo === "larga" ? "larga" : "pollera") : r.short ? "bermuda" : ["jean", "calza", "mameluco", "vestir"].includes(r.bajo) ? r.bajo : "jean",
    gorro = r.gorro && r.gorro !== "nada" ? r.gorro : r.gorra ? "gorra" : "nada";
  // Con algo en la cabeza, el pelo que asoma por abajo.
  let pelo = r.peinado || (r.largo ? "largo" : "corto");
  if (gorro !== "nada") pelo = r.largo && gorro !== "casco" ? (pelo === "rodete" || pelo === "cola" ? "cola" : "largo") : "rapado";
  return TOP[top] + 16 * BAJO[bajo] + 256 * CALZADO[r.calzado || "zapatilla"] + 4096 * PEINADO[pelo] + 65536 * GORRO[gorro];
}
/** Las cosas sueltas, un bit cada una. La pose agrega las suyas (gente-dibujo.js). */
export function cosas(r) {
  let n = 0;
  for (const k of ["mochila", "bolsa", "paraguas", "chaleco", "baston", "termo", "cartera", "escoba", "mate"]) if (r[k]) n |= 1 << COSA[k];
  return n;
}

const PIEL = [0xf0c9a8, 0xe3b08a, 0xcf9870, 0xb98259, 0x946444, 0xe9bd9b, 0xc48a62, 0xd8a47c],
  PELO = [0x1c1613, 0x2b1d14, 0x3b2819, 0x55391f, 0x6d4a2b, 0x9a7646],
  CANAS = [0x8d8a86, 0xc9c6c0, 0xb1ada7, 0x6e6a66],
  ARRIBA = [0xe8e6df, 0xe8e6df, 0x2c3440, 0x8c2f2b, 0x3c5a7d, 0x6d7f5a, 0xc7a24c, 0x474747, 0xa9bccb, 0x7a4a6a, 0xd07c50, 0x2f5d50, 0xd9b9b0, 0x1f1f22, 0x90a0a8, 0x5b7fa8],
  CAMISA = [0xe9e9e6, 0xc9d6e4, 0x8fa6c0, 0xd8cdb8, 0x4b5c74, 0xb7c4b0, 0x9a8f7e],
  ABRIGO = [0x23262d, 0x3a4436, 0x5b4636, 0x2d3d57, 0x7a2f2c, 0x8b7a5e, 0x51555c, 0x141518, 0xa58b63, 0x3e5a5e],
  JEAN = [0x2b3a55, 0x1e2530, 0x3f5474, 0x5b7391, 0x26262a, 0x34496b, 0x6e7f93],
  VESTIR = [0x5a5348, 0x26262a, 0x8a7c63, 0x343c33, 0x3b3f47, 0xa09073],
  SACO = [0x24272e, 0x2d3648, 0x4a4640, 0x5f6168],
  OBRA = [0x3a4a66, 0x5c6b57, 0x7a6f5c, 0x2f3b52, 0x6a6a68],
  COSAS = [0x23262d, 0x7a2f2c, 0x2d3d57, 0x6b5237, 0xe4e0d6, 0x3c6e57, 0xb8863b],
  PARAGUAS = [0x17181b, 0x17181b, 0x2a3350, 0x7d2230, 0x2f5a4c, 0x8b8f94],
  ZAPATO = [0x1b1614, 0x3a261a, 0x5a3b26, 0x151517],
  ZAPATILLA = [0xdad7d0, 0x2a2b2f, 0x7d8288, 0x9c3a34, 0x33507c, 0xe6e4df];

/** Hora de entrar o salir de la escuela (en el juego no hay fines de semana). */
export const horaEscolar = (h) => (h > 7.1 && h < 8.4) || (h > 11.7 && h < 13.4) || (h > 16.4 && h < 17.8);

const entra = (x, a, b) => Math.max(a, Math.min(b, x));
/**
 * Arma la ropa. q(): azar de 0 a 1. ctx: { grados, lluvia, hora, centro (0 barrio, 1 centro), campo (pueblo o ruta), oficio }. oficio pide una en
 * particular: "chico", "mayor", "obrero", "oficina", "deporte", "adulto", o nada.
 */
export function vestir(q, { grados = 20, lluvia = 0, hora = 14.5, centro = 0, campo = false, oficio = null } = {}) {
  const una = (l) => l[Math.floor(q() * l.length)],
    entre = (a, b) => a + (b - a) * q(),
    dia = hora > 7 && hora < 19,
    escuela = horaEscolar(hora);
  let quien = oficio;
  if (!quien) {
    // Los chicos, de día y sobre todo en el barrio; la oficina, en el centro; la obra, en horario.
    const chico = (hora > 7 && hora < 21 ? 0.04 : 0) * (1.4 - centro) + (escuela ? 0.12 : 0),
      mayor = dia ? 0.17 : 0.08,
      oficina = dia ? 0.26 * centro : 0.05 * centro,
      obrero = hora > 6.5 && hora < 18.5 ? 0.09 : 0.02,
      deporte = hora < 10 || hora > 17 ? 0.09 : 0.03;
    let x = q();
    for (const [k, p] of [["chico", chico], ["mayor", mayor], ["oficina", oficina], ["obrero", obrero], ["deporte", deporte]])
      if ((x -= p) < 0) {
        quien = k;
        break;
      }
  }
  const mujer = quien === "obrero" ? q() < 0.04 : q() < 0.5,
    frio = entra((21 - grados) / 9, 0, 1),
    calor = entra((grados - 21) / 10, 0, 1),
    abrigo = q() < frio,
    corta = !abrigo && q() < entra((grados - 14) / 8, 0.05, 1);
  const r = {
    quien: quien || "adulto",
    mujer,
    talla: (mujer ? 0.92 : 0.98) + entre(-0.05, 0.055),
    ancho: (mujer ? 0.93 : 1) + entre(-0.03, 0.05),
    piel: una(PIEL),
    pelo: una(PELO),
    largo: mujer,
    arriba: una(abrigo ? ABRIGO : ARRIBA),
    abajo: una(JEAN),
    cosas: una(COSAS),
    tela: una(PARAGUAS),
    colorGorro: una(COSAS),
    abrigo,
    corta,
    short: false,
    pollera: false,
    gorra: false,
    gorro: "nada",
    mochila: false,
    bolsa: q() < 0.17,
    paraguas: lluvia > 0.12 && q() < 0.7,
    cartera: false,
    baston: false,
    top: abrigo ? "campera" : corta ? "remera" : una(["buzo", "camisa", "buzo", "campera"]),
    bajo: "jean",
    calzado: "zapatilla",
    colorZapato: una(ZAPATILLA),
    estampa: 0,
    cara: mujer ? 2 : 0,
    // Contextura: la mayoría en el medio, con flacos y rellenos.
    cuerpo: (mujer ? 4 : 0) + Math.min(1.98, 0.35 + 0.75 * (q() + q())),
    peinado: mujer ? una(["largo", "largo", "cola", "cola", "melena", "rodete"]) : una(["corto", "corto", "corto", "medio", "rapado"]),
  };
  if (!corta && !abrigo && r.top === "campera") r.arriba = una(ABRIGO);
  if (r.top === "camisa") r.arriba = una(CAMISA);
  const e = q();
  if (r.top === "remera") r.estampa = e < 0.62 ? 0 : e < 0.78 ? 1 : e < 0.9 ? 4 : 3;
  else if (r.top === "camisa") r.estampa = e < 0.55 ? 0 : e < 0.85 ? 2 : 1;
  else if (r.top === "buzo") r.estampa = e < 0.8 ? 0 : e < 0.92 ? 4 : 1;
  if (r.estampa === 3) (r.arriba = 0xe8ecef), (r.tela = una([0x6fa6d6, 0x6fa6d6, 0x8c2f2b, 0x2d3d57, 0x2f5d50])); // bastones, como las de fútbol
  if (corta && q() < 0.55 * calor + 0.05) {
    if (mujer && q() < 0.45) (r.pollera = true), (r.bajo = q() < 0.4 ? "larga" : "pollera"), (r.abajo = una(ARRIBA));
    else (r.short = true), (r.abajo = una([...JEAN, ...VESTIR]));
  } else if (mujer && q() < 0.42) (r.bajo = "calza"), (r.abajo = una([0x1b1c20, 0x1b1c20, 0x2d3648, 0x4a4640, 0x3a2f3a]));
  else if (q() < 0.3) (r.bajo = "vestir"), (r.abajo = una(VESTIR));
  if (mujer) {
    if (r.top === "remera" && q() < 0.3 + 0.4 * calor) (r.top = "musculosa"), (r.estampa = 0);
    if (r.pollera || q() < 0.2) (r.calzado = "chatita"), (r.colorZapato = una(ZAPATO));
    r.cartera = q() < 0.42;
  }
  r.mochila = !r.cartera && q() < 0.24;
  if (q() < (grados < 9 ? 0.45 : grados > 24 ? 0.14 : 0.07)) r.gorro = grados < 9 ? "lana" : "gorra";

  if (r.quien === "mayor") {
    r.cuerpo = (mujer ? 6 : 2) + entre(0.45, 1);
    r.cara = mujer ? 3 : 1;
    r.pelo = una(CANAS);
    r.peinado = mujer ? una(["melena", "rodete", "melena"]) : una(["corto", "pelado", "rapado"]);
    r.talla -= 0.035;
    r.short = false;
    if (!abrigo) r.top = corta ? "remera" : una(["camisa", "buzo", "camisa"]);
    if (r.top !== "camisa") r.estampa = 0;
    else r.arriba = una(CAMISA);
    if (!r.pollera) (r.bajo = "vestir"), (r.abajo = una(VESTIR));
    r.calzado = mujer ? "chatita" : "zapato";
    r.colorZapato = una(ZAPATO);
    r.mochila = false;
    r.gorro = !mujer && q() < (campo ? 0.6 : 0.28) ? "boina" : "nada";
    r.colorGorro = una([0x1c1c20, 0x3b352d, 0x4a4640]);
    r.baston = q() < 0.2 && !r.paraguas;
    r.bolsa = !r.baston && q() < 0.35;
  } else if (r.quien === "chico") {
    // De 6 a 12 años.
    r.cuerpo = mujer ? 9 : 8;
    r.cara = 2;
    r.talla = entre(0.68, 0.85);
    r.ancho = 1;
    r.bolsa = r.paraguas = r.cartera = false;
    r.pollera = mujer && corta && q() < 0.3;
    r.bajo = r.pollera ? "pollera" : "jean";
    r.short = !r.pollera && corta && q() < 0.3 + 0.5 * calor;
    r.top = abrigo ? "campera" : corta ? "remera" : "buzo";
    r.peinado = mujer ? una(["cola", "cola", "largo", "rodete"]) : una(["corto", "medio"]);
    r.calzado = "zapatilla";
    r.mochila = q() < 0.2;
    if (escuela) {
      // De guardapolvo, con la mochila.
      Object.assign(r, { top: "guardapolvo", arriba: 0xe9ebe8, corta: false, abrigo: false, short: false, pollera: false, bajo: "jean", estampa: 0, mochila: true, gorro: "nada" });
      r.cosas = una([0x7a2f2c, 0x2d3d57, 0x9a4d7a, 0x3c6e57, 0x3f6fb0]);
    }
  } else if (r.quien === "oficina") {
    r.top = grados > 27 ? "camisa" : mujer ? una(["camisa", "saco", "camisa"]) : una(["saco", "camisa", "saco"]);
    r.corta = r.short = r.abrigo = false;
    r.estampa = r.top === "camisa" && q() < 0.3 ? 1 : 0;
    r.arriba = una(r.top === "saco" ? SACO : CAMISA);
    r.pollera = mujer && q() < 0.35;
    r.bajo = r.pollera ? "pollera" : "vestir";
    r.abajo = r.top === "saco" ? r.arriba : una(VESTIR);
    r.calzado = mujer ? "chatita" : "zapato";
    r.colorZapato = una(ZAPATO);
    r.gorro = "nada";
    r.mochila = !r.cartera && q() < 0.4;
    r.bolsa = false;
  } else if (r.quien === "obrero") {
    // El mameluco de jardinero; o pantalón de trabajo, remera o camisa, borceguíes y casco o gorra.
    const mameluco = q() < 0.35;
    r.top = mameluco ? "mameluco" : corta ? "remera" : una(["camisa", "buzo"]);
    r.corta = mameluco || corta;
    r.abrigo = r.short = r.pollera = false;
    r.bajo = mameluco ? "mameluco" : "vestir";
    r.abajo = una(OBRA);
    r.arriba = mameluco ? una([0xd9d6cc, 0x90a0a8, 0x5a5f66]) : una(OBRA);
    r.estampa = 0;
    r.calzado = "bota";
    r.colorZapato = una([0x3a2c20, 0x4b3826, 0x1b1614]);
    r.gorro = q() < 0.28 ? "casco" : q() < 0.5 ? "gorra" : "nada";
    r.colorGorro = r.gorro === "casco" ? una([0xe3b81f, 0xe9e6dc, 0x2f64a8]) : una(COSAS);
    r.mochila = q() < 0.35;
    r.cartera = false;
  } else if (r.quien === "deporte") {
    r.top = grados < 13 ? "buzo" : mujer ? "musculosa" : "remera";
    r.corta = grados >= 13;
    r.abrigo = r.pollera = false;
    r.short = !mujer && grados > 12;
    r.bajo = mujer ? "calza" : "vestir";
    r.abajo = una([0x1b1c20, 0x2d3648, 0x33343a]);
    r.arriba = una([0xd9482f, 0x2f7fb8, 0xe4e23c, 0x26262a, 0xe8e6df, 0x9a4d7a]);
    r.calzado = "zapatilla";
    r.bolsa = r.mochila = r.cartera = r.paraguas = false;
    r.estampa = 0;
    r.cuerpo = (mujer ? 4 : 0) + entre(0, 0.9);
    if (mujer) r.peinado = "cola";
  }
  if (r.paraguas) r.baston = r.bolsa = false;
  return r;
}
