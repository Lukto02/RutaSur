// Avenida comercial: qué parte de los frentes de un tramo son locales. Lo decide la cuadra y no la casa: con el conteo de cada planta sola,
// Chiclana (Bahía Blanca), que en la foto es vidriera de punta a punta, salía con 25 locales en 59 frentes, y el Bv. España de Villa María, con
// casas y reja. La usan la vidriera (suburb.js) y la reja (barrio.js), así deciden lo mismo sin importar cuál se arma primero. Sin three.
//
// Calibrado con survey/avenidas.mjs: `poiNear` son los comercios de Overture a 40 m, donde entran unos 16 lotes. En Chiclana hay 5,3 y en la foto
// son todos locales, así que Overture tiene uno de cada tres. En Av. Rafael Núñez (Córdoba), comercial de punta a punta, no hay ninguno en ocho
// cuadras: el mosaico está vacío ahí, y manda la clase de la calle.
const LARGO = 90, // m de cuadra para cada lado
  ANCHO = 38,
  // Sin datos de comercios: parte de los frentes que son locales según la clase. Con datos cuenta un tercio.
  CLASE = { primary: 0.62, trunk: 0.5, secondary: 0.4, tertiary: 0.2 };
export const AVENIDA = new Set(Object.keys(CLASE));
const PRINCIPAL = /^(av\b|av\.|avda|avenida|bv\b|bv\.|blvd|bulevar|boulevard|calzada|diagonal|costanera)/i;

/** La ruta que atraviesa un pueblo (RP 63 en Dolores, los accesos): parrillas, gomerías y corralones con la explanada abierta hasta la calzada. */
export const dePaso = (r, cerca = []) =>
  (!!CLASE[r?.[5]] && r[5] !== "tertiary" && /^(ruta|autov[ií]a|acceso|rn|rp|colectora)\b/i.test(r.name || "")) ||
  // La colectora sin nombre que va pegada.
  (!r?.name && cerca.some((o) => o !== r && dePaso(o) && paralela(r, o)));
const paralela = (r, o) => {
  const L = Math.hypot(o[2] - o[0], o[3] - o[1]) || 1,
    ux = (o[2] - o[0]) / L,
    uz = (o[3] - o[1]) / L,
    d = (x, z) => Math.abs((z - o[1]) * ux - (x - o[0]) * uz);
  return Math.max(d(r[0], r[1]), d(r[2], r[3])) < 26;
};

/** ¿El mosaico de comercios no cubre la tesela? todos: lugares de cualquier clase; casas: plantas. Un pueblo chico tiene pocos y está bien. */
export const sinComercios = (todos, casas) => casas > 500 && todos < Math.max(25, casas * 0.02);

/**
 * Parte de los frentes (0 a 1) que son locales en la calle r [x0, z0, x1, z1, ancho, clase] (con .name) a la altura de (x, z).
 * casas: iterable de plantas { x, z, poiNear, coverage, zone }. pobre: sinComercios de la tesela. Fuera de una avenida, 0.
 */
export function eje(casas, r, x, z, pobre = false) {
  const clase = CLASE[r?.[5]];
  if (!clase) return 0;
  const L = Math.hypot(r[2] - r[0], r[3] - r[1]) || 1,
    ux = (r[2] - r[0]) / L,
    uz = (r[3] - r[1]) / L;
  let peso = 0,
    cuenta = 0,
    cubre = 0,
    n = 0,
    comercial = 0;
  for (const h of casas) {
    const a = Math.abs((h.x - x) * ux + (h.z - z) * uz);
    // Hasta la línea del eje de la calle: (x, z) puede ser la casa o el cordón.
    if (a > LARGO || Math.abs((h.z - r[1]) * ux - (h.x - r[0]) * uz) > ANCHO) continue;
    const w = 1 - (0.6 * a) / LARGO;
    peso += w;
    cuenta += w * (h.poiNear || 0);
    cubre += h.coverage || 0;
    if (h.zone === "retail" || h.zone === "commercial") comercial++;
    n++;
  }
  if (n && n < 40 && dePaso(r)) return Math.max(0.5, 1 - Math.exp(-cuenta / peso / 3.2));
  if (n < 3) return 0;
  const cob = cubre / n,
    // Casas sueltas con jardín: una avenida de quintas no es comercial por ser avenida.
    denso = Math.min(1, Math.max(0, (cob - 0.16) / 0.16)),
    media = cuenta / peso,
    // En una ciudad del interior Overture tiene uno de cada diez (Bv. España, 0,5 a 1,3 de media): con alguno cargado, en manzanas llenas o en el
    // centro marcado por los semáforos (costados.js), la clase pesa entera.
    creer = pobre || r.centro ? 1 : 0.33 + 0.67 * Math.min(1, Math.max(media / 1.2, (cob - 0.32) / 0.1)),
    previo = clase * (PRINCIPAL.test(r.name || "") || r[5] === "primary" ? 1 : 0.5) * denso * creer,
    medido = 1 - Math.exp(-media / 3.2);
  return Math.min(0.95, Math.max(Math.max(previo, medido) + 0.5 * Math.min(previo, medido), comercial > n / 2 ? 0.6 : 0));
}
