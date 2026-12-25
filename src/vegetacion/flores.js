// Las flores de la banquina, por bioma y mes: lupinos, retamas y notros en la cordillera patagónica, flor morada y nabo en la pampa y el
// litoral, jarilla en el monte. Acá, qué florece, cuándo y dónde (sin three, flores.test.js); lo dibuja flores-dibujo.js y lo planta campo.js.
//
// meses: [desde, hasta] con enero = 1; `hasta` puede pasar de 13. dibujo: una columna de la lámina (flores-dibujo.js); sin él es un arbusto
// que se tiñe de flor (`color`, sRGB). alto y ancho en metros. tupe: matas por manchón. parte: en qué parte de la orilla de la ruta hay.
export const FLORES = {
  lupino: { dibujo: [0, 0, 0, 1, 2], alto: 0.95, ancho: 0.85, tupe: 9, parte: 0.34, meses: [10.7, 14.1], verde: [9.5, 15.5] },
  retama: { color: 0xd8b417, alto: 1.9, ancho: 1.7, tupe: 1.6, parte: 0.3, meses: [9.8, 12.7] },
  notro: { color: 0xb8321c, alto: 2.3, ancho: 1.6, tupe: 0.7, parte: 0.2, meses: [9.6, 12.6] },
  morada: { dibujo: [3], alto: 0.6, ancho: 0.75, tupe: 8, parte: 0.2, meses: [9.7, 12.8] },
  nabo: { dibujo: [4], alto: 0.75, ancho: 0.8, tupe: 7, parte: 0.22, meses: [8, 11.3] },
  jarilla: { color: 0x9c9330, alto: 1.4, ancho: 1.9, tupe: 0.8, parte: 0.5, meses: [9.8, 12] },
};
/** Qué flores puede haber en cada bioma (el `id` de biomes.js). */
export const DE = {
  bosque: ["lupino", "retama", "notro"],
  pampa: ["morada", "nabo"],
  espinal: ["morada"],
  campos: ["morada"],
  delta: ["nabo"],
  monte: ["jarilla"],
};
const suave = (a, b, x) => ((x = Math.min(1, Math.max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x));

/** Cuánto hay en flor de cada una, de 0 a 1, en `mes` (1 a 12,99): [{ nombre, cuanto, ...ficha }]. Entra y sale en tres semanas. */
export function enFlor(bioma, mes) {
  const out = [];
  for (const nombre of DE[bioma] || []) {
    const f = FLORES[nombre],
      [a, b] = f.meses,
      cuanto = Math.max(...[mes, mes + 12].map((m) => suave(a, a + 0.7, m) * (1 - suave(b - 0.7, b, m))));
    if (cuanto > 0.05) out.push({ ...f, nombre, cuanto });
  }
  return out;
}

/** Un campo suave de 0 a 1 (0,5 de promedio) para que florezca de a tramos y no parejo: x, z en metros, `paso` el largo del manchón. */
export function manchon(x, z, paso, sal = 0) {
  const n = (i, j) => (((Math.sin(i * 127.1 + j * 311.7 + sal * 74.7) * 43758.5453) % 1) + 1) % 1,
    u = x / paso,
    v = z / paso,
    i = Math.floor(u),
    j = Math.floor(v),
    f = suave(0, 1, u - i),
    g = suave(0, 1, v - j);
  return (n(i, j) * (1 - f) + n(i + 1, j) * f) * (1 - g) + (n(i, j + 1) * (1 - f) + n(i + 1, j + 1) * f) * g;
}
