// Señal de ruta de campo, para el ancho de la calzada (carriageway.js).
// Sale sólo del mapa base (las calles de la tesela y de las vecinas) y del lugar: las dos teselas de un borde dan lo mismo,
// cosa que no pasa con las casas (el pedido de una puede fallar). Un pueblo se reconoce por sus calles de barrio.
const CELDA = 25,
  // De lejos: al lado de una autopista del conurbano hay pocas calles a 150 m, pero la ciudad sigue ahí.
  LEJOS = { radio: 400, campo: 700, pueblo: 1200 },
  // La autopista mira más lejos y pide más: sus dos colectoras de tierra, a 40 m, sumaban como un barrio y una mano salía de tres carriles y
  // la otra de dos (Córdoba–Rosario). Dos colectoras y dos cruces dan 2.350; la ciudad de un solo lado, 3.800. Las vecinas llegan a 600 m.
  AUTOPISTA = { radio: 600, campo: 2400, pueblo: 3800 },
  // Metros de calle de barrio alrededor (pesan menos cuanto más lejos): una manzana de 100 m da unos 470, un cruce de
  // campo menos de 150 y un pueblo de un solo lado de la ruta, 230.
  CERCA = { radio: 150, campo: 150, pueblo: 330 },
  MANO_UNICA = new Set(["primary", "secondary", "tertiary"]);

/** campo(x, z): 1 en el campo, 0 en la ciudad y de a poco entre los dos. calles: [x, z, u, v, ancho, clase] con oneway y ramp. */
export function campoDeCalles(calles) {
  const suma = new Map(),
    key = (i, j) => (i + 5000) * 20000 + j + 5000,
    vistas = new Set();
  for (const r of calles) {
    // Las de mano única son de ciudad, de la clase que sean (el centro de Mar del Plata casi no tiene calles "menores").
    if (r[5] !== "minor" && !(r.oneway && !r.ramp && MANO_UNICA.has(r[5]))) continue;
    // Las de la franja del borde vienen dos veces, de las dos teselas.
    const id = [r[0] + r[2], r[1] + r[3]].map((v) => Math.round(v)).join();
    if (vistas.has(id)) continue;
    vistas.add(id);
    const L = Math.hypot(r[2] - r[0], r[3] - r[1]),
      n = Math.max(1, Math.ceil(L / 10));
    for (let k = 0; k < n; k++) {
      const f = (k + 0.5) / n,
        c = key(Math.floor((r[0] + (r[2] - r[0]) * f) / CELDA), Math.floor((r[1] + (r[3] - r[1]) * f) / CELDA));
      suma.set(c, (suma.get(c) || 0) + L / n);
    }
  }
  const de = (x, z, { radio, campo, pueblo }) => {
    let s = 0;
    for (let i = Math.floor((x - radio) / CELDA); i <= Math.floor((x + radio) / CELDA); i++)
      for (let j = Math.floor((z - radio) / CELDA); j <= Math.floor((z + radio) / CELDA); j++) {
        const m = suma.get(key(i, j));
        if (m) s += m * Math.max(0, 1 - Math.hypot((i + 0.5) * CELDA - x, (j + 0.5) * CELDA - z) / radio);
        if (s >= pueblo) return 0;
      }
    const t = Math.min(1, (pueblo - s) / (pueblo - campo));
    return t * t * (3 - 2 * t);
  };
  const campo = (x, z) => {
    const c = de(x, z, CERCA);
    return c && Math.min(c, de(x, z, LEJOS));
  };
  campo.autopista = (x, z) => de(x, z, AUTOPISTA);
  return campo;
}
