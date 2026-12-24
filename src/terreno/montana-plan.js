// Dónde va cada piedra de la montaña: afloramientos en los cortes y las laderas paradas, el derrumbe al pie del talud, lo suelto en la
// banquina, la malla de contención, la cuneta empedrada y lo que hay donde un arroyo cruza la ruta (vado, badén o alcantarilla).
// Sin three.js (pruebas en montana-plan.test.js); lo dibuja montana-vista.js.
//
// Todo sale del relieve ya cortado (relieve.js): `suelo` es la malla que se ve. Nada cae en la calzada: cada piedra se mide con su
// radio contra el borde y contra las demás calles (`libre`). El azar sale del lugar: la misma tesela da siempre lo mismo.
import { at, chains } from "../rutas/roadside-plan.js";

const PASO = 4,
  // Topes por tesela.
  MAX = { afloran: 1100, piedras: 3200, cantos: 1500 };
export const BANQUINA = 1.25;
const RUTAS = new Set(["trunk", "primary", "secondary", "tertiary", "minor", "track"]),
  ASFALTO = new Set(["trunk", "primary", "secondary", "tertiary"]);
const sm = (a, b, x) => ((x = Math.min(1, Math.max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x));
/** Azar de un lugar (0 a 1), según el metro donde cae y un número. */
export const azarDe = (x, z, n = 0) => {
  let h = Math.imul(Math.round(x * 4) ^ 0x5bd1e995, 0x27d4eb2d) ^ Math.imul(Math.round(z * 4) + n * 7919, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
const sorteo = (semilla) => () => {
  semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// Ruido suave a lo largo de la ruta: los derrumbes van de a manchones.
const ola = (d, f) => {
  const a = Math.floor(d / 23);
  const v = (k) => azarDe(k * 3.25, f);
  return v(a) + (v(a + 1) - v(a)) * sm(0, 1, d / 23 - a);
};

/**
 * o: { roads (con ancho [4], dirt, bridge, vado), height(x, z): lo que se pisa, suelo(x, z): lo que se ve, inside(x, z), libre(x, z, pad): sin
 * calzada ni casa, enAgua(x, z), geo (geologia.js), arroyos: relief.streams, muros: el plan de muros.js, seco: región árida,
 * semilla }. Generador (cede cada tanto). Devuelve { afloran, piedras, cantos, mallas, cunetas, cruces, choca }.
 */
export function* planMontana({ roads, height, suelo, inside, libre, enAgua = () => false, geo, arroyos = [], muros = [], seco = false, vados = null, semilla = 1 }) {
  const rand = sorteo(semilla),
    afloran = [],
    piedras = [],
    cantos = [],
    mallas = [],
    cunetas = [],
    choca = [];
  const pendiente = (x, z, r = 2.5) => {
    const gx = (suelo(x + r, z) - suelo(x - r, z)) / (2 * r),
      gz = (suelo(x, z + r) - suelo(x, z - r)) / (2 * r),
      l = Math.hypot(gx, 1, gz);
    return { nx: -gx / l, ny: 1 / l, nz: -gz / l, tan: Math.hypot(gx, gz) };
  };
  // Los muros de contención ya puestos (muros.js): ahí no va piedra al pie ni malla.
  const conMuro = new Set();
  for (const m of muros) if (m.que === "corte") for (const p of m.puntos) conMuro.add(Math.round((p.x + p.nx * p.hw) / 6) + "," + Math.round((p.z + p.nz * p.hw) / 6));
  const hayMuro = (x, z) => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (conMuro.has(Math.round(x / 6) + a + "," + (Math.round(z / 6) + b))) return true;
    return false;
  };
  const rutas = chains(roads, (r) => RUTAS.has(r[5]) && !r.ramp && !r.bridge && !r.viaduct && !r.bajo && !r.tunnel && (r.campo ?? 1) > 0.5);
  const lados = [];
  // 1. Cada lado de cada ruta, cada 4 m: cuánto sube el corte.
  for (const c of rutas) {
    if (c.length < 24) continue;
    const n = Math.floor(c.length / PASO),
      tierra = !!c.segs[0].dirt,
      clase = c.segs[0][5];
    for (const s of [-1, 1]) {
      const L = [];
      for (let k = 0; k <= n; k++) {
        const d = k * PASO,
          p = at(c, d),
          a = at(c, d - 3),
          b = at(c, d + 3),
          l = Math.hypot(b.x - a.x, b.z - a.z) || 1,
          nx = (-s * (b.z - a.z)) / l,
          nz = (s * (b.x - a.x)) / l,
          hw = p.seg[4] / 2,
          H = (o) => suelo(p.x + nx * (hw + o), p.z + nz * (hw + o)),
          y = height(p.x + nx * hw, p.z + nz * hw),
          q = { x: p.x, z: p.z, nx, nz, hw, y, d, k, alto: 0, parado: 0, ok: false, muro: false };
        q.ok = inside(p.x, p.z) && libre(p.x + nx * (hw + 2.4), p.z + nz * (hw + 2.4), 1.4);
        if (q.ok) {
          q.alto = Math.max(0, H(7) - y);
          q.parado = (H(6) - H(3)) / 3;
          q.muro = hayMuro(p.x + nx * hw, p.z + nz * hw);
        }
        L.push(q);
        if ((k & 31) === 31) yield true;
      }
      lados.push({ L, tierra, clase, s, id: azarDe(c.pts[0][0], c.pts[0][1], s) * 1000 });
    }
  }
  const pon = (list, q, o, along, r, extra) => {
    const x = q.x + q.nx * (q.hw + o) - q.nz * along,
      z = q.z + q.nz * (q.hw + o) + q.nx * along;
    if (!inside(x, z) || !libre(x, z, r + 0.12) || enAgua(x, z)) return null;
    const p = { x, z, y: suelo(x, z), r, yaw: rand() * 6.283, tilt: (rand() - 0.5) * 0.9, roll: (rand() - 0.5) * 0.9, k: 0.82 + 0.36 * rand(), ...extra };
    list.push(p);
    // Con lo que llega a la altura del paragolpes se choca; lo chico, no.
    if (r > 0.42 && o < 14) choca.push([x, z, r * 0.8]);
    return p;
  };
  // 2. Al pie del corte. Primero se cuenta, para repartir el tope por toda la tesela y no gastarlo en la primera ruta.
  const cuantas = (l, q) => (q.ok && !q.muro && q.alto > 1.2 && q.parado > 0.45 ? Math.min(11, 1 + q.alto * 1.1) * (0.25 + 1.6 * ola(q.d, l.id) ** 2) : 0);
  let total = 0;
  for (const l of lados) for (const q of l.L) total += cuantas(l, q);
  const cabe = Math.min(1, (MAX.piedras * 0.75) / Math.max(1, total));
  for (const l of lados)
    for (const q of l.L) {
      if ((q.k & 15) === 15) yield true;
      const m = cuantas(l, q) * cabe;
      for (let n = Math.floor(m + rand()); n > 0; n--) {
        // En la cuneta y contra el pie; las grandes ruedan más, las de la banquina son de un puño.
        const u = rand(),
          r = 0.05 + 0.34 * u ** 3.2,
          o = r > 0.14 ? 1.5 + r + 1.7 * rand() : rand() < 0.3 ? 0.25 + r + 1.1 * rand() : 1.3 + 2 * rand();
        pon(piedras, q, o, (rand() - 0.5) * PASO, r);
      }
      // Un derrumbe cada tanto: el abanico entero, con bloques, que no pasa de la banquina.
      if (m > 0 && q.alto > 3 && q.parado > 0.7 && azarDe(q.x, q.z, 3) < 0.016 && piedras.length < MAX.piedras) {
        const ancho = 3 + 3.5 * rand();
        for (let n = 0; n < 46; n++) {
          const v = rand(),
            r = 0.09 + 0.62 * rand() ** 3,
            along = (rand() + rand() - 1) * ancho * (1.15 - 0.7 * v);
          pon(piedras, q, Math.max(1.35 + r, 1.7 + 5.5 * v), along, r);
        }
      }
      // Bloques que salen del corte. El centro va metido en la pared.
      if (q.ok && !q.muro && q.alto > 2 && q.parado > 0.6 && afloran.length < MAX.afloran * 0.6 && rand() < 0.55) {
        const o = 3.4 + Math.min(6, q.alto / Math.max(0.7, q.parado)) * rand(),
          r = 0.8 + 2 * rand() ** 1.7,
          x = q.x + q.nx * (q.hw + o + r * 0.5) - q.nz * (rand() - 0.5) * PASO,
          z = q.z + q.nz * (q.hw + o + r * 0.5) + q.nx * (rand() - 0.5) * PASO;
        aflora(x, z, r, 1.2);
      }
    }
  function aflora(x, z, r, pad) {
    const e = pendiente(x, z);
    if (1 - e.ny < geo.umbral * 0.8 || !inside(x, z) || !libre(x, z, r * 1.25 + pad) || enAgua(x, z)) return false;
    // A lo largo de la curva de nivel y hundida: la cara de arriba, a ras de la ladera; la de abajo, al aire.
    const l = Math.hypot(e.nx, e.nz) || 1,
      hunde = r * (0.3 + 0.25 * rand()),
      cx = x - (e.nx / l) * hunde,
      cz = z - (e.nz / l) * hunde;
    afloran.push({
      x: cx, z: cz, y: suelo(cx, cz) - r * (geo.forma === 1 ? 0.12 : 0.1),
      yaw: Math.atan2(e.nx, e.nz) + (rand() - 0.5) * 0.5, r, alto: (geo.forma === 1 ? 0.75 : 1) * (0.8 + 0.6 * rand()), largo: 1 + 0.9 * rand(), k: 0.88 + 0.24 * rand(),
    });
    return true;
  }
  // 3. Las laderas de alrededor (hasta ~230 m): donde está parado, asoma la roca; más grande cuanto más lejos y más parado.
  const total3 = lados.reduce((s, l) => s + l.L.length, 0),
    tiros = Math.min(6, (MAX.afloran * 7) / Math.max(1, total3));
  for (const l of lados)
    for (const q of l.L) {
      if ((q.k & 15) === 15) yield true;
      if (afloran.length >= MAX.afloran) break;
      for (let n = Math.floor(tiros + rand()); n > 0; n--) {
        const o = 9 + 220 * rand() ** 1.6,
          along = (rand() - 0.5) * PASO,
          x = q.x + q.nx * (q.hw + o) - q.nz * along,
          z = q.z + q.nz * (q.hw + o) + q.nx * along;
        if (!inside(x, z)) continue;
        const e = pendiente(x, z, 4),
          st = 1 - e.ny;
        if (rand() > sm(geo.umbral * 0.75, geo.umbral + 0.16, st) * 0.8) continue;
        aflora(x, z, (1.1 + 3.4 * rand() ** 1.8) * (0.8 + 0.6 * sm(20, 160, o)), 2);
      }
    }
  yield true;
  // 4. Malla de contención y cuneta: tramos seguidos.
  for (const l of lados) {
    const tramo = (v, min, f) => {
      let a = -1;
      for (let k = 0; k <= l.L.length; k++) {
        if (k < l.L.length && v(l.L[k])) {
          if (a < 0) a = k;
        } else if (a >= 0) {
          if (k - a >= min) f(l.L.slice(a, k));
          a = -1;
        }
      }
    };
    if (l.tierra || !ASFALTO.has(l.clase)) continue;
    // Uno de cada tres cortes altos y parados, de a paños de 60 m.
    tramo((q) => q.ok && !q.muro && q.alto > 4.5 && q.parado > 0.95 && azarDe(Math.floor(q.d / 60) * 5, l.id, 9) < (l.clase === "tertiary" ? 0.12 : 0.36), 5, (puntos) => {
      const filas = puntos.map((q) => {
        const fila = [];
        let o = 2.9,
          ant = -Infinity;
        for (let m = 0; m < 9; m++, o += 1.1) {
          const x = q.x + q.nx * (q.hw + o),
            z = q.z + q.nz * (q.hw + o),
            y = suelo(x, z);
          if (m > 3 && y - ant < 0.5) break;
          fila.push([x - q.nx * 0.16, y + 0.12, z - q.nz * 0.16]);
          ant = y;
        }
        return fila;
      });
      const alto = Math.min(...filas.map((g) => g.length));
      if (alto >= 4) mallas.push(filas.map((g) => g.slice(0, alto)));
    });
    // Cuneta empedrada o de hormigón al pie del corte, de a tramos de 240 m.
    const que = (q) => azarDe(Math.floor(q.d / 240) * 5, l.id, 5);
    for (const [tipo, desde, hasta] of [["piedra", 0, 0.32], ["hormigon", 0.32, 0.5]])
      tramo((q) => q.ok && !q.muro && q.alto > 1.4 && que(q) >= desde && que(q) < hasta, 6, (puntos) => cunetas.push({ tipo, puntos }));
    yield true;
  }
  // 5. Donde un arroyo cruza la ruta, y su lecho.
  const cruces = [];
  for (const s of arroyos) {
    const P = s.pts;
    for (let k = 1; k < P.length; k++) {
      if ((k & 15) === 0) yield true;
      const [ax, az] = P[k - 1],
        [bx, bz] = P[k];
      if (!inside((ax + bx) / 2, (az + bz) / 2)) continue;
      for (const r of roads) {
        if (!RUTAS.has(r[5]) || r.bridge || r.ramp || r.tunnel || r.bajo || (r.campo ?? 1) < 0.5) continue;
        const ex = r[2] - r[0],
          ez = r[3] - r[1],
          D = (bx - ax) * ez - (bz - az) * ex;
        if (Math.abs(D) < 1e-6) continue;
        const t = ((r[0] - ax) * ez - (r[1] - az) * ex) / D,
          u = ((r[0] - ax) * (bz - az) - (r[1] - az) * (bx - ax)) / D;
        if (t < 0 || t >= 1 || u < 0 || u >= 1) continue;
        const x = ax + (bx - ax) * t,
          z = az + (bz - az) * t,
          L = Math.hypot(ex, ez),
          l = Math.hypot(bx - ax, bz - az),
          cruza = Math.abs(D) / (L * l);
        if (cruza < 0.45 || cruces.some((c) => Math.hypot(c.x - x, c.z - z) < 25)) continue;
        const azar = azarDe(x, z, 11),
          chico = s.c.w < 5,
          // El mapa dice "ford" en algunos; los demás, como se resuelven acá: en el camino de tierra se pasa por el agua; en la
          // ruta chica de zona seca, un badén; en la grande, alcantarilla.
          // Con el relieve de verdad (relieve.js, vados) el camino baja al arroyo y el agua que lo cruza es la del arroyo: acá no se dibuja nada.
          // Antes era una lámina pintada a la altura del camino, más alta que el agua de los costados.
          real = vados?.some((q) => Math.hypot(q.x - x, q.z - z) < 8),
          vado = vados ? chico && seco && !r.dirt && !["trunk", "primary", "track"].includes(r[5]) && azar < 0.5 : !!r.vado || (chico && (r.dirt || r[5] === "track") && azar < 0.75) || (chico && seco && !["trunk", "primary"].includes(r[5]) && azar < 0.5),
          agua = s.water[k - 1] + (s.water[k] - s.water[k - 1]) * t;
        if (real || (!vado && s.c.w >= 5)) continue; // un río no entra en un caño: ahí falta el puente, no una alcantarilla
        cruces.push({ que: vado ? "vado" : "alcantarilla", x, z, dx: ex / L, dz: ez / L, sx: (bx - ax) / l, sz: (bz - az) / l, hw: r[4] / 2, ancho: Math.max(3, s.c.w * 1.6), agua, tierra: !!r.dirt, seco: !!vados || (seco && azar < 0.6) });
      }
    }
  }
  // Cantos rodados: el arroyo cerca de la ruta o el que la acompaña.
  const cerca = (x, z) => rutas.some((c) => c.pts.some(([a, b], k) => k && Math.abs(a - x) < 400 && Math.abs(b - z) < 400 && distancia(x, z, c.pts[k - 1], c.pts[k]) < 110));
  for (const s of arroyos) {
    let largo = 0;
    for (let k = 1; k < s.pts.length; k++) {
      if ((k & 7) === 0) yield true;
      const [ax, az] = s.pts[k - 1],
        [bx, bz] = s.pts[k],
        L = Math.hypot(bx - ax, bz - az) || 1,
        mx = (ax + bx) / 2,
        mz = (az + bz) / 2;
      largo += L;
      if (cantos.length >= MAX.cantos || !inside(mx, mz) || !cerca(mx, mz)) continue;
      for (let n = Math.floor((L / 10) * (10 + 6 * ola(largo, 7)) + rand()); n > 0; n--) {
        const t = rand(),
          lado = rand() < 0.5 ? -1 : 1,
          // Casi todas en la orilla; algunas, en medio de la corriente.
          o = rand() < 0.22 ? (rand() - 0.5) * s.c.w : lado * (s.c.w / 2 - 0.2 + 2.6 * rand() ** 1.4),
          r = 0.1 + 0.5 * rand() ** 2.6,
          x = ax + (bx - ax) * t - ((bz - az) / L) * o,
          z = az + (bz - az) * t + ((bx - ax) / L) * o;
        if (!libre(x, z, r + 1.2)) continue;
        cantos.push({ x, z, y: suelo(x, z), r, yaw: rand() * 6.283, tilt: (rand() - 0.5) * 0.5, roll: (rand() - 0.5) * 0.5, k: 0.8 + 0.4 * rand() });
        if (r > 0.42) choca.push([x, z, r * 0.8]);
      }
    }
  }
  return { afloran, piedras, cantos, mallas, cunetas, cruces, choca };
}
const distancia = (x, z, [ax, az], [bx, bz]) => {
  const dx = bx - ax,
    dz = bz - az,
    t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(ax + dx * t - x, az + dz * t - z);
};
