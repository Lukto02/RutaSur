// Puentes, viaductos y terraplenes de las calzadas elevadas. Las alturas (rasante de cada tramo, ramas
// de los distribuidores, puentes a nivel) están en rasante.js; acá se dibuja lo que va debajo.
import { rise, deckAt } from "./rasante.js";
export { gradeRoads, rise, deckAt, compatible } from "./rasante.js";
// Lo elevado se dibuja como en la ruta: el puente propiamente dicho (lo marcado como puente en el mapa)
// es una losa de hormigón con vigas, defensas de hormigón y estribos en las puntas; las rampas de
// acceso son terraplenes de pasto con talud 1:1,7 (antes todo era un viaducto sobre pilares y la
// Panamericana en Escobar parecía una losa beige flotando sobre el campo). Donde el talud caería
// sobre otra calzada (colectoras, la otra mano), un muro de contención.
const CONCRETE = 0xa3a29c,
  CONCRETE_DARK = 0x83827c,
  CONCRETE_LIGHT = 0xc2c0b8,
  // Pasto del talud. Era 0x748a45 parejo y al sol salía verde lima, liso como una lona (RP 25 bajo la
  // Panamericana en Escobar, foto terra1: el pasto real es más oscuro y manchado). Ahora es un verde
  // más apagado y cada trozo de 6 m va en tres franjas con un tono algo distinto.
  SLOPE = 0x46602d,
  // Lo más parado que baja un talud de pasto (horizontal por vertical) cuando no entra a 1:1,7: antes 1:1, y
  // lo que no llegaba al piso era muro (2 m de pared gris bajo el talud de terra4, donde la foto tiene pasto
  // hasta la vereda). Un talud empastado aguanta 1:0,8 (51°) con geomanta; más parado, muro al pie.
  STEEPEST = 0.8;
// Viga de borde de los puentes sobre rutas. En la foto terra (Panamericana sobre la RP 25) es metálica, pintada
// de azul y más alta que la de hormigón; en otros (Gral. Paz) es de hormigón gris. OSM no dice de qué es: se
// elige por el nombre del camino (todos los tramos del mismo puente igual), una de cada tres metálica, de un
// azul o un verde de obra vial. Sólo autopistas, troncales y primarias: los puentes de calle son de hormigón.
const STEEL = [0x2e4f7c, 0x34566e, 0x3d5a45];
export function girder(r) {
  if (!["motorway", "trunk", "primary"].includes(r[5])) return null;
  const id = String(r.name || r.way || r[5]);
  let n = 7;
  for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) >>> 0;
  return n % 3 === 0 ? STEEL[(n >>> 4) % STEEL.length] : null;
}
// Tono h aclarado u oscurecido por f, con el verde y el rojo corridos por g (pasto más seco o más verde).
const shade = (h, f, g) =>
  (Math.min(255, Math.round(((h >> 16) & 255) * f * (1 + g))) << 16) |
  (Math.min(255, Math.round(((h >> 8) & 255) * f)) << 8) |
  Math.min(255, Math.round((h & 255) * f * (1 - g)));
