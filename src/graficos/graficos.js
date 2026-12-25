// Calidad gráfica: los perfiles, las opciones sueltas, lo que se guarda y la automática. Sin three.js: main.js toma
// los números de `ajustes` y los aplica; graficos-panel.js arma la pantalla. Pruebas en graficos.test.js.
//
// `alta` y `baja` son las dos calidades de antes (?calidad=alta|baja): las usan todas las comparaciones de survey/ y
// no se cambian. Los pesos salen de medir de a una cosa (README, "Perfiles gráficos").

/** Nombre, valores [valor, etiqueta] y cuánto pesa cada opción. El orden es el de la pantalla. */
export const OPCIONES = {
  escala: {
    nombre: "Resolución",
    valores: [[0.5, "50 %"], [0.6, "60 %"], [0.75, "75 %"], [0.87, "87 %"], [1, "100 %"], [2, "Máxima"]],
    pesa: "Pesa mucho en una placa integrada: a 60 %, un quinto menos de trabajo; en Máxima, un 40 % más.",
  },
  sombras: {
    nombre: "Sombras",
    valores: [[0, "Apagadas"], [1, "Bajas"], [2, "Medias"], [3, "Altas"], [4, "Ultra"]],
    pesa: "Pesa bastante: vuelven a dibujar casi todo.",
  },
  distancia: {
    nombre: "Distancia de dibujo",
    valores: [[340, "340 m"], [560, "560 m"], [800, "800 m"], [1100, "1100 m"], [1700, "1700 m"]],
    pesa: "Lo que más pesa en pueblos y ciudad: con 340 m se dibuja la mitad de cosas.",
  },
  detalles: {
    nombre: "Vegetación y detalles",
    valores: [[0, "Mínimos"], [1, "Pocos"], [2, "Normales"], [3, "Muchos"]],
    pesa: "Pesa poco: hasta dónde se ven pastos, postes, motos y árboles completos.",
  },
  transito: {
    nombre: "Tránsito",
    valores: [[8, "Muy poco"], [20, "Poco"], [30, "Medio"], [42, "Normal"], [60, "Mucho"]],
    pesa: "Pesa poco. Es el tope: donde hay pocos autos no cambia.",
  },
  gente: {
    nombre: "Gente",
    valores: [[0, "Nadie"], [30, "Poca"], [45, "Media"], [60, "Normal"], [90, "Mucha"]],
    pesa: "Casi no pesa.",
  },
  suavizado: {
    nombre: "Suavizado de bordes",
    valores: [[0, "No"], [2, "×2"], [4, "×4"], [8, "×8"]],
    pesa: "Pesa: sin suavizado, un 15 % menos de placa; en ×8, un 10 % más.",
  },
  oclusion: {
    nombre: "Oclusión ambiental",
    valores: [[0, "No"], [1, "Normal"], [2, "Fina"]],
    pesa: "Casi no pesa. Oscurece los rincones y lo que apoya en el piso.",
  },
  resplandor: {
    nombre: "Resplandor",
    valores: [[0, "No"], [1, "Sí"]],
    pesa: "Casi no pesa. Se nota de noche.",
  },
  reflejos: {
    nombre: "Reflejos en lo mojado",
    valores: [[0, "No"], [1, "Sí"]],
    pesa: "Casi no pesa, y sólo con lluvia.",
  },
  luces: {
    nombre: "Luces de noche",
    valores: [[0, "Pocas"], [1, "Normales"], [2, "Con sombra de los faros"]],
    pesa: "De noche: Pocas, un 10 % menos de placa.",
  },
  efectos: {
    nombre: "Efectos de cine",
    valores: [[0, "No"], [1, "Sí"]],
    pesa: "Pesa mucho: luz, reflejos y materiales de otra calidad. Para una placa dedicada.",
  },
};
const COMO = Object.keys(OPCIONES),
  fila = (...v) => ({ ...Object.fromEntries(COMO.map((k, i) => [k, v[i]])), desenfoque: v[COMO.length] });
