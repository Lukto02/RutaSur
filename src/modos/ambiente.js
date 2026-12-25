// El ambiente de las picadas (picadas.js): quiénes son los que te buscan, con qué auto y cómo corren; el respeto que se juega en cada una, las
// revanchas y el historial. Se guarda en el navegador. No depende de three ni de la pantalla (picadas-panel.js la dibuja).
//
// Lo que se juega es respeto y no plata: en el juego nada cuesta plata (vida.js). Perder saca la mitad de lo que suma ganar, así que
// conviene correr; y contra uno al que ya le ganaste varias veces seguidas vale cada vez menos.
const { max, min, round, floor } = Math;

/** Lo que hace falta para cada escalón: [respeto, cómo te dicen]. Con cada uno aparecen rivales más bravos (`desde`). */
export const RANGOS = [
  [0, "Nadie te conoce"],
  [40, "Te junan en la esquina"],
  [120, "Te hiciste un nombre"],
  [260, "Pesado"],
  [450, "Dueño de la noche"],
];

/**
 * Los rivales. auto: el modelo (el mismo del garaje, models.js); tipo: el de city.js; armado: de cuál a cuál de ARMADOS puede tener; juega: el
 * respeto en juego; desde: el escalón en que aparece. Cómo corre: reac, lo que tarda en largar (s, de - a); duerme, patina, tarde, falsa: qué tan
 * seguido se queda dormido, le patinan las gomas, erra un cambio o larga antes del verde (0 a 1); mano: qué tan a fondo lo lleva.
 */
