// Choques del auto contra lo sólido del mapa (casas, paredes, cercos, postes, autos estacionados,
// tránsito, estaciones de servicio). Todo se describe como cápsulas en el plano: un segmento
// [ax, az, bx, bz, r] engordado r metros (una pared es un segmento con r de medio espesor, un
// poste un punto con el radio del poste, un auto un segmento a lo largo con medio ancho de radio).
// El auto propio es su planta, 4,41 × 1,96 m (car.js): un rectángulo de esquinas redondeadas armado
// con cuatro bordes de 0,3 m de radio y un núcleo por si algo llegó a pasar el borde. Con una sola
// cápsula (punta semicircular) un poste en la punta derecha lo hacía girar a la izquierda: la
// fuerza pasaba por el centro de la punta redonda, y un auto tiene el frente plano.
//
// Antes el auto era un punto y cada fuente tenía su margen fijo de ~1 m alrededor del centro: de
// costado se metía medio auto en las paredes, de punta chocaba un metro antes, y al tocar algo se
// deshacía el paso y la velocidad se daba vuelta al 19 %: rebotaba contra todo, también rozando una
// pared en paralelo. Ahora se empuja el auto afuera lo justo y sólo se saca la velocidad que va
// contra la pared (con un poco de rebote y de roce): roza y sigue, y un golpe de costado lo hace
// girar.
import { clamp } from "./physics.js";
import { entero } from "./sano.js";

export const CAR = { A: 2.2, W: 0.98, rr: 0.3 };

// Puntos más cercanos entre los segmentos P0P1 y Q0Q1 (Ericson, Real-Time Collision Detection 5.1.9).
export function segments(ax, az, bx, bz, cx, cz, dx, dz) {
  const ux = bx - ax,
    uz = bz - az,
    vx = dx - cx,
    vz = dz - cz,
    wx = ax - cx,
    wz = az - cz;
  const a = ux * ux + uz * uz,
    e = vx * vx + vz * vz,
    f = vx * wx + vz * wz;
  let s, t;
  if (a < 1e-9 && e < 1e-9) s = t = 0;
  else if (a < 1e-9) {
    s = 0;
    t = clamp(f / e, 0, 1);
  } else {
    const c = ux * wx + uz * wz;
    if (e < 1e-9) {
      t = 0;
      s = clamp(-c / a, 0, 1);
    } else {
      const b = ux * vx + uz * vz,
        den = a * e - b * b;
      s = den > 1e-9 ? clamp((b * f - c * e) / den, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = clamp(-c / a, 0, 1);
      } else if (t > 1) {
        t = 1;
        s = clamp((b - c) / a, 0, 1);
      }
    }
  }
  const px = ax + ux * s,
    pz = az + uz * s,
    qx = cx + vx * t,
    qz = cz + vz * t;
  return { px, pz, qx, qz, d: Math.hypot(px - qx, pz - qz) };
}

// Partes del auto en el plano: [ax, az, bx, bz, r] (p.h = rumbo: adelante es (sin h, -cos h),
// la derecha (cos h, sin h)).
export function carShape(p, car = CAR) {
  const fx = Math.sin(p.h),
    fz = -Math.cos(p.h),
    rx = -fz,
    rz = fx;
  const P = (side, ahead) => [p.x + rx * side + fx * ahead, p.z + rz * side + fz * ahead];
  const a = car.A - car.rr,
    w = car.W - car.rr,
    core = car.W - car.rr - 0.05;
  return [
    [...P(-w, a), ...P(w, a), car.rr],
    [...P(-w, -a), ...P(w, -a), car.rr],
    [...P(-w, -a), ...P(-w, a), car.rr],
    [...P(w, -a), ...P(w, a), car.rr],
    [...P(0, -(car.A - core)), ...P(0, car.A - core), core],
  ];
}

// Contacto entre el auto y una cápsula: el más profundo de sus partes, con la normal (del
// obstáculo hacia el auto), la profundidad y el punto.
export function contact(p, o, car = CAR) {
  // Lejos: nada que mirar (con una manzana de paredes alrededor es casi todo).
  const R = Math.hypot(car.A, car.W) + o[4],
    mx = Math.min(o[0], o[2]) - R,
    mz = Math.min(o[1], o[3]) - R;
  if (p.x < mx || p.z < mz || p.x > Math.max(o[0], o[2]) + R || p.z > Math.max(o[1], o[3]) + R) return null;
  // Un estacionado que ya se hundió (parked.js) es más chico ahí.
  const est = o[5]?.mv?.huecos?.length ? o[5].mv : null,
    ya = mordido(car.huecos, o, carShape(p, car), [o], p, car, est, est);
  if (ya) return ya.depth > 0 ? ya : null;
  let best = null;
  // Con la misma profundidad gana la primera parte (el frente o la cola antes que los costados): de
  // frente contra una pared también toca la punta del costado, y si ganaba ésa, pegaba en la esquina.
  for (const part of carShape(p, car)) {
    const c = touch(part, o, p);
    if (c && descuenta(c, p, car, 1) && (!est || descuenta(c, est, est, -1)) && (!best || c.depth > best.depth + 1e-4)) best = c;
  }
  return best;
}

