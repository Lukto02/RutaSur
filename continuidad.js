// Una calle es una sola cosa de esquina a esquina: el ancho, la vereda y el piso se deciden mirando la calle entera y no
// cada tramo del mapa. Los datos vienen por tramo (clase y carriles de OSM, costados medidos en la foto) y con ruido: una
// copa o la sombra de un edificio medidas como "pasto" cortaban la vereda a mitad de cuadra (survey/coherencia.mjs).
const CALLES = new Set(["minor", "tertiary", "secondary", "primary"]);
const comun = (r) => !r.ramp && !r.bridge && !r.ring && !r.private && !r.pasillo && r[5] !== "motorway" && r[5] !== "track";

/**
 * Cadenas de tramos seguidos de una misma calle: mismo nombre (sin nombre, la misma clase) y la misma cantidad de manos,
 * sin doblar más de ~45° (~25° sin nombre). [[{ r, va, s, L }], ...]: va = el tramo está dibujado en el sentido de la cadena; s = metros
 * desde el comienzo.
 */
export function cadenas(roads, sirve = comun) {
  const key = (x, z) => Math.round(x * 2) + "," + Math.round(z * 2),
    puntas = new Map(),
    lista = roads.filter((r) => sirve(r) && Math.hypot(r[2] - r[0], r[3] - r[1]) > 0.05);
  for (const r of lista)
    for (const k of [key(r[0], r[1]), key(r[2], r[3])]) (puntas.get(k) || puntas.set(k, []).get(k)).push(r);
  const usados = new Set(),
    out = [];
  // El que sigue desde la punta de salida de (r, va).
  const sigue = (r, va) => {
    const L = Math.hypot(r[2] - r[0], r[3] - r[1]),
      s = va ? 1 : -1,
      ux = (s * (r[2] - r[0])) / L,
      uz = (s * (r[3] - r[1])) / L,
      k = va ? key(r[2], r[3]) : key(r[0], r[1]);
    let best = null,
      cos = r.name ? 0.7 : 0.9;
    for (const q of puntas.get(k)) {
      if (q === r || usados.has(q) || q.name !== r.name || !q.oneway !== !r.oneway || (!r.name && q[5] !== r[5])) continue;
      const l = Math.hypot(q[2] - q[0], q[3] - q[1]),
        qa = key(q[0], q[1]) === k,
        c = ((qa ? 1 : -1) * ((q[2] - q[0]) * ux + (q[3] - q[1]) * uz)) / l;
      // De mano única, en el mismo sentido (donde se abre en dos manos, la otra no es la que sigue).
      if (r.oneway && (r.oneway > 0) === va !== ((q.oneway > 0) === qa)) continue;
      if (c > cos) [best, cos] = [[q, qa], c];
    }
    return best;
  };
  for (const r0 of lista) {
    if (usados.has(r0)) continue;
    usados.add(r0);
    const cad = [[r0, true]];
    for (let n; (n = sigue(...cad.at(-1))); cad.push(n)) usados.add(n[0]);
    for (let n; (n = sigue(cad[0][0], !cad[0][1])); cad.unshift([n[0], !n[1]])) usados.add(n[0]);
    let s = 0;
    out.push(cad.map(([r, va]) => {
      const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
      s += L;
      return { r, va, s: s - L, L };
    }));
  }
  return out;
}

/** Los pedazos de menos de `corto` m entre dos iguales toman el valor de los vecinos (del más corto al más largo). */
export function sinPedazos(cad, valor, poner, corto) {
  for (;;) {
    const c = [];
    for (const t of cad) {
      const v = valor(t);
      if (c.length && c.at(-1).v === v) (c.at(-1).L += t.L), c.at(-1).t.push(t);
      else c.push({ v, L: t.L, t: [t] });
    }
    let k = -1;
    for (let i = 1; i + 1 < c.length; i++) if (c[i].L < corto && c[i].L < c[i - 1].L + c[i + 1].L && c[i - 1].v === c[i + 1].v && !c[i].fijo && (k < 0 || c[i].L < c[k].L)) k = i;
    if (k < 0) return;
    let puso = false;
    for (const t of c[k].t) puso = poner(t, c[k - 1].v) || puso;
    if (!puso) return;
  }
}

/** Carriles que faltan (r.lanes) en una avenida: los del tramo más cercano de la misma calle y categoría, hasta 600 m. */
export function carrilesCorridos(cads) {
  for (const cad of cads) {
    const con = cad.filter(({ r }) => r.lanes > 0);
    if (!con.length || con.length === cad.length) continue;
    for (const t of cad) {
      if (t.r.lanes > 0 || !["tertiary", "secondary", "primary"].includes(t.r[5])) continue;
      let best = null,
        d = 600;
      for (const q of con) {
        const l = Math.max(q.s - t.s - t.L, t.s - q.s - q.L, 0);
        if (q.r[5] === t.r[5] && l < d) [best, d] = [q, l];
      }
      if (best) t.r.lanes = best.r.lanes;
    }
  }
}

