// Una avenida y su colectora (o dos calles paralelas de distinta clase) con los ejes más cerca de lo que piden sus anchos: se pisaban un metro y,
// a distinto nivel, el terreno de la de arriba tapaba el borde de la de abajo (Belgrano, Rosario). Se angostan antes de armar el relieve,
// primero la más chica, hasta dejar SEPARA entre las dos. Las dos manos de una misma avenida las acomoda narrowDuals (world.js).
const SEPARA = 0.6,
  RANGO = { motorway: 6, trunk: 5, primary: 4, secondary: 3, tertiary: 2, minor: 1, service: 0 };
const vale = (r) => RANGO[r[5]] !== undefined && r[5] !== "motorway" && !r.bridge && !r.ramp && !r.foso && !r.bus && !r.ring;
/** Menos de esto no: la chica, un carril y los estacionados; 2,7 m por carril la grande. */
const piso = (r) => (RANGO[r[5]] <= 1 ? (r.oneway ? 5.4 : 5.6) : Math.max(5, (r.lanes || 2) * 2.7 + 0.4));
/** Pone en cada tramo `tope` (m) y lo aplica a r.ancho y r[4]. cads: las calles enteras (continuidad.js). Devuelve cuántos cambió. */
export function separarColectoras(roads, cads = []) {
  const calle = new Map();
  for (const cad of cads) for (const { r } of cad) calle.set(r, cad);
  const clave = (r) => calle.get(r) ?? r.way ?? r;
  const CEL = 48,
    grilla = new Map(),
    val = roads.filter(vale);
  for (const r of val) {
    const n = Math.max(1, Math.ceil(Math.hypot(r[2] - r[0], r[3] - r[1]) / 24));
    let ant;
    for (let k = 0; k <= n; k++) {
      const c = Math.floor((r[0] + ((r[2] - r[0]) * k) / n) / CEL) * 65536 + Math.floor((r[1] + ((r[3] - r[1]) * k) / n) / CEL);
      if (c === ant) continue;
      ant = c;
      const l = grilla.get(c);
      l ? l.push(r) : grilla.set(c, [r]);
    }
  }
  const ancho = (r) => r.ancho || r[4],
    faltas = new Map(); // calle chica → [[falta, largo, grande]]
  for (const r of val) {
    const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
    if (L < 6) continue;
    const dx = (r[2] - r[0]) / L,
      dz = (r[3] - r[1]) / L;
    // En el medio y a los cuartos: una bifurcación se acerca sólo en la punta.
    let peor = null,
      veces = 0;
    for (const f of [0.25, 0.5, 0.75]) {
      const x = r[0] + (r[2] - r[0]) * f,
        z = r[1] + (r[3] - r[1]) * f,
        i = Math.floor(x / CEL),
        j = Math.floor(z / CEL);
      let m = null;
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++)
          for (const q of grilla.get((i + a) * 65536 + j + b) || []) {
            if (RANGO[q[5]] <= RANGO[r[5]]) continue;
            const ex = q[2] - q[0],
              ez = q[3] - q[1],
              E = Math.hypot(ex, ez) || 1;
            if (Math.abs((dx * ex + dz * ez) / E) < 0.97) continue;
            const t = ((x - q[0]) * ex + (z - q[1]) * ez) / (E * E);
            if (t < 0 || t > 1) continue;
            const d = Math.abs((x - q[0]) * ez - (z - q[1]) * ex) / E,
              falta = (ancho(r) + ancho(q)) / 2 + SEPARA - d;
            if (d > 3 && falta > 0 && (!m || falta > m[0])) m = [falta, q];
          }
      if (m) {
        veces++;
        if (!peor || m[0] > peor[0]) peor = m;
      }
    }
    const k = clave(r);
    if (!faltas.has(k)) faltas.set(k, { L: 0, l: [] });
    const g = faltas.get(k);
    g.L += L;
    if (veces >= 2) g.l.push([peor[0], L, peor[1]]);
  }
  const tope = new Map();
  for (const [k, g] of faltas) {
    // Sólo si corre pegada un buen tramo.
    const largo = g.l.reduce((s, [, L]) => s + L, 0);
    if (largo < 25) continue;
    g.l.sort((a, b) => a[0] - b[0]);
    let ac = 0,
      falta = 0;
    for (const [f, L] of g.l) if ((ac += L) >= largo * 0.7) { falta = f; break; }
    const chica = val.find((r) => clave(r) === k),
      grande = g.l.find(([f]) => f === falta)[2],
      a = Math.max(Math.min(ancho(chica), piso(chica)), ancho(chica) - 2 * falta),
      queda = falta - (ancho(chica) - a) / 2;
    tope.set(k, Math.min(a, tope.get(k) ?? a));
    if (queda > 0.1) {
      const kg = clave(grande),
        b = Math.max(Math.min(ancho(grande), piso(grande)), ancho(grande) - 2 * queda);
      tope.set(kg, Math.min(b, tope.get(kg) ?? b));
    }
  }
  let n = 0;
  for (const r of val) {
    const m = tope.get(clave(r));
    if (!m || (ancho(r) <= m && r[4] <= m)) continue;
    r.tope = m;
    r.eraAncho = Math.max(ancho(r), r[4]); // en el cruce sigue valiendo como antes (llegarANivel, relieve.js)
    r.ancho = Math.min(ancho(r), m);
    r[4] = Math.min(r[4], m);
    n++;
  }
  return n;
}