// Chapa que cede. Con `car.huecos` (un arreglo; sin él todo es rígido, como antes; `car.paso`, cada cuánto se
// llama: 1/120 s si no se dice) un golpe de más de CEDE m/s no se para en un paso:
// la chapa se hunde como un resorte que no vuelve y el auto sigue entrando mientras frena. A RIGIDEZ rad/s, contra una pared a
// 40 km/h entra ~15 cm y a 80, 35. Lo hundido queda como un hueco de la planta (en los ejes del auto: a adelante, s a la derecha), así lo chocado
// queda metido en la trompa y no a medio metro.
const CEDE = 4,
  RIGIDEZ = 46;
/** Lo hundido de un auto donde lo tocan en (x, z) con la normal (nx, nz) que lo empuja. */
export function hueco(p, huecos, x, z, nx, nz) {
  if (!huecos?.length) return 0;
  const fx = Math.sin(p.h),
    fz = -Math.cos(p.h),
    a = (x - p.x) * fx + (z - p.z) * fz,
    s = -(x - p.x) * fz + (z - p.z) * fx,
    na = nx * fx + nz * fz,
    ns = -nx * fz + nz * fx;
  let d = 0;
  for (const e of huecos) {
    const k = clamp((na * e.na + ns * e.ns - 0.5) / 0.35, 0, 1);
    if (!k) continue;
    const q = -a * e.ns + s * e.na,
      lejos = Math.max(e.t0 - q, q - e.t1, 0);
    d = Math.max(d, e.d * k * (1 - Math.min(1, lejos / 0.35)));
  }
  return d;
}
// Mientras la chapa cede contra algo, la normal es la del primer golpe y lo que se metieron se mide a lo largo de ella. Con los dos
// frentes medio metro adentro uno del otro, el contacto más hondo pasaba a ser el de las puntas, de costado: a 130 km/h el auto salía
// por el lado del camión que tenía adelante.
function mordido(huecos, con, A, B, p, carP, q = null, carQ = null, lado = 1) {
  const e = huecos?.find((e) => e.vivo > 0 && e.con === con);
  if (!e) return null;
  const nx = e.nx * lado,
    nz = e.nz * lado,
    mide = (partes) => {
      const m = [Infinity, -Infinity, Infinity, -Infinity];
      for (const [ax, az, bx, bz, r] of partes)
        for (const [x, z] of [[ax, az], [bx, bz]]) {
          const n = x * nx + z * nz,
            t = -x * nz + z * nx;
          m[0] = Math.min(m[0], n - r);
          m[1] = Math.max(m[1], n + r);
          m[2] = Math.min(m[2], t - r);
          m[3] = Math.max(m[3], t + r);
        }
      return m;
    };
  const a = mide(A),
    b = mide(B),
    t0 = Math.max(a[2], b[2]),
    t1 = Math.min(a[3], b[3]);
  if (t1 - t0 < 0.05) return null;
  const t = (t0 + t1) / 2,
    en = (n, t) => [n * nx - t * nz, n * nz + t * nx],
    [x, z] = en(a[0], t),
    c = { nx, nz, depth: b[1] - a[0], x, z, tope: Math.min(0.3, A[0][4]) + Math.min(0.3, B[0][4]) - 0.06, o: [...en(b[1], b[2]), ...en(b[1], b[3]), 0] };
  descuenta(c, p, carP, 1);
  if (q) descuenta(c, q, carQ, -1);
  return c;
}
// Le resta a un contacto lo que ese auto ya tiene hundido ahí. false: no se tocan.
function descuenta(c, p, car, lado) {
  const d = hueco(p, car.huecos, c.x, c.z, c.nx * lado, c.nz * lado);
  c.hay = (c.hay || 0) + d;
  return (c.depth -= d) > 0;
}
// Suma `d` al hueco de ese lugar. t0, t1: hasta dónde llega lo que lo hunde, a lo largo de la chapa desde el punto.
function hunde(p, huecos, c, lado, d, t0, t1, con, v) {
  if (!(d > 0)) return;
  const fx = Math.sin(p.h),
    fz = -Math.cos(p.h),
    a = (c.x - p.x) * fx + (c.z - p.z) * fz,
    s = -(c.x - p.x) * fz + (c.z - p.z) * fx,
    na = lado * (c.nx * fx + c.nz * fz),
    ns = lado * (-c.nx * fz + c.nz * fx),
    q = -a * ns + s * na;
  // La tangente del mundo (-nz, nx) puede ir al revés que la del auto: para el que recibe (lado -1) se da vuelta.
  const [u0, u1] = lado > 0 ? [t0, t1] : [-t1, -t0];
  let e = huecos.find((e) => na * e.na + ns * e.ns > 0.9 && q > e.t0 - 0.3 && q < e.t1 + 0.3);
  if (!e) {
    e = { na, ns, c: a * na + s * ns, t0: q + u0, t1: q + u1, d: 0 };
    if (huecos.push(e) > 8) huecos.shift();
  }
  e.t0 = Math.min(e.t0, q + u0);
  e.t1 = Math.max(e.t1, q + u1);
  e.d += d;
  e.v = Math.max(e.v || 0, v);
  // Contra qué y con qué normal: vale mientras siga cediendo (pasos).
  Object.assign(e, { con, nx: c.nx * lado, nz: c.nz * lado, vivo: 6 });
}
const pasa = (huecos) => huecos?.forEach((e) => e.vivo > 0 && e.vivo--);
// Hasta dónde llega un obstáculo a lo largo de la chapa, desde el punto del golpe (un poste, su radio; una pared, todo el frente).
function tramo(c, o) {
  const tx = -c.nz,
    tz = c.nx,
    a = (o[0] - c.x) * tx + (o[1] - c.z) * tz,
    b = (o[2] - c.x) * tx + (o[3] - c.z) * tz,
    // Un cabezal redondeado apoya con parte de su radio.
    r = 0.7 * o[4];
  return [clamp(Math.min(a, b) - r, -2.4, 0), clamp(Math.max(a, b) + r, 0, 2.4)];
}

