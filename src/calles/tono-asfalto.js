// El asfalto de una autopista es más oscuro que el de la avenida con la que empalma. Con un tono fijo por calle, el disco que tapa la unión y las
// calzadas encimadas se veían como parches claros de borde duro (captura del usuario, 9 de Julio). Desde cada nudo donde una autopista toca otra calle
// asfaltada, el tono arranca del de la avenida y se oscurece a lo largo de la autopista. Se mide por la red y no en línea recta: el viaducto que
// cruza por arriba sigue oscuro. Sin DOM.
// La rama y la avenida se separan de a poco: hasta unos 60 m todavía se pisan (25 de Mayo).
const CERCA = 60, LEJOS = 170;
const NO = new Set(["track", "path", "service"]);
/**
 * roads: tramos [x, z, u, v, ancho, clase] con .dirt; clave(x, z): la del nudo; ends: clave → tramos que llegan. claro y oscuro: 0xRRGGBB.
 * Devuelve { tramo(seg, t), nudo(x, z) }: el color a t metros del comienzo del tramo y en un nudo de autopista.
 */
export function tonos(roads, ends, clave, claro, oscuro) {
  const dist = new Map(), cola = [];
  for (const [k, l] of ends)
    if (l.some((r) => r[5] === "motorway") && l.some((r) => r[5] !== "motorway" && !r.dirt && !NO.has(r[5]))) dist.set(k, 0), cola.push(k);
  const largo = (r) => Math.hypot(r[2] - r[0], r[3] - r[1]);
  while (cola.length) {
    const k = cola.shift(), d = dist.get(k);
    if (d > LEJOS) continue;
    for (const r of ends.get(k) || []) {
      if (r[5] !== "motorway") continue;
      const a = clave(r[0], r[1]), o = a === k ? clave(r[2], r[3]) : a, n = d + largo(r);
      if (n < (dist.get(o) ?? Infinity)) dist.set(o, n), cola.push(o);
    }
  }
  const mezcla = (d) => {
    const f = Math.min(1, Math.max(0, (d - CERCA) / (LEJOS - CERCA))), k = f * f * (3 - 2 * f);
    let c = 0;
    for (const s of [16, 8, 0]) c |= Math.round(((claro >> s) & 255) * (1 - k) + ((oscuro >> s) & 255) * k) << s;
    return c;
  };
  return {
    tramo(seg, t = 0) {
      if (seg[5] !== "motorway") return claro;
      const a = dist.get(clave(seg[0], seg[1])) ?? Infinity, b = dist.get(clave(seg[2], seg[3])) ?? Infinity;
      return mezcla(Math.min(a + t, b + Math.max(0, largo(seg) - t)));
    },
    nudo: (x, z) => mezcla(dist.get(clave(x, z)) ?? Infinity),
  };
}
