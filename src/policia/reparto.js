// Cómo se reparten los patrulleros (police.js los manda, patrulla.js los maneja): uno te sigue y los demás no van en fila atrás, sino por la calle de
// al lado; el corte va donde ya no hay por dónde doblar; y cuando te pierden, cada uno revisa cuadras distintas y uno se queda en la salida
// más probable. Todo sale del mapa (el grafo de city.js) y nada depende del navegador.
const { abs, hypot, max, min, sin, cos } = Math;
const clamp = (x, a, b) => max(a, min(b, x));
export const suave = (a, b, u) => a + (b - a) * clamp(u, 0, 1);

const sale = (e, n) => (e.a === n ? 1 : -1),
  otro = (e, n) => (e.a === n ? e.b : e.a);

/**
 * La calle paralela a la tuya por la que ir a la par: { x, z, evita } o null. way: lo que tenés adelante (Police.straight); lado: 1 a tu derecha,
 * -1 a tu izquierda. Es la esquina de la paralela a la altura de una de las que vas a pasar; evita: los tramos de tu calle, para no ir atrás tuyo.
 */
export function paralela(way, lado, v, sirve) {
  if (!way) return null;
  const evita = new Set(way.nodes.map(([, , e]) => e));
  if (way.e) evita.add(way.e);
  for (const [n, d, mia] of way.nodes) {
    if (d < max(35, v * 2.2)) continue;
    const dir = otro(mia, n) === mia.a ? 1 : -1,
      ux = mia.ux * dir,
      uz = mia.uz * dir;
    for (const e of n.edges) {
      if (e === mia || e.dead || e.high || !sirve(e)) continue;
      const s = sale(e, n),
        l = (e.ux * -uz + e.uz * ux) * s; // + a la derecha
      if (l * lado < 0.6) continue;
      // Hasta la primera esquina de ese lado que tenga una calle en tu dirección.
      let m = otro(e, n),
        de = e,
        largo = e.len;
      for (let k = 0; k < 3 && largo < 240; k++) {
        if (largo > 35 && m.edges.some((q) => q !== de && !q.dead && sirve(q) && (q.ux * ux + q.uz * uz) * sale(q, m) > 0.75)) return { x: m.x, z: m.z, evita };
        const sigue = m.edges.find((q) => q !== de && !q.dead && sirve(q) && (q.ux * de.ux + q.uz * de.uz) * sale(q, m) * sale(de, otro(de, m)) > 0.8);
        if (!sigue) break;
        largo += sigue.len;
        m = otro(sigue, m);
        de = sigue;
      }
    }
  }
  return null;
}

/**
 * Qué tan bueno es cortar ahí: { e, d } un lugar a d metros por tu calle; nodes: las esquinas de antes. Lo mejor es donde ya no podés doblar hace
 * rato (un puente, el medio de una cuadra larga, la autopista entre dos salidas), y en una calle angosta antes que en una ancha.
 */
export function valeCortar({ e, d }, nodes, sirve) {
  let ultima = 0;
  for (const [n, a, mia] of nodes) if (a < d && n.edges.some((q) => q !== mia && !q.dead && sirve(q) && abs(q.ux * mia.ux + q.uz * mia.uz) < 0.8)) ultima = a;
  return min(d - ultima, 220) / 110 + (e.w < 9.5 ? 0.35 : 0) + (e.w > 14 && !e.oneway ? -0.35 : 0) - d / 900;
}

/**
 * Adónde va a mirar este patrullero cuando nadie te ve: { x, z, guarda }. Calles de la zona, mejor las que quedan para donde ibas, las grandes y las
 * que no revisó nadie; nunca donde ya va otro. guarda: se queda parado mirando (uno solo, en la salida más probable).
 */
export function busqueda(pol, c, Z) {
  const L = pol.last,
    vl = hypot(L.vx || 0, L.vz || 0),
    ux = vl > 2 ? L.vx / vl : sin(L.h || 0),
    uz = vl > 2 ? L.vz / vl : -cos(L.h || 0),
    otros = pol.active.filter((o) => o !== c && !o.blocking),
    guarda = otros.length > 0 && !otros.some((o) => o.busca?.guarda) && c.orden !== 0,
    todas = [...pol.city.graph.near(Z.x, Z.z, Z.r + 40)].filter((e) => !e.dead && e.len > 10 && !e.ramp && !e.high);
  let mejor = null;
  for (let i = 0; i < 18 && todas.length; i++) {
    const e = todas[Math.floor(pol.random() * todas.length) % todas.length],
      t = 0.15 + 0.7 * pol.random(),
      x = e.ax + (e.bx - e.ax) * t,
      z = e.az + (e.bz - e.az) * t,
      dx = x - Z.x,
      dz = z - Z.z,
      d = hypot(dx, dz);
    if (d > Z.r * (guarda ? 1.25 : 1) + 20) continue;
    const rumbo = d > 1 ? (dx * ux + dz * uz) / d : 0;
    let vale = 0.55 * rumbo + 0.12 * min(e.rank || 0, 4) + 0.5 * pol.random();
    // La salida: el borde de la zona, por una calle grande y para donde ibas.
    if (guarda) vale += 0.9 * min(1, d / max(40, Z.r)) + 0.15 * min(e.rank || 0, 4);
    for (const o of otros) if (o.busca && hypot(o.busca.x - x, o.busca.z - z) < 90) vale -= 1;
    for (const r of pol.revisado) if (hypot(r[0] - x, r[1] - z) < 55) vale -= 0.5;
    if (!mejor || vale > mejor.vale) mejor = { x, z, vale, guarda };
  }
  return mejor || { x: Z.x, z: Z.z, guarda: false };
}
