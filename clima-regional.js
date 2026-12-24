// Qué tiempo hace en cada lugar del país según el mes y la hora: niebla de mañana en la costa y el litoral, tormentas de verano en
// la pampa y el norte, viento en la Patagonia, zonda en Cuyo, nieve en la cordillera. Sale de observaciones públicas resumidas en
// public/clima.json (survey/clima-datos.mjs). Sin nada del navegador salvo la descarga: clima-regional.test.js.
// weather.js elige con estos pesos qué tiempo viene; clima-vista.js lo dibuja.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  smooth = (a, b, x) => ((x = clamp((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x));

let tabla = null;
/** La tabla ya leída: { campos, lugares: { nombre: { en: [lat, lon, alto], m: [mes][bloque * campos] } } }. */
export function ponerTabla(t) {
  tabla = t && { campos: t.campos, lugares: Object.values(t.lugares) };
}
export const hayTabla = () => !!tabla;
export function cargarClima(url = "/clima.json") {
  return fetch(url)
    .then((r) => (r.ok ? r.json() : null))
    .then(ponerTabla)
    .catch(() => {}); // sin la tabla queda el clima de siempre
}

/**
 * El clima habitual de un punto: fracciones de 0 a 1 (nublado, llovizna, lluvia, tormenta, niebla, nieve, polvo, ventoso), viento
 * medio (m/s), rumbo (de dónde viene el fuerte, grados), temp (°C) y humedad (%). alto: metros sobre el mar.
 * Mezcla los lugares medidos por cercanía, contando también el desnivel (1.000 m pesan como 150 km), y las horas entre bloques: al
 * manejar, el clima cambia de a poco y nunca de golpe.
 */
export function climaEn(lat, lon, alto, mes, hora) {
  if (!tabla) return null;
  const K = Math.cos((lat * Math.PI) / 180),
    cerca = tabla.lugares
      .map((l) => {
        const d2 = ((l.en[0] - lat) * 111.3) ** 2 + ((l.en[1] - lon) * 111.3 * K) ** 2 + ((l.en[2] - alto) * 0.15) ** 2;
        return [(d2 + 400) ** -1.5, l];
      })
      .sort((a, b) => b[0] - a[0])
      .slice(0, 6);
  // El último entra en cero: si no, al cambiar cuál es el sexto habría un escalón.
  const piso = cerca.at(-1)[0];
  let total = 0;
  for (const c of cerca) total += c[0] -= piso * 0.999;
  const h = (((hora - 2) / 4) % 6 + 6) % 6,
    b0 = Math.floor(h),
    b1 = (b0 + 1) % 6,
    t = h - b0,
    n = tabla.campos.length,
    out = {};
  let u = 0,
    v = 0,
    base = 0;
  const rumbo = tabla.campos.indexOf("rumbo");
  tabla.campos.forEach((k, i) => {
    let s = 0;
    for (const [w, l] of cerca) {
      const m = l.m[mes - 1],
        a = m[b0 * n + i],
        b = m[b1 * n + i];
      if (i === rumbo)
        for (const [x, q] of [[a, 1 - t], [b, t]]) {
          u += w * q * Math.sin((x * Math.PI) / 180);
          v += w * q * Math.cos((x * Math.PI) / 180);
        }
      else s += w * (a + (b - a) * t);
    }
    s /= total;
    out[k] = i < 8 ? s / 1000 : k === "viento" ? s / 10 : s;
  });
  for (const [w, l] of cerca) base += (w * l.en[2]) / total;
  out.rumbo = ((Math.atan2(u, v) * 180) / Math.PI + 360) % 360;
  // 6,5 °C menos cada 1.000 m por encima de donde se midió.
  out.temp -= (6.5 * (alto - base)) / 1000;
  return out;
}

/**
 * Cuánto pesa cada tiempo de weather.js (suman 1). Lo raro va algo exagerado (la fracción elevada a 0,7): en una hora de juego pasan
 * treinta de reloj y con las proporciones justas no se vería casi nunca una tormenta. Lo que no pasa en un lugar sigue sin pasar.
 */
export function pesosDe(c) {
  const x = (v) => (v < 0.002 ? 0 : v ** 0.7),
    frio = smooth(2.5, -0.5, c.temp), // lo que cae, cae como nieve
    seco = smooth(50, 28, c.humedad),
    polvo = Math.max(c.polvo, 0.4 * c.ventoso * seco),
    agua = c.lluvia + c.llovizna + c.tormenta,
    out = {
      niebla: x(c.niebla),
      llovizna: x(c.llovizna * (1 - frio)),
      lluvia: x(c.lluvia * (1 - frio)),
      tormenta: x(c.tormenta * (1 - frio)),
      nevada: x(Math.max(c.nieve * smooth(4, 1.5, c.temp), agua * frio)),
      polvo: x(polvo),
      ventoso: x(Math.max(0, c.ventoso - polvo)),
      nublado: Math.max(0, c.nublado - agua - c.niebla - c.nieve),
    };
  out.despejado = Math.max(0.05, 1 - c.nublado - c.ventoso);
  const total = Object.values(out).reduce((a, b) => a + b, 0);
  for (const k in out) out[k] /= total;
  return out;
}

/** El viento caliente y seco que baja de la cordillera: en Cuyo y el oeste del NOA lleva nombre propio. */
export const esZonda = (lat, lon, c) => lat > -37 && lat < -23 && lon < -66 && c.humedad < 45 && Math.cos(((c.rumbo - 290) * Math.PI) / 180) > 0.2;

/** Aire caliente sobre el asfalto (0 a 1): el espejismo. Pide sol alto, cielo abierto, piso seco y poco viento. */
export const calorDe = (temp, altoSol, { cloud = 0, wet = 0, viento = 0, fog = 0, polvo = 0 } = {}) =>
  smooth(21, 33, temp) * smooth(0.25, 0.65, altoSol) * (1 - smooth(0.25, 0.6, cloud)) * (1 - smooth(0, 0.15, wet)) * (1 - 0.5 * viento) * (1 - Math.min(1, fog + polvo));