// `green`: lote del pasto de los taludes (en world.js, el de la calle: el sombreador le pone la textura de pasto
// del terreno a los colores verdes; antes eran polígonos verde liso, captura terra4). Sin él, va en `solid`.
//
// Estribo corrido (`r.viaduct = [t0, t1]`, `r.abut = [t, inward]` en un tramo de terraplén, de `stretchAbutments` en
// world.js): OSM marca puente sólo sobre la calzada de abajo y el cono del estribo no entraba (terra6: muro gris
// de toda la altura junto a la vereda). Ese trozo del terraplén se dibuja como tablero y el estribo va en t.
//
// `joined(x, z)`: si en ese punto hay otra calzada a la misma altura (una rama que entra al puente). Ahí no van defensa,
// baranda ni columnas: cruzaban los carriles como un paredón (Circunvalación de Córdoba, -31.39762, -64.12700).
//
// `guard(a, b, o, r)`: avisa cada tramo de defensa dibujado (de a a b, a o metros del eje, r de medio espesor) para
// que choque (defensas.js).
export function span(r, a, b, pt, solid, overlaps, green = solid, joined = null, guard = null, foco = null) {
  if (r.bajo) return tableroBajo(r, a, b, pt, solid, joined, guard);
  const v = r.viaduct;
  if (!r.bridge && v && b > v[0] && a < v[1]) {
    const c0 = Math.max(a, v[0]),
      c1 = Math.min(b, v[1]);
    if (c0 > a) piece(r, a, c0, pt, solid, overlaps, green, false, joined, guard, foco);
    piece(r, c0, c1, pt, solid, overlaps, green, true, joined, guard, foco);
    if (c1 < b) piece(r, c1, b, pt, solid, overlaps, green, false, joined, guard, foco);
  } else piece(r, a, b, pt, solid, overlaps, green, !!r.bridge, joined, guard, foco);
}
// Puente corto a la altura de la calle sobre un arroyo o un canal (relieve.js, `puentesBajos`): losa, baranda de hormigón
// de 90 cm, estribos en las puntas y pilas cada 12 m hasta el fondo.
function tableroBajo(r, a, b, pt, solid, joined, guard) {
  const w = r[4] / 2,
    e = w + 0.3,
    q = (t1, o1, y1, t2, o2, y2, col) => solid.quad(pt(t1, o1, y1), pt(t2, o1, y1), pt(t2, o2, y2), pt(t1, o2, y2), col);
  q(a, -e, -0.45, b, e, -0.45, 0x6c6a64);
  for (const s of [-1, 1]) {
    const libre = (t) => {
      const [x, , z] = pt(t, s * w, 0);
      return !joined?.(x, z);
    };
    q(a, s * e, -0.45, b, s * e, 0.06, CONCRETE);
    if (!libre(a) || !libre(b)) continue;
    q(a, s * w, 0.02, b, s * w, 0.9, CONCRETE_LIGHT);
    q(a, s * w, 0.9, b, s * e, 0.9, CONCRETE_LIGHT);
    q(a, s * e, 0.06, b, s * e, 0.9, CONCRETE);
    guard?.(a, b, s * (w + 0.15), 0.15);
  }
  const pared = (t, base) => solid.quad(pt(t, -e, base[0], base[1]), pt(t, e, base[0], base[1]), pt(t, e, -0.4), pt(t, -e, -0.4), CONCRETE_DARK);
  if (r.abutA && a <= 0) pared(0.05, [-6]);
  if (r.abutB && b >= r.lengthM) pared(r.lengthM - 0.05, [-6]);
  if (r.lengthM > 16 && a > 0 && Math.floor(a / 12) !== Math.floor(b / 12)) for (const t of [b - 0.35, b]) pared(t, [-6]);
}
// Metros del tramo en [a, b) donde cae una marca cada `paso` m, contados a lo largo de todo el puente (`r.estacion`, de world.js)
// y no de cada tramo: con los tramos cortos de una curva no había ninguna pila, y con muchos seguidos se amontonaban.
function marcas(r, a, b, paso, corre = 0) {
  const [s0, sg] = r.estacion || [0, 1],
    p = s0 + sg * a,
    q = s0 + sg * b,
    lo = Math.min(p, q),
    out = [];
  for (let k = Math.ceil((lo - corre) / paso); k * paso + corre < Math.max(p, q); k++) out.push((k * paso + corre - s0) * sg);
  return out;
}
/**
 * Pila de un puente, en el metro t: dos columnas, más gruesas y más separadas entre pilas cuanto más alto va el tablero, con
 * vigas que las traban cada 18 m en las altas y el cabezal bajo las vigas. Sobre el agua baja hasta el lecho, con un cabezal de
 * pilotes al ras. H: alto del tablero sobre el suelo o el lecho.
 */
