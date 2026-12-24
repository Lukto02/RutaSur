// Qué piso se ve donde se cruzan dos calles de distinto material (hormigón, adoquín, asfalto). Las dos se dibujaban enteras a la misma altura y
// se peleaban: triángulos claros en las esquinas (Belgrano, Rosario) y un disco de hormigón sobre la avenida de asfalto (Bariloche).
// Manda la más ancha; a igual ancho, la de asfalto. La otra se corta donde queda toda adentro y va 2 cm más abajo donde entra en parte.
export const material = (r) => (r.dirt || r[5] === "track" ? "tierra" : r.sett ? "adoquin" : r.concrete ? "hormigon" : "asfalto");
/** ¿El piso de `r` va por encima del de `seg`? */
export function manda(r, seg) {
  if (r === seg || r.foso || seg.foso) return false;
  const a = material(r),
    b = material(seg);
  if (a === b || a === "tierra" || b === "tierra") return false;
  return Math.abs(r[4] - seg[4]) > 0.3 ? r[4] > seg[4] : a === "asfalto";
}
/** Adentro de la calzada de `r`, a lo largo del tramo (pasada la punta no: ahí sigue otra). */
export function adentroDe(r, x, z) {
  const dx = r[2] - r[0],
    dz = r[3] - r[1],
    L2 = dx * dx + dz * dz || 1,
    t = ((x - r[0]) * dx + (z - r[1]) * dz) / L2;
  return t >= 0 && t <= 1 && Math.abs((x - r[0]) * dz - (z - r[1]) * dx) / Math.sqrt(L2) <= r[4] / 2;
}
/**
 * Pedazos [desde, hasta, alto] en que se dibuja el piso de `seg` entre a y b. en(t, o): [x, z] del punto; cerca(x, z): tramos de por ahí;
 * alto(r, x, z): altura de la calzada de r.
 */
export function pedazos(seg, a, b, en, cerca, alto) {
  const [mx, mz] = en((a + b) / 2, 0),
    otras = cerca(mx, mz).filter((r) => manda(r, seg));
  if (!otras.length) return [[a, b, 0]];
  const out = [],
    n = Math.max(1, Math.ceil(b - a)),
    w = seg[4] / 2;
  for (let k = 0; k < n; k++) {
    const p = a + ((b - a) * k) / n,
      q = a + ((b - a) * (k + 1)) / n;
    let dentro = 0;
    for (const t of [p, q])
      for (const o of [-w, 0, w]) {
        const [x, z] = en(t, o);
        if (otras.some((r) => adentroDe(r, x, z) && Math.abs(alto(r, x, z) - alto(seg, x, z)) < 0.5)) dentro++;
      }
    if (dentro === 6) continue;
    const h = dentro ? -0.02 : 0,
      u = out.at(-1);
    if (u && u[2] === h && Math.abs(u[1] - p) < 1e-6) u[1] = q;
    else out.push([p, q, h]);
  }
  return out;
}
/** Los pedazos de [a, b] donde `pisa(t)` es falso, mirando cada medio metro. */
export function libres(a, b, pisa) {
  const n = Math.max(1, Math.ceil((b - a) / 0.5)),
    out = [];
  let antes = pisa(a);
  for (let k = 0; k < n; k++) {
    const p = a + ((b - a) * k) / n,
      q = a + ((b - a) * (k + 1)) / n,
      sig = pisa(q);
    if (!antes && !sig) out.at(-1)?.[1] === p ? (out.at(-1)[1] = q) : out.push([p, q]);
    antes = sig;
  }
  return out;
}