function touch(k, o, p) {
  let q = segments(k[0], k[1], k[2], k[3], o[0], o[1], o[2], o[3]);
  const depth = k[4] + o[4] - q.d;
  if (depth <= 0) return null;
  // Paralelos (de frente contra una pared, el costado contra un estacionado): el punto más cercano
  // sale en una punta y el golpe de frente hacía girar el auto como si pegara con la esquina. Se usa
  // el medio de lo que se superponen.
  const ux = k[2] - k[0],
    uz = k[3] - k[1],
    vx = o[2] - o[0],
    vz = o[3] - o[1],
    lu = ux * ux + uz * uz,
    lv = vx * vx + vz * vz;
  if (lu > 1e-6 && lv > 1e-6 && Math.abs(ux * vz - uz * vx) < 0.05 * Math.sqrt(lu * lv)) {
    const s0 = ((o[0] - k[0]) * ux + (o[1] - k[1]) * uz) / lu,
      s1 = ((o[2] - k[0]) * ux + (o[3] - k[1]) * uz) / lu,
      a = Math.max(0, Math.min(s0, s1)),
      b = Math.min(1, Math.max(s0, s1));
    if (b > a) {
      const s = (a + b) / 2,
        px = k[0] + ux * s,
        pz = k[1] + uz * s,
        t = clamp(((px - o[0]) * vx + (pz - o[1]) * vz) / lv, 0, 1),
        qx = o[0] + vx * t,
        qz = o[1] + vz * t;
      q = { px, pz, qx, qz, d: Math.hypot(px - qx, pz - qz) };
    }
  }
  let nx, nz;
  if (q.d > 1e-4) {
    nx = (q.px - q.qx) / q.d;
    nz = (q.pz - q.qz) / q.d;
  } else {
    // Los ejes se cruzan: la normal es la del obstáculo, del lado donde está el centro del auto.
    const ox = o[2] - o[0],
      oz = o[3] - o[1],
      l = Math.hypot(ox, oz);
    if (l < 1e-6) {
      nx = p.x - o[0];
      nz = p.z - o[1];
      const m = Math.hypot(nx, nz) || 1;
      nx /= m;
      nz /= m;
    } else {
      nx = -oz / l;
      nz = ox / l;
      if ((p.x - o[0]) * nx + (p.z - o[1]) * nz < 0) {
        nx = -nx;
        nz = -nz;
      }
    }
  }
  // tope: lo que puede entrar la chapa sin que se crucen los ejes de los bordes (la normal se daría vuelta y lo escupía para el otro
  // lado); el núcleo es más gordo, pero manda el borde.
  return { nx, nz, depth, x: q.px - nx * k[4], z: q.pz - nz * k[4], tope: Math.min(k[4], 0.3) + Math.min(o[4], 0.3) - 0.06 };
}

/**
 * Un cuerpo para los choques: `vel(x, z)` es la velocidad de su punto (x, z), `inv(x, z, nx, nz)` lo
 * que cede ese punto a un impulso unitario en (nx, nz) (1/m más lo que gira), `apply(x, z, jx, jz)`
 * le da el impulso ahí y `shift(dx, dz)` lo corre. `m` reparte cuánto se corre cada uno.
 * flat: el auto en el plano ({ x, z, vx, vz, yaw }) con masa m e inercia de guiñada I (kg·m²); el
 * auto propio rígido usa el de rigid.js `body`, que además se ladea y cabecea con el golpe.
 */
export function flat(p, m = 1200, I = 1.93 * m) {
  return {
    m,
    vel: (x, z) => [p.vx - (p.yaw || 0) * (z - p.z), p.vz + (p.yaw || 0) * (x - p.x)],
    inv(x, z, nx, nz) {
      if (p.yaw === undefined) return 1 / m;
      const a = (x - p.x) * nz - (z - p.z) * nx;
      return 1 / m + (a * a) / I;
    },
    apply(x, z, jx, jz) {
      p.vx += jx / m;
      p.vz += jz / m;
      if (p.yaw !== undefined) p.yaw += ((x - p.x) * jz - (z - p.z) * jx) / I;
    },
    shift(dx, dz) {
      p.x += dx;
      p.z += dz;
    },
  };
}

/**
 * El cuerpo rígido del auto propio (rigid.js `body`) para golpes en que la chapa cede: la fuerza sube con lo que se aplasta (capó, motor)
 * y casi no lo clava de trompa. Toda a la altura del paragolpes, una Hilux a 80 contra una pared levantaba la cola 57 cm y a 130, 1,4 m.
 */
