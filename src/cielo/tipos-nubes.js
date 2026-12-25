// Qué nubes hay: cúmulos de buen tiempo, torres de verano, cirros, altocúmulos, lenticulares del viento de la cordillera o el cielo cerrado,
// según el lugar, el mes, la hora y el tiempo que hace. Sin three ni navegador: tipos-nubes.test.js. Lo dibuja nubes-volumen.js.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  smooth = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x)),
  lerp = (a, b, t) => a + (b - a) * t;
const azar = (i, j, k) => {
  const h = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
  return h - Math.floor(h);
};
/** Ruido parejo de 0 a 1 en (x, y): el cielo cambia de a poco al andar y con las horas, nunca de golpe. */
function vaiven(x, y, k) {
  const i = Math.floor(x), j = Math.floor(y), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j);
  return lerp(lerp(azar(i, j, k), azar(i + 1, j, k), u), lerp(azar(i, j + 1, k), azar(i + 1, j + 1, k), u), v);
}
/** Lo de siempre donde no hay tabla del clima (climaEn): templado, con el verano y la latitud. */
const templado = (lat, alto, mes, hora) => {
  const verano = Math.cos(((mes - 0.8) / 12) * 2 * Math.PI);
  return { temp: 27 + (lat + 25) * 0.45 + 6.5 * verano - 0.0065 * alto + 4 * Math.cos(((hora - 15) / 12) * Math.PI) - 3, humedad: 62 - 12 * verano, viento: 4, tormenta: 0.03 };
};

/**
 * aire: lo de climaEn (temp, humedad, viento, tormenta) o null. estado: el de weather.js (cloud, storm, rain, viento, fog, polvo, nieve).
 * Devuelve cumulo (cuánto cielo ocupan, 0 a 1), torre (0 chatos, 1 coliflores altas), base (m sobre el piso), cirro, borrego
 * (altocúmulos), lente (0 a 1) y manto (capa cerrada, 0 a 1).
 */
export function nubesDe({ lat, lon, alto = 0, mes, hora, aire = null, estado = {} }) {
  const a = aire || templado(lat, alto, mes, hora),
    { cloud = 0, storm = 0, viento = 0, polvo = 0, nieve = 0 } = estado,
    // El sol calienta el piso y las nubes crecen: nada a la mañana temprano, lo más a las 16, se deshacen al anochecer.
    dia = smooth(8.5, 14.5, hora) * (1 - smooth(18, 21.5, hora)),
    calor = smooth(9, 29, a.temp),
    humedo = smooth(28, 66, a.humedad),
    // Dos cambios lentos: por lugar (~150 km) y por hora (~3 h).
    capricho = (k) => vaiven(lat * 0.75 + k * 9.1, lon * 0.62 + hora / 3 + mes * 5.3, k),
    cierra = smooth(0.35, 0.9, cloud);
  // Al sur y en la montaña el chorro está más cerca: más nubes altas.
  const sur = smooth(-33, -42, lat),
    // Pegado a la cordillera, a sotavento, entre Mendoza y Santa Cruz.
    sotavento = smooth(-30, -34, lat) * smooth(-68.2, -70, lon + smooth(-36, -46, lat) * 0.8) * smooth(-75.5, -73.5, lon),
    ventoso = Math.max(smooth(3.5, 9, a.viento || 0), smooth(0.25, 0.6, viento));
  const cumulo = clamp((0.1 + 0.5 * dia * (0.35 + 0.65 * calor)) * (0.3 + 0.7 * humedo) * (0.55 + 0.9 * capricho(1)) + 0.05, 0, 0.62) * (1 - 0.6 * polvo),
    torre = clamp(dia * calor * humedo * (0.25 + 0.75 * capricho(2)) * (0.65 + 5 * (a.tormenta || 0)));
  return {
    // Nublado a medias: los mismos cúmulos, más y más juntos, hasta que se cierran.
    cumulo: lerp(cumulo, 0.8, smooth(0.05, 0.7, cloud)) * (1 - 0.75 * cierra * (1 - storm)),
    // Debajo de una tormenta se ven jirones bajos, no torres: la torre es la que tapa todo (y de lejos la dibuja clima-vista.js).
    torre: torre * (1 - cierra) + 0.25 * storm,
    // La altura a la que se condensa: 25 m por cada punto que falta para el aire saturado (125 m por grado entre la temperatura y el punto de rocío).
    base: lerp(clamp(25 * (100 - a.humedad) * (0.8 + 0.3 * calor), 650, 2600), 650, Math.max(cierra, storm)),
    cirro: clamp(smooth(0.42, 0.95, capricho(3)) * 0.9 + 0.25 * sur) * (1 - cierra) * (1 - 0.5 * polvo),
    borrego: smooth(0.7, 0.98, capricho(4)) * (1 - 0.5 * dia) * (1 - cierra),
    lente: sotavento * ventoso * smooth(0.12, 0.5, capricho(5) + 0.25 * ventoso) * (1 - cierra),
    manto: Math.max(cierra, 0.9 * nieve),
    negro: storm,
  };
}

/** De qué parte del mapa de nubes (metros) salen las de un lugar: sin esto toda la Patagonia tenía la misma nube en el mismo lugar del cielo. */
export function origenNubes(lat, lon) {
  const a = Math.round(lat * 4), b = Math.round(lon * 4), h = (k) => { const x = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return x - Math.floor(x); };
  return [h(1) * 200000, h(2) * 200000];
}