/** `desenfoque`: si el perfil lo permite; la fuerza es gusto de cada uno y no la cambia el perfil. */
export const PERFILES = {
  //            escala sombras dist det trán gente suav ocl resp refl luces efectos desenfoque
  muybaja: fila(0.6, 0, 340, 0, 8, 0, 0, 0, 0, 0, 0, 0, false),
  baja: fila(0.87, 1, 560, 2, 20, 30, 4, 0, 0, 0, 1, 0, false),
  media: fila(1, 2, 800, 2, 30, 45, 2, 0, 1, 0, 2, 0, false),
  alta: fila(1, 3, 1100, 2, 42, 60, 4, 1, 1, 1, 2, 0, true),
  ultra: fila(2, 4, 1700, 3, 60, 90, 8, 2, 1, 1, 2, 1, true),
};
export const NOMBRES = {
  auto: ["Automática", "Empieza en alta y ajusta sola la resolución y el perfil según cómo ande esta PC."],
  muybaja: ["Muy baja", "Para PC modestas: sin sombras ni efectos, poca distancia y menos resolución."],
  baja: ["Baja", "Sombras simples y sin efectos de imagen."],
  media: ["Media", "Resolución completa y resplandor, con sombras y distancia intermedias."],
  alta: ["Alta", "Como está pensado el juego."],
  ultra: ["Ultra", "La mejor imagen, sin cuidar los cuadros por segundo. Pide una placa dedicada."],
  personalizada: ["Personalizada", "Con las opciones que elegiste abajo."],
};
export const LIMITES = [0, 30, 60, 120];
const NIVELES = ["alta", "media", "baja", "muybaja"];

const propio = (o, k) => typeof k === "string" && Object.hasOwn(o, k);
function sana(op, base) {
  const out = { ...base };
  if (!op || typeof op !== "object") return out;
  for (const k of COMO) if (OPCIONES[k].valores.some(([v]) => v === op[k])) out[k] = op[k];
  if (typeof op.desenfoque === "boolean") out.desenfoque = op.desenfoque;
  return out;
}
/** Lo guardado (texto de localStorage o null) → estado completo. Cualquier cosa rara vuelve a lo normal, de a un campo. */
export function leer(texto) {
  let d = null;
  try {
    d = JSON.parse(texto);
  } catch {}
  if (!d || typeof d !== "object") d = {};
  const perfil = propio(NOMBRES, d.perfil) ? d.perfil : "auto";
  return {
    perfil,
    // null: todavía no eligió ninguna suelta.
    opciones: d.opciones && typeof d.opciones === "object" ? sana(d.opciones, PERFILES.alta) : null,
    nivel: NIVELES.includes(d.nivel) ? d.nivel : "alta",
    limite: LIMITES.includes(d.limite) ? d.limite : 0,
    fps: d.fps === true,
  };
}

/** Píxeles por píxel de CSS. Hasta 0,87, de la ventana (como la baja de siempre); 1 es la pantalla con tope de 1,5; 2, la pantalla entera y nunca menos de 1,5. */
export function escalaDe(v, dpr = 1) {
  const d = dpr > 0 ? dpr : 1;
  return v >= 2 ? Math.min(3, Math.max(d, 1.5)) : v >= 1 ? Math.min(d, 1.5) : v;
}
// Lado del mapa de cada cascada y hasta dónde llega la lejana (m); cada cuánto se redibuja: metros, coseno del giro y si también
// por tiempo (lo que se mueve lejos). `copa`: la sombra de los árboles sale de sus tarjetas de lejos (foliage.js).
const SOMBRAS = [
  { mapa: 512, lejos: 60, cada: 5, giro: 0.993, tiempo: false, copa: true },
  { mapa: 1024, lejos: 170, cada: 5, giro: 0.993, tiempo: false, copa: true },
  { mapa: 1536, lejos: 230, cada: 4, giro: 0.997, tiempo: true, copa: true },
  { mapa: 2048, lejos: 300, cada: 3, giro: 0.9985, tiempo: true },
  { mapa: 4096, lejos: 520, cada: 2, giro: 0.9992, tiempo: true },
];
/** Lo que usa el motor. `fuerza`: la del desenfoque (0 a 1); `fijo`: el perfil vino en la dirección, para comparar con lo de antes. */
export function ajustes(op, { dpr = 1, fuerza = 0, factor = 1, fijo = false } = {}) {
  const S = SOMBRAS[op.sombras],
    // Sin ningún efecto se dibuja derecho a la pantalla: sin los pases ni los destinos de post.js.
    directo = !op.efectos && !op.oclusion && !op.resplandor && !op.reflejos && !(op.desenfoque && fuerza > 0);
  return {
    directo,
    escala: +(escalaDe(op.escala, dpr) * factor).toFixed(3),
    sol: op.sombras > 0,
    sombra: S,
    limite: op.distancia,
    // La niebla tapa donde termina el dibujo. 0,0016 a 560 m y 0,0009 a 1100 son las de siempre.
    niebla: { 340: 0.0034, 560: 0.0016, 800: 0.0012, 1100: 0.0009, 1700: 0.00075 }[op.distancia],
    // Hasta dónde hay relieve de verdad más allá de las teselas (lod.js), en metros; 0, la malla corta y las sierras pintadas de horizon.js.
    lejos: { 1700: 25000 }[op.distancia] || 0,
    detalle: DETALLE[op.detalles],
    // Por cuánto se multiplica la distancia para cortar también las calles y lo de la ruta (World.cullDeep). 0: no se cortan.
    // En 1100 se verían desaparecer; en la baja de la dirección (?calidad=baja) tampoco, para comparar con las capturas viejas.
    hondo: { 340: 1.25, 560: fijo ? 0 : 1.5, 800: 1.35 }[op.distancia] || 0,
    transito: op.transito,
    gente: op.gente,
    suavizado: op.suavizado,
    oclusion: op.oclusion,
    resplandor: !!op.resplandor,
    reflejos: !!op.reflejos,
    desenfoque: op.desenfoque ? fuerza : 0,
    faroSombra: op.luces > 1,
    // Lo que sólo tiene Ultra (cine.js).
    cine: op.efectos > 0,
    // Las luces de verdad de la noche (el rebote de las luminarias) cuestan en cada píxel aunque sea de día y estén en cero.
    rebote: op.luces > 0,
    lamparas: op.luces ? 24 : 8,
    faros: op.luces ? 8 : 3,
  };
}
/** Lo que obliga a compilar otra vez los materiales: el destino del dibujo y qué luces hacen sombra. */
export const clave = (g) => [g.directo, g.sol, g.faroSombra, g.rebote, g.cine].map(Number).join("");