export function blando(p, cuerpo) {
  if (p.rb) {
    // El capó, para lo que pasa abajo de un camión (`debajo`): con el alto y el largo de la ficha alcanza.
    const C = p.rb.C;
    cuerpo.trompa = { alto: (C.tall ?? 1.45) * 0.66 + (C.ride || 0), largo: 0.235 * (C.len ?? 4.45) };
    cuerpo.aplasta = (x, z, jx, jz) => {
      const [a, , b] = p.rb.W;
      cuerpo.apply(x, z, jx, jz);
      p.rb.W[0] = a + (p.rb.W[0] - a) * 0.35;
      p.rb.W[2] = b + (p.rb.W[2] - b) * 0.35;
    };
  }
  return cuerpo;
}

// Un contacto c (normal de B hacia A, punto, profundidad) entre A y B (B null: lo fijo del mapa).
// Los separa según las masas y les da el impulso en el punto: el que corresponde a la velocidad del
// punto contra la normal (con el rebote) y el roce de Coulomb a lo largo. Con el impulso en el punto
// (y no en el centro) un golpe de costado o en una punta hace girar. Devuelve la velocidad del golpe.
// blando (chapa que cede): { suma(metros), centro: [x, z] de A, otro: el de B }.
function impulse(c, A, B, restitution, friction, blando = null) {
  if (blando) {
    const v = cede(c, A, B, friction, blando);
    if (v) return v;
  }
  const share = B ? B.m / (A.m + B.m) : 1,
    d = c.depth + 1e-3;
  A.shift(c.nx * d * share, c.nz * d * share);
  B?.shift(-c.nx * d * (1 - share), -c.nz * d * (1 - share));
  const [ax, az] = A.vel(c.x, c.z),
    [bx, bz] = B ? B.vel(c.x, c.z) : [0, 0];
  const rvx = ax - bx,
    rvz = az - bz,
    vn = rvx * c.nx + rvz * c.nz;
  if (vn >= 0) return 0;
  const k = (nx, nz) => A.inv(c.x, c.z, nx, nz) + (B ? B.inv(c.x, c.z, nx, nz) : 0);
  const hit = (jx, jz) => {
    A.apply(c.x, c.z, jx, jz);
    B?.apply(c.x, c.z, -jx, -jz);
  };
  // La chapa devuelve menos cuanto más fuerte es el golpe: hasta 4 m/s, el rebote pedido; a 60 km/h, la
  // cuarta parte (el resto se va en deformarse).
  const e = restitution * Math.min(1, 4 / -vn);
  const j = (-(1 + e) * vn) / k(c.nx, c.nz);
  hit(j * c.nx, j * c.nz);
  const tx = rvx - vn * c.nx,
    tz = rvz - vn * c.nz,
    vt = Math.hypot(tx, tz);
  if (vt > 1e-4) {
    const ux = tx / vt,
      uz = tz / vt,
      jt = Math.min(friction * j, vt / k(ux, uz));
    hit(-jt * ux, -jt * uz);
  }
  return -vn;
}

// Un paso de un golpe fuerte con la chapa cediendo: entra lo que alcanza a entrar y frena con la fuerza de lo ya hundido. Devuelve la
// velocidad del golpe, o 0 si es flojo o no queda nada por hundir (sigue el choque rígido).
function cede(c, A, B, friction, blando) {
  // El que choca con una punta apoya con toda la chapa aplastada, no con un punto: el brazo es más corto (con el punto, un árbol en
  // una punta a 130 lo dejaba girando a 800°/s).
  const PASO = blando.paso || 1 / 120,
    brazo = ([x, z]) => {
    const t = 0.4 * ((c.x - x) * -c.nz + (c.z - z) * c.nx);
    return [c.x + c.nz * t, c.z - c.nx * t];
  };
  const pa = brazo(blando.centro),
    pb = B && brazo(blando.otro),
    va = A.vel(...pa),
    vb = B ? B.vel(...pb) : [0, 0],
    rx = va[0] - vb[0],
    rz = va[1] - vb[1],
    vn = rx * c.nx + rz * c.nz,
    cabe = c.tope - c.hay;
  if (vn > -CEDE || cabe < 0.01) return 0;
  const mete = Math.min(c.depth, -vn * PASO * 1.05, cabe),
    hondo = c.hay + mete;
  blando.suma(mete, -vn);
  const share = B ? B.m / (A.m + B.m) : 1,
    d = c.depth - mete;
  A.shift(c.nx * d * share, c.nz * d * share);
  B?.shift(-c.nx * d * (1 - share), -c.nz * d * (1 - share));
  const k = (x, z) => A.inv(...pa, x, z) + (B ? B.inv(...pb, x, z) : 0),
    hit = (jx, jz) => {
      (A.aplasta || A.apply)(...pa, jx, jz);
      B?.apply(...pb, -jx, -jz);
    };
  const fuerza = RIGIDEZ ** 2 * Math.max(1000, Math.min(A.m, B ? B.m : A.m)),
    afloja = k(c.nx, c.nz),
    // Lo que falta frenar para no pasarse de lo que cabe en el paso que viene (a 130 km/h son 30 cm por paso).
    justo = (-vn - (cabe - mete) / PASO) / afloja,
    j = Math.min(-vn / afloja, Math.max(justo, fuerza * hondo * PASO));
  hit(j * c.nx, j * c.nz);
  const tx = rx - vn * c.nx,
    tz = rz - vn * c.nz,
    vt = Math.hypot(tx, tz);
  if (vt > 1e-4) {
    const jt = Math.min(friction * j, vt / k(tx / vt, tz / vt));
    hit((-jt * tx) / vt, (-jt * tz) / vt);
  }
  return -vn;
}

