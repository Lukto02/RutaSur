// Lo que se escucha de la radio policial durante una persecución (police.js la pide por `id`). Frases cortas, para leer manejando.
const AUTOS = { gol: "un Gol", p208: "un 208", r12: "un Renault 12", uno: "un Fiat Uno", corolla: "un Corolla", hilux: "una Hilux", p504: "un 504", furgon: "un furgón" };
const RUMBOS = ["al norte", "al este", "al sur", "al oeste"];

// {a}: el auto; {c}: la calle con "por", o para dónde va; {n}: el móvil.
const FRASES = {
  empieza: ["Móvil {n}: tengo {a} al palo {c}", "Base, móvil {n}: no para {a}, va {c}", "Móvil {n} a base: persigo {a} {c}"],
  sigue: ["Sigue {c}, no lo pierdo", "Va {c} y no afloja", "Dale que lo tengo, va {c}"],
  sube: ["Mandame otro móvil que solo no puedo", "Base, necesito apoyo, va {c}", "¿Quién anda cerca? Se nos va {c}"],
  todos: ["A todos los móviles: ciérrenle el paso", "Que vengan todos, este no para más"],
  apoyo: ["Móvil {n}: estoy cerca, voy para allá", "Móvil {n} en camino", "Aguantame que llego, móvil {n}"],
  corta: ["Yo le corto por la otra", "Móvil {n}: lo espero en la esquina", "Seguilo vos que yo le salgo adelante"],
  encierra: ["Cerralo, cerralo que afloja", "Me le pongo adelante, vos quedate atrás"],
  aparea: ["Me le pongo al lado", "¡Pará el auto, flaco!"],
  empuja: ["Le toco la cola a ver si para", "Ahí va, lo empujo"],
  aire: ["Dejale aire que se va a matar", "Aflojá un poco, no lo pierdas de vista", "Tranquilo, que solo se va a equivocar"],
  largo: ["¡Uh, me pasé! Pego la vuelta", "Seguí de largo, ya lo agarro", "Me comí la esquina, ahí vuelvo"],
  corte: ["Corte listo {c}, que venga", "Lo esperamos {c}, cruzamos los móviles"],
  pinches: ["Pinches puestos {c}, dejen pasar al resto"],
  pinchado: ["¡Le dimos a la goma! No llega lejos", "Pisó los pinches, ya es nuestro"],
  fuera: ["Móvil {n} afuera. Estoy bien, sigan ustedes", "Me quedé a pie, che. Todo bien", "Móvil {n}: necesito una grúa y un mate"],
  perdido: ["Se me fue. ¿Alguien lo ve?", "Lo perdí {c}", "No lo veo más, ¿para dónde agarró?"],
  busca: ["Revisen las calles de atrás", "Por acá no está. Seguí dando vueltas", "Fijate en la otra cuadra"],
  visto: ["¡Ahí está! Va {c}", "Lo tengo de nuevo, {c}"],
  perdiste: ["Nada, se nos escapó. Volvemos", "Listo, dejalo. Ya va a caer"],
  detenido: ["Lo tenemos. Tranquilo, bajá despacio", "Se terminó el paseo, flaco"],
};

/** El texto de una frase. azar: 0 a 1; no repite la última de cada tipo si hay otra. */
const ultima = new Map();
export function frase(id, { azar = Math.random(), auto = "", calle = "", h = 0, movil = 1 } = {}) {
  const l = FRASES[id];
  if (!l) return "";
  let i = Math.floor(azar * l.length) % l.length;
  if (l.length > 1 && ultima.get(id) === i) i = (i + 1) % l.length;
  ultima.set(id, i);
  const rumbo = RUMBOS[((Math.round(h / (Math.PI / 2)) % 4) + 4) % 4],
    texto = l[i].replace("{a}", AUTOS[auto] || "un auto").replace("{c}", calle ? "por " + calle : rumbo).replace("{n}", movil);
  // "Corte listo al norte" no dice nada.
  return calle || !/^(corte|pinches)$/.test(id) ? texto : texto.replace(" " + rumbo, "");
}
export const TIPOS = Object.keys(FRASES);