function pila(r, t, H, pt, solid, base, agua) {
  const w = r[4] / 2,
    g = Math.min(1.5, 0.6 + Math.max(0, H - 9) * 0.02),
    pata = w * 0.55,
    pie = pt(t, 0, 0, true)[1],
    arriba = pt(t, 0, 0)[1],
    caja = (o1, o2, y1, y2, m, col, oscuro = col) => {
      const P = (tt, o, y) => {
        const p = pt(tt, o, 0);
        return [p[0], y, p[2]];
      };
      for (const e of [-m, m]) solid.quad(P(t + e, o1, y1), P(t + e, o2, y1), P(t + e, o2, y2), P(t + e, o1, y2), oscuro);
      for (const o of [o1, o2]) solid.quad(P(t - m, o, y1), P(t + m, o, y1), P(t + m, o, y2), P(t - m, o, y2), col);
    };
  for (const o of [-pata, pata]) caja(o - g, o + g, pie - 0.4, arriba + base, g, 0x9a958b, 0x8a857c);
  for (let y = arriba + base - 18; y > pie + 10; y -= 18) caja(-pata, pata, y - 1.4, y, g * 0.6, 0x938e85, 0x857f76);
  caja(-w, w, arriba + base - (H > 14 ? 1.3 : 0.6), arriba + base, g + 0.1, CONCRETE, CONCRETE_DARK);
  if (agua != null && H > 7) {
    const P = (tt, o) => {
      const p = pt(tt, o, 0);
      return [p[0], agua + 0.9, p[2]];
    };
    caja(-w - 0.6, w + 0.6, agua - 1.5, agua + 0.9, g + 1.1, 0x8d897f, 0x7d796f);
    solid.quad(P(t - g - 1.1, -w - 0.6), P(t + g + 1.1, -w - 0.6), P(t + g + 1.1, w + 0.6), P(t - g - 1.1, w + 0.6), 0x99958a);
  }
}
function piece(r, a, b, pt, solid, overlaps, green, deck, joined, guard, foco) {
  const mid = (a + b) / 2,
    h = rise(r, mid);
  if (h < 0.1) return;
  const w = r[4] / 2;
  function wall(o, y, Y, col) {
    solid.quad(pt(a, o, y), pt(b, o, y), pt(b, o, Y), pt(a, o, Y), col);
  }
  function top(l, k, y, col) {
    solid.quad(pt(a, l, y), pt(b, l, y), pt(b, k, y), pt(a, k, y), col);
  }
  const [x, , z] = pt(mid, 0, 0);
  // Pedazos [p, q] del borde s donde no entra otra calzada al ras: entero si no hay nada; si no, de a 1 m.
  const free = (t, s) => {
    if (!joined) return true;
    const [px, , pz] = pt(t, s * w, 0);
    return !joined(px, pz);
  };
  const pieces = (s) => {
    if (free(a, s) && free(mid, s) && free(b, s)) return [[a, b]];
    const n = Math.max(1, Math.round(b - a)),
      out = [];
    for (let k = 0; k < n; k++) {
      const p = a + ((b - a) * k) / n,
        q = a + ((b - a) * (k + 1)) / n;
      if (n > 1 && free(p, s) && free(q, s)) out.push([p, q]);
    }
    return out;
  };
  if (!deck) {
    // Terraplén. ha, hb: altura sobre el terreno en cada punta del trozo.
    const ha = rise(r, a),
      hb = rise(r, b);
    for (const s of [-1, 1]) {
      // Sin talud donde el borde está adentro de otra calzada al ras: el filo asomaba como una raya de pasto en los carriles.
      if (joined && [a, mid, b].every((t) => {
        const [px, , pz] = pt(t, s * w, 0);
        return joined(px, pz, 0.4);
      })) continue;
      // Lugar de costado hasta otra calzada (a 0,5 m de su borde). Antes se miraban dos puntos (el pie a
      // 1,7·h y la mitad) y si cualquiera pisaba otra calle iba un muro de hormigón de toda la altura: al
      // lado de un paso bajo autopista de pueblo (RP 25 bajo la Panamericana en Escobar, foto terra) se veía
      // una pared gris donde la foto tiene pasto hasta el cordón. Ahora el talud baja 1:1,7 si entra; si
      // no, más parado, hasta 1:0,8 (STEEPEST), y sólo lo que no llega al piso así es muro, al pie.
      const full = 1.7 * Math.max(ha, hb, h);
      // Se mide en cada punta del trozo (y en el medio): con la calle de abajo en diagonal, medir sólo en el
      // medio dejaba el pie de una punta sobre el asfalto (captura terra2), y tomar el mínimo de las tres
      // ponía muro en todo el trozo pegado al estribo (terra3). Cada punta baja con su lugar: el pie del
      // talud sigue a la calle.
      const reach = (tt) => {
        for (let k = 0.5; k < full + 0.5; k += 0.5) {
          const [px, , pz] = pt(tt, s * (w + 0.6 + Math.min(k, full)), 0);
          // Una calzada más alta que el talud en ese punto no lo corta: el talud pasa por debajo, dentro
          // de su terraplén (rama pegada a la autopista o la otra mano: antes cada una cortaba a la
          // otra, quedaba un hueco y se veía de abajo el asfalto de la rama, la franja negra de terra6).
          if (overlaps(px, pz, 0.8, r, Math.max(0.3, full / 1.7 - Math.min(k, full) / 1.7 + 0.2))) return k - 0.5;
        }
        return full;
      };
      let runA = reach(a),
        runB = reach(b);
      const tight = (runA + runB) / 2 - reach(mid);
      if (tight > 0) {
        runA = Math.max(0, runA - tight);
        runB = Math.max(0, runB - tight);
      }
      if (Math.max(runA, runB) >= 1) {
        // Banquina de pasto de 60 cm y el talud hasta el piso (5 cm bajo el terreno para no titilar).
        // Sólo donde no hay otra calzada al ras: cruzaba como una raya de pasto los carriles a los que entra la rama.
        for (const [p, q] of pieces(s)) green.quad(pt(p, s * w, -0.02), pt(q, s * w, -0.02), pt(q, s * (w + 0.6), -0.02), pt(p, s * (w + 0.6), -0.02), SLOPE);
        // Defensa metálica arriba del talud (ramas y rutas; la de la autopista la pone world.js). El juego no deja
        // caer al auto de una calzada elevada: sin nada dibujado ahí, rebotaba contra una pared que no se veía.
        if ((r.ramp || r[5] !== "motorway") && Math.min(ha, hb) > 0.6)
          for (const [p, q] of pieces(s)) {
            const o = s * (w + 0.02),
              e = s * (w + 0.1);
            solid.quad(pt(p, o, 0.55), pt(q, o, 0.55), pt(q, o, 0.85), pt(p, o, 0.85), 0xaab0b3);
            solid.quad(pt(p, o, 0.85), pt(q, o, 0.85), pt(q, e, 0.83), pt(p, e, 0.83), 0xd0d4d6);
            for (let t = Math.ceil(p / 4) * 4; t < q; t += 4) {
              const f = s * (w + 0.14);
              solid.quad(pt(t - 0.05, f, -0.3), pt(t + 0.05, f, -0.3), pt(t + 0.05, f, 0.8), pt(t - 0.05, f, 0.8), 0x6f7375);
              solid.quad(pt(t, e, -0.3), pt(t, s * (w + 0.2), -0.3), pt(t, s * (w + 0.2), 0.8), pt(t, e, 0.8), 0x5d6163);
            }
            guard?.(p, q, s * (w + 0.1), 0.08);
          }
        // Pendiente (horizontal por vertical) y caída del talud en una punta de altura hh y lugar run.
        const slope = (hh, run) => Math.max(STEEPEST, Math.min(1.7, run / Math.max(hh, 0.01))),
          fall = (hh, run) => Math.min(hh, run / slope(hh, run)),
          runOf = (t) => (t === a ? runA : runB);
        const down = (t, h, k) => pt(t, s * (w + 0.6 + slope(h, runOf(t)) * fall(h, runOf(t)) * k), -0.02 - (fall(h, runOf(t)) + 0.03) * k);
        if (ha > runA + 0.1 || hb > runB + 0.1) {
          // Muro al pie: del final del talud al piso, donde ni a 1:0,8 llega.
          const off = (t, hh) => s * (w + 0.6 + slope(hh, runOf(t)) * fall(hh, runOf(t)));
          const foot = (t, hh) => pt(t, off(t, hh), -0.05 - fall(hh, runOf(t)));
          const floor = (t, hh) => pt(t, off(t, hh), -0.3, true);
          solid.quad(floor(a, ha), floor(b, hb), foot(b, hb), foot(a, ha), CONCRETE_DARK);
        }
        for (let k = 0; k < 3; k++) {
          const n = Math.abs(Math.round(mid * 3.1 + s * 7 + k * 13 + r[0] * 0.37)) % 97;
          green.quad(
            down(a, ha, k / 3),
            down(b, hb, k / 3),
            down(b, hb, (k + 1) / 3),
            down(a, ha, (k + 1) / 3),
            shade(SLOPE, 0.9 + (n % 7) * 0.03, ((n >> 3) % 5) * 0.03 - 0.03),
          );
        }
        // El pie se pierde en el suelo: cambiaba de pasto, o de pasto a arena, en una línea recta (RN 9 en el Carcarañá, Mina Clavero). uv.x va de 0
        // (tapa todo) a 1 (nada), que es lo que lee el sombreador (DESHILACHA, world.js).
        if (green.falda && ha <= runA + 0.1 && hb <= runB + 0.1) {
          const ancho = r.campo > 0.5 ? 4 : 2, // en el pueblo hay menos lugar
            pie = (t, hh, k) => pt(t, s * (w + slope(hh, runOf(t)) * fall(hh, runOf(t)) + ancho * k), 0.08, true),
            pisa = [[a, ha], [mid, h], [b, hb]].some(([t, hh]) => {
              const [px, , pz] = pie(t, hh, 1);
              return overlaps(px, pz, 0.3, r);
            });
          for (const [k0, k1] of pisa ? [] : [[0, 0.5], [0.5, 1]]) {
            const p = [pie(a, ha, k0), pie(b, hb, k0), pie(b, hb, k1), pie(a, ha, k1)];
            green.falda.tri(p[0], p[1], p[2], SLOPE, [k0, -7, k0, -7, k1, -7]);
            green.falda.tri(p[0], p[2], p[3], SLOPE, [k0, -7, k1, -7, k1, -7]);
          }
        }
      } else {
        // Muro de contención.
        wall(s * (w + 0.25), -h - 0.3, 0.06, CONCRETE_DARK);
        if (h > 0.65) {
          // El parapeto también se corta donde entra una rama, como la defensa del puente.
          for (const [p, q] of pieces(s)) {
            const e = s * (w + 0.25);
            solid.quad(pt(p, e, 0.06), pt(q, e, 0.06), pt(q, e, 0.82), pt(p, e, 0.82), CONCRETE);
            solid.quad(pt(p, s * w, 0.82), pt(q, s * w, 0.82), pt(q, e, 0.82), pt(p, e, 0.82), CONCRETE_LIGHT);
            guard?.(p, q, s * (w + 0.125), 0.125);
          }
        }
      }
    }
    return;
  }
  // Puente: losa de 25 cm, vigas al borde de 1,1 m (la cara que se ve desde abajo), defensa de hormigón. La
  // viga metálica pintada (`girder`) es más alta (1,5 m) y lleva el ala de abajo un poco más oscura.
  const steel = girder(r),
    base = steel ? -1.3 : -0.9;
  top(-w - 0.3, w + 0.3, -0.25, 0x6c6a64);
  // Lo de arriba del canto de la losa, sólo donde el borde queda libre: asomaba 6 cm como un cordón por el medio de los carriles de la otra.
  const canto = (s, e, col) => {
    for (const [p, q] of pieces(s)) solid.quad(pt(p, e, -0.3), pt(q, e, -0.3), pt(q, e, 0.06), pt(p, e, 0.06), col);
  };
  for (const s of [-1, 1]) {
    const e = s * (w + 0.3);
    if (steel) {
      wall(e, base + 0.15, -0.3, steel);
      canto(s, e, steel);
      wall(s * (w + 0.36), base, base + 0.15, shade(steel, 0.75, 0));
      top(s * (w - 0.1), s * (w + 0.36), base, shade(steel, 0.6, 0));
    } else {
      wall(e, base, -0.3, CONCRETE);
      canto(s, e, CONCRETE);
      top(s * (w - 0.1), e, base, CONCRETE_DARK);
    }
    // Defensa tipo New Jersey: cara inclinada hacia la calzada, tope y cara exterior.
    // Entera donde no hay nada al ras; si no, de a 1 m, sólo los pedazos libres.
    for (const [p, q] of pieces(s)) {
      // La cara, sobre el borde de la calzada: en línea con el muro y la metálica que siguen.
      guard?.(p, q, s * (w + 0.15), 0.15);
      const face = (o0, y0, o1, y1, col) => solid.quad(pt(p, o0, y0), pt(q, o0, y0), pt(q, o1, y1), pt(p, o1, y1), col);
      face(s * (w - 0.25), 0.02, s * w, 0.82, CONCRETE_LIGHT);
      face(s * w, 0.82, e, 0.82, CONCRETE_LIGHT);
      face(e, 0.06, e, 0.82, CONCRETE);
      // Baranda de caño arriba de la defensa.
      face(s * (w + 0.15), 1.05, s * (w + 0.15), 1.12, 0x6d7378);
    }
    // Columnas de luz sobre la defensa cada 30 m (un lado corrido 15 m del otro), de 9 m con el brazo hacia
    // la calzada: en la foto terra el puente lleva faroles arriba.
    for (const q of marcas(r, a, b, 30, s > 0 ? 15 : 0)) {
      if (!free(q, s)) continue;
      const o = s * (w + 0.12);
      solid.quad(pt(q - 0.07, o, 0.82), pt(q + 0.07, o, 0.82), pt(q + 0.07, o, 9.6), pt(q - 0.07, o, 9.6), 0x9a9fa3);
      solid.quad(pt(q, o - 0.07, 0.82), pt(q, o + 0.07, 0.82), pt(q, o + 0.07, 9.6), pt(q, o - 0.07, 9.6), 0x8a8f93);
      solid.quad(pt(q, o, 9.5), pt(q, o, 9.6), pt(q, o - s * 2.2, 9.9), pt(q, o - s * 2.2, 9.8), 0x9a9fa3);
      solid.quad(pt(q - 0.25, o - s * 2.0, 9.78), pt(q + 0.25, o - s * 2.0, 9.78), pt(q + 0.25, o - s * 2.7, 9.86), pt(q - 0.25, o - s * 2.7, 9.86), 0xe9e6d8);
      foco?.(pt(q - 0.2, o - s * 2.05, 9.78), pt(q + 0.2, o - s * 2.05, 9.78), pt(q + 0.2, o - s * 2.65, 9.84), pt(q - 0.2, o - s * 2.65, 9.84));
    }
  }
  // Gálibo: en el medio de cada tramo de puente sobre una calle, cartel amarillo con franjas negras en las dos
  // caras de la viga y dos luces rojas en el borde de abajo.
  if (r.bridge && r.lengthM > 8 && a <= r.lengthM / 2 && b > r.lengthM / 2 && h < 9 && overlaps(x, z, 0, r)) {
    const m = r.lengthM / 2;
    for (const s of [-1, 1]) {
      const e = s * (w + 0.32 + (steel ? 0.06 : 0));
      solid.quad(pt(m - 1.4, e, base + 0.25), pt(m + 1.4, e, base + 0.25), pt(m + 1.4, e, base + 0.85), pt(m - 1.4, e, base + 0.85), 0xe0b52a);
      for (let k = 0; k < 4; k++) {
        const q = m - 1.2 + k * 0.7;
        solid.quad(pt(q, e * 1.001, base + 0.3), pt(q + 0.25, e * 1.001, base + 0.3), pt(q + 0.45, e * 1.001, base + 0.8), pt(q + 0.2, e * 1.001, base + 0.8), 0x1d1d1b);
      }
      for (const q of [m - 3, m + 3])
        solid.quad(pt(q - 0.12, e, base + 0.05), pt(q + 0.12, e, base + 0.05), pt(q + 0.12, e, base + 0.25), pt(q - 0.12, e, base + 0.25), 0xd8261c);
    }
  }
  // Vigas intermedias bajo la losa.
  for (const o of [-w * 0.5, 0, w * 0.5]) {
    wall(o - 0.2, base, -0.25, CONCRETE_DARK);
    wall(o + 0.2, base, -0.25, CONCRETE_DARK);
    top(o - 0.2, o + 0.2, base, 0x5e5c57);
  }
  // Estribos: en la punta del puente que no sigue en otro tramo de puente (Panamericana sobre la RP 25 en
  // Escobar, fotos terra1 a terra5). En la foto el terraplén envuelve la punta con un cono de talud
  // (cono de derrame) que baja hasta la vereda de la calle de abajo, y del estribo se ve sólo la pared
  // en sombra bajo la losa. Antes había un muro lleno con aleros grises de 1,7·H a los costados que de
  // cerca tapaban medio cuadro, y el talud del costado de la rampa terminaba cortado en seco.
  // - A cada lado, un cuarto de cono 1:1,7 con el vértice en el borde del terraplén, que gira del
  //   talud del costado hacia adentro del puente. Donde su pie pisaría la calle de abajo (a 1 m de su
  //   borde), se corta con un murito de contención.
  // - Bajo la losa, si hay lugar, el talud sigue hacia adentro (estribo abierto) con sólo el cabezal
  //   de hormigón arriba y un murito al pie; si la calle pasa pegada, la pared del estribo, oscura.
  const abuts = r.bridge
    ? [
        [0, r.abutA && a <= 0, 1],
        [r.lengthM, r.abutB && b >= r.lengthM, -1],
      ]
    : r.abut
      ? [[r.abut[0], Math.abs(r.abut[0] - a) < 1e-6 || Math.abs(r.abut[0] - b) < 1e-6, r.abut[1]]]
      : [];
  for (const [t, edge, inward] of abuts) {
    if (!edge) continue;
    const H = rise(r, t);
    if (H < 1) continue;
    const q = (o1, o2, y1, y2, col) =>
      solid.quad(pt(t, o1, y1), pt(t, o2, y1), pt(t, o2, y2), pt(t, o1, y2), col);
    // Punto a `along` m hacia adentro del puente y `o` de costado, `drop` m bajo la calzada del estribo
    // (las alturas de pt van sobre la losa en ese punto; acá se miden desde la punta).
    const at = (along, o, drop) => {
      const tt = t + inward * along;
      return pt(tt, o, H - drop - rise(r, tt));
    };
    const ground = (along, o) => pt(t + inward * along, o, -0.05, true);
    // Cuánto puede bajar el talud desde (o0) en la dirección (cos de costado, sin hacia adentro) hasta
    // quedar a 1 m de una calle de abajo.
    const reach = (o0, c, sn, max) => {
      for (let k = 0.5; k <= max; k += 0.5) {
        const [px, , pz] = pt(t + inward * k * sn, o0 + c * k, 0);
        if (overlaps(px, pz, 1, r, H * 0.5) || r.moja?.(px, pz)) return k - 0.5;
      }
      return max;
    };
    const full = 1.7 * H;
    // Barranca: adentro del puente el suelo cae más que el del estribo y el pie del talud quedaba en el aire, una punta de
    // pasto flotando sobre el río (Mina Clavero). Sigue con su pendiente hasta tocar el suelo, a lo sumo 14 m más; si no, murito.
    const aire = (along, o, drop) => at(along, o, drop)[1] - ground(along, o)[1];
    const alPie = (o0, c, sn, R, caida) => {
      let k = R;
      while (k < R + 14 && aire(k * sn, o0 + c * k, caida(k)) > 0.05) {
        const [px, , pz] = pt(t + inward * (k + 0.5) * sn, o0 + c * (k + 0.5), 0);
        if (overlaps(px, pz, 1, r, H * 0.5) || r.moja?.(px, pz)) break;
        k += 0.5;
      }
      return k;
    };
    // Bajo la losa: estribo abierto si el talud entra al menos 1,5 m; si no, pared.
    const top = 1.7,
      most = 1.7 * (H - top),
      run = most > 1.5 ? Math.min(reach(-w, 0, 1, most), reach(0, 0, 1, most), reach(w, 0, 1, most)) : 0;
    if (run >= 1.5) {
      // 1:1,7 si entra; si no, más parado (hasta 1:0,8) antes que dejar pared.
      const g = run >= most - 0.01 ? 1.7 : Math.max(STEEPEST, run / (H - top)),
        pie = run < most - 0.01 ? run : Math.max(...[-w, 0, w].map((o) => alPie(o, 0, 1, run, (k) => top + k / g))),
        end = top + pie / g;
      q(-w - 0.3, w + 0.3, -top, base, CONCRETE);
      for (let n = 0; n < 3; n++) {
        const f0 = n / 3,
          f1 = (n + 1) / 3;
        const c = shade(SLOPE, 0.82 + n * 0.03, 0.02);
        green.quad(at(pie * f0, -w - 0.3, top + (end - top) * f0), at(pie * f0, w + 0.3, top + (end - top) * f0), at(pie * f1, w + 0.3, top + (end - top) * f1), at(pie * f1, -w - 0.3, top + (end - top) * f1), c);
      }
      if (end < H - 0.05 || aire(pie, 0, end) > 0.3) solid.quad(at(pie, -w - 0.3, end), at(pie, w + 0.3, end), ground(pie, w + 0.3), ground(pie, -w - 0.3), CONCRETE_DARK);
    } else solid.quad(pt(t, -w - 0.3, -0.4, true), pt(t, w + 0.3, -0.4, true), pt(t, w + 0.3, base), pt(t, -w - 0.3, base), CONCRETE);
    q(-w - 0.3, w + 0.3, base, base + 0.12, CONCRETE_LIGHT);
    // Conos de los costados: ocho gajos de 11,25° del costado (θ = 0) a hacia adentro (θ = 90°).
    for (const s of [-1, 1]) {
      const o0 = s * (w + 0.6),
        n = 8,
        ring = [];
      for (let k = 0; k <= n; k++) {
        const th = (k / n) * (Math.PI / 2),
          c = Math.cos(th),
          sn = Math.sin(th),
          R = reach(o0, s * c, sn, full);
        // Si el cono no entra a 1:1,7, más parado (hasta 1:0,8) para que igual llegue al pie.
        const entra = R >= full - 0.01,
          g = entra ? 1.7 : Math.max(STEEPEST, R / H);
        ring.push({ c, sn, R: entra ? alPie(o0, s * c, sn, R, (k) => k / g) : R, g });
      }
      for (let k = 0; k < n; k++) {
        const A = ring[k],
          B = ring[k + 1];
        const p = (P, rho) => at(rho * P.sn, o0 + s * rho * P.c, rho / P.g + 0.02);
        // Tres franjas pendiente abajo, como los taludes de las rampas.
        for (let m = 0; m < 3; m++) {
          const f0 = m / 3,
            f1 = (m + 1) / 3;
          // El tono cambia pendiente abajo, no de gajo a gajo (si no, desde arriba se ve un abanico).
          const col = shade(SLOPE, 0.9 + m * 0.04, m * 0.02 - 0.02);
          green.quad(p(A, A.R * f0), p(B, B.R * f0), p(B, B.R * f1), p(A, A.R * f1), col);
        }
        // Pie cortado contra la calle de abajo: murito desde el borde del cono hasta el piso.
        const vuela = (P) => P.R / P.g < H - 0.3 || aire(P.R * P.sn, o0 + s * P.R * P.c, P.R / P.g) > 0.3;
        if (vuela(A) || vuela(B))
          solid.quad(p(A, A.R), p(B, B.R), ground(B.R * B.sn, o0 + s * B.R * B.c), ground(A.R * A.sn, o0 + s * A.R * A.c), CONCRETE_DARK);
      }
    }
  }
  // Pilas, fuera de la calle de abajo: cada 18 m en un puente bajo y más separadas cuanto más alto. En la luz navegable de un
  // puente grande (puentes-grandes.js) no va ninguna, y las demás se cuentan desde el medio.
  const largo = r.estacion?.[2] ?? r.lengthM,
    alto = (t) => pt(t, 0, 0)[1] - pt(t, 0, 0, true)[1],
    H = alto(mid);
  if (largo > 30 && h > 1.2 && H > 1.2) {
    const G = r.grande;
    let ts;
    if (G) {
      const libre = G.g.luz / 2 + (G.g.costado ?? 0) - 1,
        d = (t) => Math.hypot(r[0] + ((r[2] - r[0]) * t) / r.lengthM - G.x, r[1] + ((r[3] - r[1]) * t) / r.lengthM - G.z),
        n = (t) => Math.floor((d(t) - libre) / G.g.pilas);
      ts = n(a) !== n(b) && Math.max(d(a), d(b)) > libre ? [mid] : [];
    } else ts = marcas(r, a, b, H < 10 ? 18 : H < 20 ? 27 : 36);
    for (const t of ts) {
      const s = r.estacion ? r.estacion[0] + r.estacion[1] * t : t;
      if (s < 6 || s > largo - 6) continue; // ahí está el estribo
      const [px, , pz] = pt(t, 0, 0);
      if (overlaps(px, pz, 1.5 + w * 0.5, r)) continue;
      pila(r, t, alto(t), pt, solid, base, r.agua?.(px, pz));
    }
  }
}