// Hasta dónde se dibuja cada cosa. `arbol`: metros al centro de la celda de 256 m con el árbol completo (después, dos planos);
// `chico`: por cuánto se multiplica el alcance propio de pastos, postes y alambres; `barrio`: veredas, cercos y estacionados;
// `frentes`: el relieve de los frentes; `autos`: el modelo de los estacionados (después, una caja; undefined, el de models.js); `motos`.
const DETALLE = [
  { arbol: 200, chico: 0.4, barrio: 190, frentes: 60, autos: 60, motos: 25 },
  { arbol: 270, chico: 0.7, barrio: 260, frentes: 110, autos: 70, motos: 50 },
  { arbol: 380, chico: 1, barrio: 330, frentes: 168, autos: undefined, motos: 90 },
  { arbol: 620, chico: 1.8, barrio: 330, frentes: 168, autos: 90, motos: 140 },
];
/** Lo que leen world.js, barrio.js y suburb.js al recortar. Lo cambia main.js. */
export const dibujo = { ...DETALLE[2], hondo: 0, v: 0 }; // v: sube con cada cambio
/** Radio de las casas según la distancia de dibujo (World.cull). */
export const radioCasas = (limite) => (limite > 1600 ? 1700 : limite > 1100 ? 1250 : limite < 400 ? 260 : limite < 600 ? 465 : 680);

/** Reparte los cuadros para no pasar de `tope` por segundo (0: sin tope), sin que un cuadro atrasado se cobre después. */
export class Ritmo {
  proximo = 0;
  toca(now, tope) {
    if (!tope) return true;
    // Medio milisegundo de margen: la pantalla no avisa justo.
    if (now < this.proximo - 0.5) return false;
    const paso = 1000 / tope;
    this.proximo = Math.max(this.proximo + paso, now + paso * 0.5);
    return true;
  }
}

/**
 * La automática. Recibe ventanas de cuadros (el del 20 % más rápido, ms) y devuelve { nivel, factor } cuando hay que cambiar.
 * Con cuadros lentos primero baja la resolución, que se cambia al instante; si no mejora, lo que falta es procesador: la devuelve y
 * baja de perfil. Si sobra un rato largo, sube de a un paso; un paso que no aguantó no se prueba de nuevo en la sesión.
 */