export const RIVALES = [
  { id: "rulo", nombre: "Rulo", auto: "ka", tipo: "hatch", color: 0xffc400, armado: [0, 5], juega: 10, desde: 0, reac: [0.15, 0.3], duerme: 0, patina: 0.2, tarde: 0.12, falsa: 0.22, mano: [0.95, 0.99], como: "Ansioso: larga con el amarillo de la otra calle",
    dice: { reto: ["¿Vamos o vamos?", "Dale que se pone en verde"], gana: ["¡Te comí en la largada!", "¿Viste cómo salió?"], pierde: ["Se me ahogó, no vale", "Me apuré, che"], revancha: ["Ahora sí, ahora sí", "Esta vez espero el verde"] } },
  { id: "colo", nombre: "el Colo", auto: "gol", tipo: "hatch", color: 0xe8380d, armado: [0, 5], juega: 10, desde: 0, reac: [0.3, 0.55], duerme: 0.2, patina: 0.1, tarde: 0.1, falsa: 0, mano: [0.97, 1], como: "Habla tanto que se duerme en la largada",
    dice: { reto: ["Te doy dos autos y te gano igual", "Este Gol no lo pasó nadie"], gana: ["¿No te lo dije?", "Contáselo a tus amigos"], pierde: ["Venía con el tanque lleno", "Le tengo que cambiar las bujías"], revancha: ["La otra vez te dejé", "Sin excusas, dale"] } },
  { id: "marta", nombre: "Marta", auto: "r12", tipo: "old", color: 0x00a651, armado: [0, 4], juega: 12, desde: 0, reac: [0.16, 0.26], duerme: 0, patina: 0.04, tarde: 0.06, falsa: 0, mano: [0.96, 0.99], como: "Sale como nadie; lo que falta es motor",
    dice: { reto: ["Con el doce de mi viejo te alcanza", "Largá bien porque no me ves más"], gana: ["El doce no se mancha", "Aprendé a largar, nene"], pierde: ["Arriba te estiraste, bien ahí", "Me faltó una marcha"], revancha: ["Le puse otro carburador", "Dame otra, que largaste de suerte"] } },
  { id: "tano", nombre: "el Tano", auto: "uno", tipo: "hatch", color: 0x0b57e0, armado: [1, 6], juega: 20, desde: 1, reac: [0.2, 0.34], duerme: 0.04, patina: 0.05, tarde: 0, falsa: 0, mano: [0.98, 1], como: "Mecánico: no erra un cambio",
    dice: { reto: ["Lo armé yo, tornillo por tornillo", "¿Escuchás cómo suena?"], gana: ["Traelo al taller, que te lo miro", "Es la puesta a punto, pibe"], pierde: ["Andá, ¿quién te lo prepara?", "Mañana lo abro de nuevo"], revancha: ["Le cambié la leva", "Hoy está más frío, anda mejor"] } },
  { id: "flaca", nombre: "la Flaca", auto: "p208", tipo: "hatch", color: 0x6a1fb0, armado: [1, 6], juega: 20, desde: 1, reac: [0.13, 0.22], duerme: 0, patina: 0.12, tarde: 0.05, falsa: 0.05, mano: [0.97, 1], como: "Reflejos: con el verde ya se fue",
    dice: { reto: ["¿Sabés cuánto dura este amarillo?", "Miralo al semáforo, no a mí"], gana: ["Tarde, corazón", "Pestañeaste"], pierde: ["Bien largado", "Me ganaste limpio"], revancha: ["No pestañees de nuevo", "Me debo una"] } },
  { id: "pelado", nombre: "el Pelado", auto: "corolla", tipo: "sedan", color: 0x2b2f36, armado: [1, 6], juega: 20, desde: 1, reac: [0.24, 0.32], duerme: 0, patina: 0.02, tarde: 0.02, falsa: 0, mano: [0.975, 0.985], como: "Siempre igual: gana el día que vos fallás",
    dice: { reto: ["Sin apuro. Con el verde", "Una sola y me voy a dormir"], gana: ["Prolijito", "No hay que hacer nada raro"], pierde: ["Hoy me tocó a mí", "Anduviste derecho"], revancha: ["Otra. Igual que la anterior", "Vamos de nuevo, tranquilo"] } },
  { id: "turco", nombre: "el Turco", auto: "gol", tipo: "hatch", color: 0xe4007c, armado: [3, 7], juega: 35, desde: 2, reac: [0.18, 0.32], duerme: 0, patina: 0.45, tarde: 0.12, falsa: 0.06, mano: [0.99, 1], como: "Tiene más motor que gomas: si le agarran, chau",
    dice: { reto: ["Correte que levanta tierra", "¿Tenés seguro contra terceros?"], gana: ["Y eso que patinó", "Ni en segunda agarra, mirá"], pierde: ["Me quedé quemando goma", "Le falta peso atrás"], revancha: ["Le puse las blandas", "Ahora agarra, vas a ver"] } },
  { id: "vasco", nombre: "el Vasco", auto: "r12", tipo: "old", color: 0xe9ebec, armado: [3, 7], juega: 50, desde: 2, reac: [0.2, 0.36], duerme: 0.06, patina: 0.1, tarde: 0.1, falsa: 0, mano: [0.98, 1], como: "Juega fuerte: con él se gana o se pierde más",
    dice: { reto: ["Doble o nada, como siempre", "No corro por monedas"], gana: ["Pagá", "Así se aprende"], pierde: ["Tomá, te lo ganaste", "Pago y me callo"], revancha: ["Vamos por todo", "Hoy recupero"] } },
  { id: "gringa", nombre: "la Gringa", auto: "corolla", tipo: "sedan", color: 0xffffff, armado: [4, 7], juega: 60, desde: 3, reac: [0.13, 0.19], duerme: 0, patina: 0, tarde: 0, falsa: 0, mano: [0.99, 1], como: "Hace años que no pierde",
    dice: { reto: ["Me hablaron de vos", "A ver si es cierto lo que dicen"], gana: ["Volvé cuando estés listo", "Me habían dicho otra cosa"], pierde: ["Por fin alguien", "Esta te la llevás. La noche es tuya"], revancha: ["Dos veces no me gana nadie", "La anterior la estuve pensando"] } },
];
const DE = new Map(RIVALES.map((r) => [r.id, r]));
export const rivalDe = (id) => DE.get(id);
const LARGO = 40, // cuántas picadas guarda el historial
  CLAVE = "picadas:ambiente";

const entero = (x, a = 0, b = 1e6) => (Number.isFinite(x) ? min(b, max(a, round(x))) : a);