/** Asfalto o tierra: lo etiquetado en OSM manda; lo medido en la foto no cambia por un pedazo suelto. Devuelve si tocó algo. */
export function pisoCorrido(cads) {
  let toco = false;
  const fijo = (r) => r.surface || r.paving || r.foso;
  for (const cad of cads) {
    if (cad.length < 2 || cad.every(({ r }) => !!r.dirt === !!cad[0].r.dirt)) continue;
    const pone = (r, dirt) => {
      if (fijo(r) || !!r.dirt === dirt || (dirt && r[5] === "primary")) return false;
      r.dirt = dirt;
      return (toco = true);
    };
    // Un tramo sin etiqueta entre dos etiquetados iguales es del mismo piso.
    let antes = -1;
    cad.forEach(({ r }, k) => {
      if (!r.surface) return;
      if (antes >= 0 && !!cad[antes].r.dirt === !!r.dirt && cad[k].s - cad[antes].s - cad[antes].L < 400) for (let i = antes + 1; i < k; i++) pone(cad[i].r, !!r.dirt);
      antes = k;
    });
    sinPedazos(cad, ({ r }) => !!r.dirt, ({ r }, v) => pone(r, v), 200);
  }
  return toco;
}

/**
 * Veredas (r.sides) parejas a lo largo de la calle, en las cuadras asfaltadas de ciudad. OSM (r.acera: 1 izquierda, 2 derecha,
 * suma de las dos) manda; si no, se juntan 200 m para cada lado de lo que midió la foto con las paredes sobre la línea
 * municipal (`frente(r, lado)` = [parte con la pared pegada, parte con casa], de 0 a 1: donde las casas están sobre la vereda, la
 * hay, aunque la tape un árbol) y con el otro lado: la sombra de los edificios cae siempre sobre el mismo.
 */
export function veredasCorridas(cads, frente) {
  let toco = false;
  for (const cad of cads) {
    const t = cad.filter(({ r }) => CALLES.has(r[5]) && !r.dirt && !r.wild && !r.start && !r.end && (r.urb ?? 1) >= 0.6);
    if (!t.length) continue;
    const antes = new Map(t.map(({ r }) => [r, [...(r.sides || [0, 0])]]));
    for (const lado of [0, 1]) {
      const datos = t.map(({ r, va, s, L }) => {
        const k = va ? lado : 1 - lado,
          medido = antes.get(r)[k],
          otro = antes.get(r)[1 - k],
          [pared, casa] = frente(r, k ? 1 : -1);
        return { r, k, s: s + L / 2, L, medido, osm: r.acera === undefined ? null : !!(r.acera & (k ? 2 : 1)), otro, pared, casa };
      });
      let decidido = datos.map((d) => {
        if (d.osm !== null) return d.osm;
        let si = 0,
          total = 0,
          pared = 0,
          largo = 0,
          casa = 0,
          enfrente = 0,
          vistos = 0;
        for (const q of datos) {
          if (Math.abs(q.s - d.s) > 200 + d.L / 2) continue;
          largo += q.L;
          pared += q.pared * q.L;
          casa += q.casa * q.L;
          if (q.otro) (vistos += q.L), (enfrente += q.otro === 1 ? q.L : 0);
          if (q.osm !== null) (total += q.L * 2), (si += q.osm ? q.L * 2 : 0);
          else if (q.medido) (total += q.L), (si += q.medido === 1 ? q.L : 0);
        }
        return !total || si / total >= 0.4 || pared / largo >= 0.3 || (enfrente / (vistos || 1) >= 0.5 && casa / largo >= 0.35);
      });
      const cola = datos.map((d, k) => ({ ...d, k0: k }));
      sinPedazos(cola, (d) => decidido[d.k0], (d, v) => d.osm === null && ((decidido[d.k0] = v), true), 200);
      datos.forEach((d, n) => {
        d.r.sides ||= [0, 0];
        const v = decidido[n] ? 1 : d.medido > 1 ? d.medido : 2;
        if (d.r.sides[d.k] !== v) toco = true;
        d.r.sides[d.k] = v;
      });
    }
    // El pasto junto al cordón medido en la foto, promediado igual.
    for (const lado of [0, 1]) {
      const v = t.map(({ r, va }) => r.verge?.[va ? lado : 1 - lado]);
      t.forEach(({ r, va, s, L }, n) => {
        if (v[n] == null) return;
        let suma = 0,
          peso = 0;
        t.forEach((q, m) => {
          if (v[m] == null || Math.abs(q.s + q.L / 2 - s - L / 2) > 120 + L / 2) return;
          suma += v[m] * q.L;
          peso += q.L;
        });
        (r.vergeLiso ||= [...r.verge])[va ? lado : 1 - lado] = suma / peso;
      });
    }
    for (const { r } of t) if (r.vergeLiso) (r.verge = r.vergeLiso), (r.vergeLiso = null);
  }
  return toco;
}

/**
 * Anchos: donde la misma calle cambia de categoría en el mapa (una terciaria que pasa a ser calle común) la de verdad no
 * se angosta dos metros en una línea. Se reparte de a medio metro por tramo, siempre achicando (las casas ya se recortaron con el
 * ancho grande). Un cambio de verdad (más de 2,6 m: otro carril por mano) queda.
 */
export function anchosCorridos(cads, paso = 0.45) {
  for (const cad of cads) {
    const t = cad.map((q) => q.r);
    for (const orden of [t, [...t].reverse()])
      for (let k = 1; k < orden.length; k++) {
        const a = orden[k - 1],
          b = orden[k];
        if (a.foso || b.foso || a.playa || b.playa || !a.dirt !== !b.dirt) continue;
        const d = b[4] - a[4];
        if (d > paso && d <= 2.7) b[4] = a[4] + paso;
      }
  }
}