/**
 * Saca el auto de los obstáculos y corrige su velocidad. `restitution` es el rebote (0,1: un auto
 * casi no rebota), `friction` el roce contra la pared, `body` el cuerpo del auto (flat por defecto).
 * Un obstáculo con un sexto elemento (un auto estacionado, barrio.js) se mueve si `push(o)` devuelve
 * su cuerpo (parked.js): se empujan según las masas. `log`: un arreglo donde anotar cada golpe (el daño y las
 * pruebas): `tramo`, hasta dónde llega lo chocado a los costados del punto; `sigue`, la chapa ya venía cediendo ahí.
 * Con `car.huecos` la chapa cede (arriba). Devuelve la velocidad del golpe más fuerte
 * (m/s contra la normal), para el sonido o el daño.
 */
export function resolve(p, obstacles, { restitution = 0.1, friction = 0.35, car = CAR, body = flat(p), push = null, log = null } = {}) {
  let impact = 0;
  pasa(car.huecos);
  for (let pass = 0; pass < 4; pass++) {
    let any = false;
    for (const o of obstacles) {
      const c = contact(p, o, car);
      if (!c) continue;
      any = true;
      const other = (o[5] && push?.(o)) || null,
        t = tramo(c, o),
        sigue = c.hay > 0.01,
        // Un estacionado también se hunde: se lo reparten.
        he = car.huecos && other?.huecos,
        suma = (d, v) => {
          hunde(p, car.huecos, c, 1, he ? d * 0.45 : d, ...t, o, v);
          if (he) hunde(o[5].mv, he, c, -1, d * 0.55, ...t, p, v);
        },
        blando = car.huecos && { suma, paso: car.paso, centro: [p.x, p.z], otro: [(o[0] + o[2]) / 2, (o[1] + o[3]) / 2] },
        v = impulse(c, body, other, restitution, friction, blando);
      // Lo que se chocó se abolla (parked.js).
      if (v > 2 && !sigue) other?.hit?.(c, v);
      impact = Math.max(impact, v);
      // Para las pruebas (survey/manejo-web.mjs): con qué se chocó.
      if (log && v > 0) log.push({ o: o.slice(0, 5).map((x) => +x.toFixed(2)), parked: !!o[5], v: +v.toFixed(2), n: [+c.nx.toFixed(2), +c.nz.toFixed(2)], at: [+c.x.toFixed(2), +c.z.toFixed(2)], tramo: t, sigue });
    }
    if (!any) break;
  }
  return impact;
}

// ¿Los rectángulos de dos autos no se tocan seguro? (ejes separadores). El tránsito pregunta miles de veces por segundo y casi siempre es no.
function separados(p, q, a, b) {
  const dx = q.x - p.x,
    dz = q.z - p.z,
    R = Math.hypot(a.A, a.W) + Math.hypot(b.A, b.W);
  if (dx * dx + dz * dz > R * R) return true;
  const s = Math.sin(p.h),
    c = Math.cos(p.h),
    S = Math.sin(q.h),
    C = Math.cos(q.h),
    k = Math.abs(s * S + c * C),
    j = Math.abs(s * C - c * S);
  return (
    Math.abs(dx * s - dz * c) > a.A + b.A * k + b.W * j ||
    Math.abs(dx * c + dz * s) > a.W + b.A * j + b.W * k ||
    Math.abs(dx * S - dz * C) > b.A + a.A * k + a.W * j ||
    Math.abs(dx * C + dz * S) > b.W + a.A * j + a.W * k
  );
}

// Contacto entre dos autos (la planta de cada uno): el más profundo, con la normal de q hacia p.
export function pair(p, q, carP = CAR, carQ = CAR) {
  if (separados(p, q, carP, carQ)) return null;
  if (carP.huecos?.length || carQ.huecos?.length) {
    const A = carShape(p, carP),
      B = carShape(q, carQ),
      ya = mordido(carP.huecos, q.kind ? q : carQ.kind ? carQ : q, A, B, p, carP, q, carQ) || mordido(carQ.huecos, p, A, B, p, carP, q, carQ, -1);
    if (ya) return ya.depth > 0 ? ya : null;
  }
  let best = null;
  for (const o of carShape(q, carQ)) {
    const c = contact(p, o, carP);
    if (c && descuenta(c, q, carQ, -1) && (!best || c.depth > best.depth)) (best = c), (c.o = o);
  }
  return best;
}

