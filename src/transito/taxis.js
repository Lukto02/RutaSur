// De qué color es el taxi acá. Cada municipio lo fija: negro con el techo amarillo en Buenos Aires, Rosario, Mendoza y Mar del Plata (entre otras), blanco en
// La Plata, Berazategui, San Juan y Bariloche, amarillo entero en Córdoba (y el remís, verde) y rojo oscuro en Salta. Sin three ni navegador.
// Fuentes: Wikipedia, "Taxi livery" (Argentina); Cadena 3, "De Córdoba a Termópilas" (los amarillos y los verdes); Ordenanza 4471 de General Pueyrredon (negro hasta la ventanilla, amarillo arriba).

// [lat, lon, radio en km, color del taxi (null: el de techo amarillo), color del remís].
const CIUDADES = [
  [-31.415, -64.183, 16, 0xf0b400, 0x2f8f3e],
  [-24.79, -65.41, 12, 0x7d1a1c, null],
  [-34.92, -57.954, 14, 0xeceded, null],
  [-34.77, -58.2, 9, 0xeceded, null],
  [-31.537, -68.525, 14, 0xeceded, null],
  [-41.134, -71.31, 16, 0xeceded, null],
  [-33.67, -65.46, 8, 0xeceded, null],
];
/** { color, remis }: color null es el negro con el techo amarillo; remis null, uno sin señas. */
export function libreaDe(lat, lon) {
  for (const [a, b, r, color, remis] of CIUDADES) if (Math.hypot((lat - a) * 111.2, (lon - b) * 111.2 * Math.cos((a * Math.PI) / 180)) < r) return { color, remis };
  return { color: null, remis: null };
}
/** Qué parte de los autos son taxis: muchos en la ciudad de Buenos Aires (`capital`), bastantes en los centros grandes, casi ninguno en un barrio. */
export const cuantos = (capital, centro = 0) => (capital ? 0.3 : 0.06 + 0.14 * Math.min(1, Math.max(0, centro)));