export class Ambiente {
  constructor(storage = null) {
    this.storage = storage;
    this.leer();
  }
  leer() {
    let m = null;
    try {
      m = JSON.parse(this.storage?.getItem(CLAVE));
    } catch {}
    this.respeto = entero(m?.respeto);
    this.tope = max(this.respeto, entero(m?.tope));
    this.de = {};
    for (const r of RIVALES) {
      const q = m?.de?.[r.id];
      if (q && typeof q === "object") this.de[r.id] = { g: entero(q.g), p: entero(q.p), racha: entero(q.racha, -99, 99), mejor: Number.isFinite(q.mejor) ? q.mejor : null };
    }
    this.historial = Array.isArray(m?.historial) ? m.historial.filter((h) => h && DE.has(h.r) && Number.isFinite(h.pts)).slice(-LARGO) : [];
  }
  guardar() {
    try {
      this.storage?.setItem(CLAVE, JSON.stringify({ respeto: this.respeto, tope: this.tope, de: this.de, historial: this.historial }));
    } catch {}
  }
  borrar() {
    Object.assign(this, { respeto: 0, tope: 0, de: {}, historial: [] });
    this.guardar();
  }
  /** El escalón de `puntos`: { n, nombre, desde, falta (para el que sigue, o 0), sigue }. */
  rango(puntos = this.respeto) {
    const n = RANGOS.findLastIndex(([p]) => puntos >= p),
      s = RANGOS[n + 1];
    return { n, nombre: RANGOS[n][1], desde: RANGOS[n][0], falta: s ? s[0] - puntos : 0, sigue: s?.[1] || "", hasta: s?.[0] ?? RANGOS[n][0] };
  }
  /** Ya te buscaron alguna vez, o están a tu altura. El que apareció no se va aunque pierdas respeto. */
  abierto(r) {
    return this.rango(this.tope).n >= r.desde;
  }
  cuenta(id) {
    return this.de[id] || { g: 0, p: 0, racha: 0, mejor: null };
  }
  /** Quiere revancha: la última la ganaste vos (o te la debés: la perdiste). "el", "yo" o "". */
  debe(id) {
    const u = this.historial.findLast((h) => h.r === id && h.res !== "nula");
    return !u ? "" : u.res === "gano" ? "el" : "yo";
  }
  /** Cuánto respeto se juega con este rival: más en la revancha, menos si ya lo tenés de hijo. */
  enJuego(id) {
    const r = DE.get(id),
      racha = this.cuenta(id).racha,
      k = racha >= 3 ? max(0.3, 1 - 0.2 * (racha - 2)) : this.debe(id) ? 1.5 : 1;
    return max(3, round(r.juega * k));
  }
  /**
   * Quién te busca. puede(r): si con su auto queda parejo con el tuyo (casi 0: no, 1: justo). Más seguido el que quedó con ganas de revancha; no el mismo de
   * recién si hay otro.
   */
  elegir(azar, puede = () => 1) {
    const ultimo = this.historial.at(-1)?.r,
      l = RIVALES.filter((r) => this.abierto(r)).map((r) => [r, max(1e-6, puede(r)) * (this.debe(r.id) ? 1.8 : 1) * (this.cuenta(r.id).racha >= 3 ? 0.5 : 1) * (r.id === ultimo ? 0.25 : 1) * (1 + 0.35 * r.desde)]);
    let x = azar * l.reduce((a, [, p]) => a + p, 0);
    for (const [r, p] of l) if ((x -= p) <= 0) return r;
    return l.at(-1)[0];
  }
  /** Una frase del rival: que: "reto", "gana", "pierde" o "revancha". */
  dice(id, que, azar) {
    const l = DE.get(id)?.dice[que];
    return l ? l[floor(azar * l.length) % l.length] : "";
  }
  /**
   * Anota una picada. res: "gano", "perdio", "falsa" (largaste antes) o "nula". Devuelve { pts, antes, rango, subio, aparecen (rivales nuevos) }.
   * vale: lo que se jugaba (enJuego, tomado antes de largar).
   */
  anota({ id, res, vale = this.enJuego(id), D = 0, yo = null, el = null, donde = "", auto = "", cuando = Date.now() }) {
    const antes = this.rango().n,
      abiertos = new Set(RIVALES.filter((r) => this.abierto(r))),
      pts = res === "gano" ? vale : res === "nula" ? 0 : -min(this.respeto, round(vale / 2)) || 0,
      q = (this.de[id] ||= { g: 0, p: 0, racha: 0, mejor: null });
    this.respeto = max(0, this.respeto + pts);
    this.tope = max(this.tope, this.respeto);
    if (res === "gano") {
      q.g++;
      q.racha = max(0, q.racha) + 1;
      if (yo && el && (q.mejor === null || el - yo > q.mejor)) q.mejor = +(el - yo).toFixed(3);
    } else if (res !== "nula") {
      q.p++;
      q.racha = min(0, q.racha) - 1;
    }
    this.historial.push({ r: id, res, pts, D: round(D), yo: yo && +yo.toFixed(3), el: el && +el.toFixed(3), donde: String(donde).slice(0, 48), auto, t: cuando });
    if (this.historial.length > LARGO) this.historial.splice(0, this.historial.length - LARGO);
    this.guardar();
    const n = this.rango().n;
    return { pts, antes, rango: n, subio: n > antes, aparecen: RIVALES.filter((r) => this.abierto(r) && !abiertos.has(r)) };
  }
  /** Ganadas y perdidas, y a cuántos les ganaste. */
  get total() {
    let g = 0,
      p = 0,
      a = 0;
    for (const r of RIVALES) {
      const q = this.cuenta(r.id);
      g += q.g;
      p += q.p;
      a += q.g > 0;
    }
    return { g, p, a, de: RIVALES.length };
  }
}