/**
 * Choque entre dos autos que se mueven (el propio contra uno del tránsito): se separan según sus
 * masas y se cambian un impulso en el punto de contacto, con giro de los dos (inercias de guiñada
 * ip, iq en kg·m²) y roce entre las chapas. Cada uno con { x, z, h, vx, vz, yaw }; `body` es el
 * cuerpo de p si no es el plano (el auto propio rígido). Devuelve la velocidad del golpe (m/s
 * contra la normal) o 0 si no se tocan.
 */
export function crash(p, q, { mp = 1200, mq = 1200, ip = 1750, iq = 1750, restitution = 0.15, friction = 0.3, carP = CAR, carQ = CAR, body = null, log = null } = {}) {
  // Uno con la velocidad en NaN pasaba todas las comparaciones de abajo y se la contagiaba al otro: del tránsito al auto propio, y pantalla negra.
  if (!entero(p) || !entero(q)) return 0;
  pasa(carQ.huecos);
  const cp = body || flat(p, mp, ip),
    cq = flat(q, mq, iq),
    // El remolque es otro objeto en cada paso: se lo reconoce por su planta.
    con = q.kind ? q : carQ.kind ? carQ : q,
    especial = carP.huecos && (debajo(p, q, cp, cq, carP, carQ, con, log) ?? rozando(p, q, cp, cq, carP, carQ, con, log));
  if (especial != null) return especial;
  const c = pair(p, q, carP, carQ);
  if (!c) return 0;
  const t = tramo(c, c.o),
    sigue = c.hay > 0.01;
  // Lo hundido se reparte: el costado y la cola ceden más que la trompa. Una moto no se hunde: se la lleva por delante.
  const hp = carP.huecos,
    hq = mq > 400 ? carQ.huecos : null,
    parte = hp && hq ? (mq > 4 * mp ? 0.9 : mp > 4 * mq ? 0.1 : 0.45) : hp ? 1 : 0;
  const suma = (d, v) => {
    if (hp) hunde(p, hp, c, 1, d * parte, ...t, con, v);
    if (hq) hunde(q, hq, c, -1, d * (1 - parte), ...t, p, v);
  };
  const v = impulse(c, cp, cq, restitution, friction, (hp || hq) && { suma, paso: carP.paso, centro: [p.x, p.z], otro: [q.x, q.z] });
  // Como en resolve: el golpe contra otro auto (para el daño y las pruebas).
  if (log && v > 0) log.push({ auto: true, v: +v.toFixed(2), n: [+c.nx.toFixed(2), +c.nz.toFixed(2)], at: [+c.x.toFixed(2), +c.z.toFixed(2)], tramo: t, sigue });
  return v;
}

// Hasta dónde llega una planta (centro, rumbo, medias medidas) a lo largo de (nx, nz): [desde, hasta].
function extremos(p, car, nx, nz) {
  const s = Math.sin(p.h),
    c = Math.cos(p.h),
    m = p.x * nx + p.z * nz,
    r = car.A * Math.abs(nx * s - nz * c) + car.W * Math.abs(nx * c + nz * s);
  return [m - r, m + r];
}

// Rozarse: dos que pasan de costado con menos de ROCE m de encimados. Con el choque de siempre se enganchaban de las puntas: 19 cm encimados
// a 130 contra uno a 40 eran un golpe de 108 km/h que tiraba al auto de costado a 36 km/h (y la Hilux terminaba volcando). Acá las chapas se
// raspan a todo lo largo: algo de freno, un empujón para afuera y un hundido parejo en el costado, sin engancharse.
const ROCE = 0.32,
  RASPA = 42000; // N con ROCE de encimado