// Estribos corridos. OSM marca puente sólo lo que pasa sobre la calzada de abajo: en la RP 25 bajo la
// Panamericana (terra6) el puente termina a 9,8 m del eje de la 25 de Mayo, entre la vereda y el estribo quedan
// ~3 m y el cono de 6,2 m (10,5 m a 1:1,7) se cortaba con un muro gris de toda la altura. En la realidad el puente
// es más largo. Para cada estribo (abutA/abutB de un puente graduado) se mide cuánto lugar hay hacia adentro del
// puente hasta lo que pisaría el cono (`overlaps`, el mismo que usan los conos, con la vereda); si no alcanza
// para 1:1,7, el tramo de terraplén que sigue (misma clase, casi derecho) se dibuja como tablero en los metros
// que faltan (`viaduct`) y el estribo va al final (`abut`). Las alturas no cambian (el auto, `nearest` y el
// tránsito siguen igual): es sólo lo que se dibuja debajo. A lo sumo 40 m y dentro del primer tramo.
// `moja(x, z)`: agua. El cono tampoco entra ahí (en Carlos Paz eran dos discos de pasto de 18 m en medio del lago), y si la punta del puente
// quedó en el agua el tablero sigue hasta la orilla, hasta 120 m.
export function stretchAbutments(roads, overlaps, moja = null) {
  const key = (x, z) => Math.round(x * 20) + "," + Math.round(z * 20);
  const ends = new Map();
  for (const r of roads)
    for (const k of [0, 2]) {
      const kk = key(r[k], r[k + 1]);
      if (!ends.has(kk)) ends.set(kk, []);
      ends.get(kk).push(r);
    }
  for (const r of roads) {
    if (!r.bridge || r.level || !(r.abutA || r.abutB)) continue;
    const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
    if (!L) continue;
    const dx = (r[2] - r[0]) / L,
      dz = (r[3] - r[1]) / L,
      w = r[4] / 2;
    for (const [last, flag] of [
      [false, "abutA"],
      [true, "abutB"],
    ]) {
      if (!r[flag]) continue;
      const H = rise(r, last ? r.lengthM : 0);
      if (H < 2) continue;
      const ex = last ? r[2] : r[0],
        ez = last ? r[3] : r[1],
        inward = last ? -1 : 1,
        full = 1.7 * H;
      let room = full;
      search: for (let k = 0.5; k <= full; k += 0.5)
        for (const o of [-w, 0, w])
          if (overlaps(ex + inward * dx * k - o * dz, ez + inward * dz * k + o * dx, 1, r, H * 0.5) || moja?.(ex + inward * dx * k - o * dz, ez + inward * dz * k + o * dx)) {
            room = k - 0.5;
            break search;
          }
      if (room >= full - 0.01) continue;
      const q = (ends.get(key(ex, ez)) || []).find((q) => {
        if (q === r || q.bridge || q.viaduct || q[5] !== r[5]) return false;
        const start = key(q[0], q[1]) === key(ex, ez),
          Lq = Math.hypot(q[2] - q[0], q[3] - q[1]) || 1,
          ux = ((start ? q[2] - q[0] : q[0] - q[2]) / Lq),
          uz = ((start ? q[3] - q[1] : q[1] - q[3]) / Lq);
        // Sigue hacia afuera del puente: contra `inward`.
        return -inward * (ux * dx + uz * dz) > 0.9;
      });
      if (!q) continue;
      const Lq = Math.hypot(q[2] - q[0], q[3] - q[1]);
      let E = Math.min(Math.ceil(full - room), 40, Lq - 1);
      while (moja && E < Math.min(120, Lq - 1) && [-w, 0, w].some((o) => moja(ex - inward * dx * E - o * dz, ez - inward * dz * E + o * dx))) E = Math.min(E + 1, Lq - 1);
      if (E < 2) continue;
      r[flag] = false;
      if (key(q[0], q[1]) === key(ex, ez)) {
        q.viaduct = [0, E];
        q.abut = [E, -1];
      } else {
        q.viaduct = [Lq - E, Lq];
        q.abut = [Lq - E, 1];
      }
    }
  }
}