export class Automatica {
  static FACTORES = [1, 0.87, 0.75];
  constructor(nivel = "alta") {
    this.nivel = NIVELES.includes(nivel) ? nivel : "alta";
    this.factor = 1;
    this.lentas = this.buenas = 0;
    this.antes = null; // el cuadro de antes de bajar la resolución
    this.no = new Set();
  }
  get estado() {
    return { nivel: this.nivel, factor: this.factor };
  }
  pon(nivel, factor) {
    this.nivel = nivel;
    this.factor = factor;
    this.lentas = this.buenas = 0;
    return this.estado;
  }
  ventana(ms, limite = 0) {
    const F = Automatica.FACTORES,
      i = F.indexOf(this.factor),
      n = NIVELES.indexOf(this.nivel),
      lento = Math.max(1000 / 40, limite ? 1150 / limite : 0),
      bien = 1000 / (limite ? Math.min(56, limite * 0.95) : 56);
    if (ms > lento) {
      this.buenas = 0;
      if (++this.lentas < 2) return null;
      if (this.antes && ms > this.antes * 0.95) {
        // Con menos píxeles anda igual: es el procesador.
        this.antes = null;
        if (n < NIVELES.length - 1) return this.baja(n);
        return null;
      }
      if (i < F.length - 1) {
        this.no.add(this.nivel + F[i]);
        this.antes = ms;
        return this.pon(this.nivel, F[i + 1]);
      }
      this.antes = null;
      return n < NIVELES.length - 1 ? this.baja(n) : (this.lentas = 0, null);
    }
    this.lentas = 0;
    this.antes = null;
    if (ms >= bien) {
      this.buenas = 0;
      return null;
    }
    if (++this.buenas < 10) return null;
    this.buenas = 0;
    // Primero vuelve la resolución; después, el perfil de arriba.
    if (i > 0) return this.no.has(this.nivel + F[i - 1]) ? null : this.pon(this.nivel, F[i - 1]);
    return n > 0 && !this.no.has(NIVELES[n - 1]) ? this.pon(NIVELES[n - 1], 1) : null;
  }
  baja(n) {
    this.no.add(NIVELES[n]);
    return this.pon(NIVELES[n + 1], 1);
  }
}

/**
 * El estado de la calidad. url: el valor de ?calidad= (un perfil lo deja fijo y no se guarda hasta que se toque algo);
 * guarda: función que recibe el texto a guardar.
 */
export class Graficos {
  constructor({ url = null, texto = null, guarda = () => {} } = {}) {
    this.guarda = guarda;
    this.estado = leer(texto);
    // Las mediciones no heredan el límite ni el cartel de nadie.
    this.fijo = propio(PERFILES, url);
    if (this.fijo) this.estado = { ...leer(null), perfil: url, opciones: { ...PERFILES[url] } };
    this.fuerza = 0.6;
    this.automatica = new Automatica(this.estado.nivel);
  }
  get auto() {
    return this.estado.perfil === "auto";
  }
  /** Las opciones que valen ahora. */
  get opciones() {
    const { perfil, opciones } = this.estado;
    return perfil === "auto" ? PERFILES[this.automatica.nivel] : PERFILES[perfil] || opciones || PERFILES.alta;
  }
  ajustes(dpr) {
    return ajustes(this.opciones, { dpr, fuerza: this.fuerza, factor: this.auto ? this.automatica.factor : 1, fijo: this.fijo });
  }
  perfil(nombre) {
    if (!propio(NOMBRES, nombre)) return;
    this.fijo = false;
    // La personalizada arranca de lo que se está viendo la primera vez; después, de lo último que se eligió.
    if (nombre === "personalizada") this.estado.opciones ??= { ...this.opciones };
    this.estado.perfil = nombre;
    // Elegida a mano, la automática vuelve a probar desde arriba.
    if (nombre === "auto") this.automatica = new Automatica("alta");
    this.salva();
  }
  /** Una opción suelta: se parte de lo que se está viendo. */
  opcion(k, v) {
    const op = sana({ [k]: v }, this.opciones);
    if (op[k] !== v || !(k in op)) return;
    this.fijo = false;
    Object.assign(this.estado, { perfil: "personalizada", opciones: op });
    this.salva();
  }
  /** El límite y el cartel de cuadros no son del perfil. */
  general(k, v) {
    if (k === "limite" ? LIMITES.includes(v) : k === "fps" && typeof v === "boolean") {
      this.estado[k] = v;
      this.salva();
    }
  }
  /** Una ventana de cuadros en automática: true si cambió algo. */
  ventana(ms) {
    if (!this.auto || !this.automatica.ventana(ms, this.estado.limite)) return false;
    this.salva();
    return true;
  }
  salva() {
    if (this.auto) this.estado.nivel = this.automatica.nivel;
    this.guarda(JSON.stringify(this.estado));
  }
}