function rozando(p, q, A, B, carP, carQ, con, log) {
  const hs = carP.huecos,
    vx = p.vx - q.vx,
    vz = p.vz - q.vz,
    v = Math.hypot(vx, vz);
  let r = hs.roce;
  if (r && r.con !== con) return null;
  if (!r) {
    if (B.m < 400 || v < 8 || separados(p, q, carP, carQ)) return null;
    // Cada uno derecho para donde va el choque: cruzados no es un roce.
    const recto = (o) => Math.abs(Math.sin(o.h) * vx - Math.cos(o.h) * vz) / v;
    if (recto(p) < 0.94 || recto(q) < 0.94) return null;
    r = { con, nx: -vz / v, nz: vx / v, e: null };
    if ((p.x - q.x) * r.nx + (p.z - q.z) * r.nz < 0) (r.nx = -r.nx), (r.nz = -r.nz);
  }
  const { nx, nz } = r,
    a = extremos(p, carP, nx, nz),
    b = extremos(q, carQ, nx, nz),
    entra = b[1] - a[0],
    // A lo largo: lo que están uno al lado del otro.
    ta = extremos(p, carP, -nz, nx),
    tb = extremos(q, carQ, -nz, nx),
    t0 = Math.max(ta[0], tb[0]),
    t1 = Math.min(ta[1], tb[1]);
  if (!hs.roce) {
    if (entra <= 0 || entra > ROCE || t1 <= t0) return null;
    hs.roce = r;
  } else if (entra <= 0 || t1 <= t0 || entra > ROCE + 0.18) {
    hs.roce = null;
    return entra > 0 && t1 > t0 ? null : 0;
  }
  const PASO = carP.paso || 1 / 120,
    t = (t0 + t1) / 2,
    n = a[0] + entra / 2,
    x = n * nx - t * nz,
    z = n * nz + t * nx,
    fuerza = RASPA * Math.min(1, entra / ROCE),
    va = A.vel(x, z),
    vb = B.vel(x, z),
    vn = (va[0] - vb[0]) * nx + (va[1] - vb[1]) * nz,
    tx = va[0] - vb[0] - vn * nx,
    tz = va[1] - vb[1] - vn * nz,
    vt = Math.hypot(tx, tz) || 1,
    // Para afuera hasta 2,5 m/s; el roce de chapa contra chapa, 0,45, con el brazo de la mitad (agarra en todo el costado, no en una punta).
    j = Math.max(0, Math.min(fuerza * PASO, (2.5 - vn) / (1 / A.m + 1 / B.m))),
    jt = Math.min(0.45 * fuerza * PASO, (0.5 * vt) / (1 / A.m + 1 / B.m)),
    medio = (o) => {
      const d = ((x - o.x) * -nz + (z - o.z) * nx) * 0.75;
      return [x + nz * d, z - nx * d];
    };
  A.apply(...medio(p), nx * j - (tx / vt) * jt, nz * j - (tz / vt) * jt);
  B.apply(...medio(q), -nx * j + (tx / vt) * jt, -nz * j + (tz / vt) * jt);
  // Lo hundido, parejo, en los dos. Crece con lo que van pasando.
  const c = { nx, nz, x, z },
    l = (t1 - t0) / 2,
    falta = Math.min(0.03, Math.max(0, entra * 0.6 - (r.d || 0)));
  r.d = (r.d || 0) + falta;
  const pone = (o, h, lado) => {
    if (!h) return;
    const k = lado > 0 ? "e" : "eq";
    if (r[k] && h.includes(r[k])) {
      // Ya está: se alarga y se ahonda.
      const fx = Math.sin(o.h),
        fz = -Math.cos(o.h),
        e = r[k],
        s = -((x - o.x) * fx + (z - o.z) * fz) * e.ns + (-(x - o.x) * fz + (z - o.z) * fx) * e.na;
      e.t0 = Math.min(e.t0, s - l);
      e.t1 = Math.max(e.t1, s + l);
      e.d += falta / 2;
    } else {
      hunde(o, h, c, lado, Math.max(0.01, falta / 2), -l, l, lado > 0 ? con : p, 5);
      r[k] = h[h.length - 1];
      if (r[k]) r[k].roce = true; // sin nada hundido no hay qué marcar
    }
  };
  pone(p, hs, 1);
  pone(q, carQ.huecos, -1);
  // Cuánto se siente: lo que de verdad empuja, no la velocidad a la que pasan.
  const golpe = 1.2 + 3.2 * Math.min(1, entra / ROCE),
    sigue = r.toco;
  r.toco = true;
  log?.push({ auto: true, roce: true, v: +golpe.toFixed(2), n: [+nx.toFixed(2), +nz.toFixed(2)], at: [+x.toFixed(2), +z.toFixed(2)], tramo: [-l, l], sigue: !!sigue });
  return golpe;
}

// Meterse abajo de un camión o de un acoplado. carQ.bajo (choque-transito.js): { alto: del piso a la caja, lados: [desde, hasta] a lo largo, donde de costado no hay
// ruedas }.
// A.trompa (`blando`): { alto, largo } del capó. La trompa pasa por abajo casi sin resistencia hasta que el parabrisas llega a la caja: ahí para.
const ABAJO = 42000, // N: lo que frena el capó raspando (a 40 km/h entra el capó entero)
  PARANTES = 0.42; // m que se hunde el techo como mucho
function debajo(p, q, A, B, carP, carQ, con, log) {
  const hs = carP.huecos;
  let e = hs.bajo;
  if (e?.dentro && e.con !== con) return null;
  if (!e?.dentro) {
    if (!carQ.bajo || !A.trompa || A.trompa.alto > carQ.bajo.alto - 0.05 || separados(p, q, carP, carQ)) return null;
    const fx = Math.sin(p.h),
      fz = -Math.cos(p.h),
      gx = Math.sin(q.h),
      gz = -Math.cos(q.h),
      de = fx * gx + fz * gz; // 1: atrás, mirando para el mismo lado
    let nx, nz;
    if (de > 0.6 && (p.x - q.x) * gx + (p.z - q.z) * gz < -carQ.A * 0.8) [nx, nz] = [-gx, -gz];
    else if (carQ.bajo.lados && Math.abs(de) < 0.6) {
      const a = (p.x - q.x) * gx + (p.z - q.z) * gz + de * carP.A;
      if (a < carQ.bajo.lados[0] || a > carQ.bajo.lados[1]) return null;
      const s = Math.sign(-(p.x - q.x) * gz + (p.z - q.z) * gx) || 1;
      [nx, nz] = [-gz * s, gx * s];
    } else return null;
    // De trompa: de cola o cruzado no hay capó que pase.
    if (nx * fx + nz * fz > -0.7) return null;
    // Tiene que ir para ahí, y no recién ahora: si ya estaba metido de otra manera, lo resuelve lo de siempre.
    if ((p.vx - q.vx) * nx + (p.vz - q.vz) * nz > -1.5 || extremos(q, carQ, nx, nz)[1] - extremos(p, carP, nx, nz)[0] > 1) return null;
    e = { con, nx, nz, na: nx * fx + nz * fz, ns: -nx * fz + nz * fx, d: 0, v: 0, dentro: true };
  }
  // El lado de la caja, que se mueve con ella.
  const giro = e.hq === undefined ? 0 : q.h - e.hq,
    k = Math.cos(giro),
    g = Math.sin(giro);
  if (giro) [e.nx, e.nz] = [e.nx * k - e.nz * g, e.nx * g + e.nz * k];
  e.hq = q.h;
  const { nx, nz } = e,
    a = extremos(p, carP, nx, nz),
    b = extremos(q, carQ, nx, nz),
    ta = extremos(p, carP, -nz, nx),
    tb = extremos(q, carQ, -nz, nx),
    t0 = Math.max(ta[0], tb[0]),
    t1 = Math.min(ta[1], tb[1]),
    entra = b[1] - a[0];
  if (entra <= 0 || t1 - t0 < 0.2) {
    e.dentro = false;
    return hs.bajo === e ? 0 : null;
  }
  const nuevo = hs.bajo !== e;
  if (nuevo) hs.bajo = e;
  const PASO = carP.paso || 1 / 120,
    t = (t0 + t1) / 2,
    n = a[0] + Math.min(entra, 0.6),
    // Agarra con todo el ancho que entró: el brazo, corto.
    tp = p.x * -nz + p.z * nx,
    tm = tp + (t - tp) * 0.6,
    x = n * nx - tm * nz,
    z = n * nz + tm * nx,
    va = A.vel(x, z),
    vb = B.vel(x, z),
    vn = (va[0] - vb[0]) * nx + (va[1] - vb[1]) * nz,
    largo = A.trompa.largo,
    afloja = A.inv(x, z, nx, nz) + B.inv(x, z, nx, nz);
  e.largo = largo;
  // En los ejes del auto, para dibujarlo.
  const s0 = -((n * nx - t0 * nz - p.x) * -Math.cos(p.h)) + (n * nz + t0 * nx - p.z) * Math.sin(p.h),
    s1 = -((n * nx - t1 * nz - p.x) * -Math.cos(p.h)) + (n * nz + t1 * nx - p.z) * Math.sin(p.h);
  e.s0 = Math.min(e.s0 ?? 9, s0, s1);
  e.s1 = Math.max(e.s1 ?? -9, s0, s1);
  let golpe = 0;
  if (vn < 0) {
    const hondo = Math.max(0, entra - largo),
      queda = largo + PARANTES - entra;
    let F = entra > e.d - 0.02 ? ABAJO * Math.min(1, (t1 - t0) / 1.2) : ABAJO * 0.4;
    if (hondo) F += RIGIDEZ ** 2 * Math.max(1000, A.m) * hondo;
    const justo = queda > 0 ? (-vn - queda / PASO) / afloja : -vn / afloja,
      j = Math.min(-vn / afloja, Math.max(justo, F * PASO)),
      apl = A.aplasta || A.apply;
    apl(x, z, nx * j, nz * j);
    B.apply(x, z, -nx * j, -nz * j);
    // Adentro, la caja lo agarra de costado.
    const tx = va[0] - vb[0] - vn * nx,
      tz = va[1] - vb[1] - vn * nz,
      vt = Math.hypot(tx, tz);
    if (vt > 1e-3) {
      const jt = Math.min(0.3 * j, (0.5 * vt) / afloja);
      A.apply(x, z, (-jt * tx) / vt, (-jt * tz) / vt);
      B.apply(x, z, (jt * tx) / vt, (jt * tz) / vt);
    }
    e.v = Math.max(e.v, -vn);
    golpe = hondo && !e.duro ? -vn : nuevo ? Math.min(7, -vn * 0.5) : -vn * 0.15;
  }
  if (entra > largo + PARANTES) A.shift(nx * (entra - largo - PARANTES), nz * (entra - largo - PARANTES));
  e.d = Math.max(e.d, Math.min(entra, largo + PARANTES));
  if (golpe > 0.3) {
    // Dos golpes de verdad: cuando entra y cuando el parabrisas llega a la caja.
    const duro = entra > largo && !e.duro;
    if (duro) e.duro = true;
    log?.push({ auto: true, abajo: true, v: +golpe.toFixed(2), n: [+nx.toFixed(2), +nz.toFixed(2)], at: [+x.toFixed(2), +z.toFixed(2)], tramo: [t0 - t, t1 - t], sigue: !nuevo && !duro });
  }
  return golpe;
}

// Rectángulo (centro, eje u = (ux, uz) unitario, medias medidas) como cuatro paredes finas.
export function box(out, cx, cz, ux, uz, hu, hv, r = 0.05) {
  const vx = -uz,
    vz = ux;
  const pts = [
    [cx + ux * hu + vx * hv, cz + uz * hu + vz * hv],
    [cx - ux * hu + vx * hv, cz - uz * hu + vz * hv],
    [cx - ux * hu - vx * hv, cz - uz * hu - vz * hv],
    [cx + ux * hu - vx * hv, cz + uz * hu - vz * hv],
  ];
  for (let k = 0; k < 4; k++) out.push([...pts[k], ...pts[(k + 1) % 4], r]);
}
