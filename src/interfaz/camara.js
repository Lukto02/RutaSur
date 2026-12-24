// La cámara de afuera no atraviesa paredes: se acorta el brazo entre el auto y la cámara. Sin three.js (pruebas en node).

/** Lo que cuenta como pared de world.obstacles: tramos largos y finos (no postes, árboles ni autos). */
export const esPared = (o) => o[4] < 0.3 && !o[5] && Math.hypot(o[2] - o[0], o[3] - o[1]) > 1.2;

/**
 * Cuánto del brazo de (px, pz) a (cx, cz) se puede usar, de 0 a 1, quedando a `aire` m de las paredes. Mira tres rayos (al
 * medio y a los costados de la cámara): con uno solo, pegada a una pared, el borde de la imagen la cortaba.
 */
export function brazo(px, pz, cx, cz, paredes, aire = 0.35) {
  const dx = cx - px,
    dz = cz - pz,
    L = Math.hypot(dx, dz);
  if (L < 0.01) return 1;
  let k = 1;
  const nx = (-dz / L) * aire,
    nz = (dx / L) * aire;
  for (const s of [0, 1, -1])
    for (const [ax, az, bx, bz] of paredes) {
      // Los rayos del costado salen del auto y se abren hasta la cámara.
      const ux = dx + nx * s,
        uz = dz + nz * s,
        wx = bx - ax,
        wz = bz - az,
        den = ux * wz - uz * wx;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((ax - px) * wz - (az - pz) * wx) / den,
        q = ((ax - px) * uz - (az - pz) * ux) / den;
      if (t > 0 && t < k + aire / L && q >= -0.01 && q <= 1.01) k = Math.min(k, Math.max(0, t - aire / L));
    }
  return k;
}
/**
 * Los lados de los vehículos altos (camión, colectivo, combi: más de 5,6 m de largo) a menos de R m, como paredes para `brazo`. Por
 * arriba de un auto la cámara pasa; adentro de un camión no se veía nada. lift: sólo los de la misma altura.
 */
export function altos(autos, px, pz, R, lift = 0) {
  const out = [];
  const caja = (x, z, h, A, W) => {
    const s = Math.sin(h),
      c = Math.cos(h),
      q = [[A, W], [A, -W], [-A, -W], [-A, W]].map(([a, w]) => [x + s * a + c * w, z - c * a + s * w]);
    // El auto propio encajado contra el camión: ahí no cuenta (el rayo sale de adentro).
    const a = (px - x) * s - (pz - z) * c,
      w = (px - x) * c + (pz - z) * s;
    if (Math.abs(a) < A && Math.abs(w) < W) return;
    for (let i = 0; i < 4; i++) out.push([...q[i], ...q[(i + 1) % 4], 0.1]);
  };
  for (const o of autos) {
    if (!(o.len > 5.6) || Math.abs(o.x - px) + Math.abs(o.z - pz) > R + o.len * 2 || Math.abs((o.lift || 0) - lift) > 3) continue;
    if (o.shape) caja(o.x, o.z, o.h, o.shape.A, o.shape.W);
    if (o.tr && o.trShape) caja(o.tr.x, o.tr.z, o.tr.h, o.trShape.A, o.trShape.W);
  }
  return out;
}
/**
 * Cuánto hay que subir la cámara (de `ojo` a `cam` de alto, `largo` m atrás) para que el terreno del medio no tape el auto.
 * piso(t): alto del suelo a la fracción t del auto a la cámara. Con tope: atrás de un cerro no se va a las nubes.
 */
export function asomar(ojo, cam, piso, tope = 5) {
  let falta = 0;
  for (const t of [0.35, 0.5, 0.65, 0.8, 0.92]) falta = Math.max(falta, ojo + (piso(t) + 0.35 - ojo) / t - cam);
  return Math.min(tope, falta);
}
/** El brazo se acorta enseguida (~0,05 s) y se estira de a poco (~0,6 s): al pasar una columna de pared no bombea. */
export const seguir = (antes, ahora, dt) => antes + (ahora - antes) * (1 - Math.exp(-dt * (ahora < antes ? 22 : 1.8)));

// ---------- De una cámara a otra ----------
const suavisimo = (t) => {
    const u = Math.min(1, Math.max(0, t));
    return u * u * u * (u * (6 * u - 15) + 10);
  },
  por = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ],
  // El giro del auto (rumbo h, + a la derecha) como cuaternión.
  rumbo = (h) => [0, -Math.sin(h / 2), 0, Math.cos(h / 2)],
  girado = ([x, y, z], h) => {
    const s = Math.sin(h),
      c = Math.cos(h);
    return [c * x - s * z, y, s * x + c * z];
  },
  entre = (a, b, k) => {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    if (d < 0) (b = b.map((x) => -x)), (d = -d);
    const w = Math.acos(Math.min(1, d)),
      s = Math.sin(w),
      p = s < 1e-4 ? 1 - k : Math.sin((1 - k) * w) / s,
      q = s < 1e-4 ? k : Math.sin(k * w) / s;
    return a.map((x, i) => p * x + q * b[i]);
  };

/**
 * Une la cámara de este cuadro con la que mandaba antes cuando cambia de una a otra (la tecla C, mirar atrás en la del capó, la foto) y
 * cuando el auto aparece en otro lado. Lo guardado va en los ejes del auto: en el medio del cambio, el auto puede ir doblando a 100.
 * Mientras no hay un cambio no toca nada: manejando, la cámara es la de siempre.
 */
export class Enlace {
  constructor() {
    this.cual = null;
    this.viene = null; // { pos, q, fov, t, dura }
    this.ultima = null;
  }
  /**
   * cual: qué cámara manda (null: la maneja otro, no se une nada). auto: { x, y, z, h }. cam: { pos, q, fov } del mundo.
   * Devuelve la cámara unida, o null si va la que vino.
   */
  paso(dt, cual, auto, cam, { salto = false, aire = 0 } = {}) {
    const loc = (c) => ({ pos: girado([c.pos[0] - auto.x, c.pos[1] - auto.y, c.pos[2] - auto.z], -auto.h), q: por(rumbo(-auto.h), c.q), fov: c.fov });
    if (cual === null) return (this.cual = this.viene = this.ultima = null);
    const a = loc(cam);
    if (salto && this.cual !== null) {
      // Apareció en otro lado: la cámara llega desde un poco más atrás y más arriba, y se apoya.
      const [x, y, z] = a.pos;
      this.viene = Math.hypot(x, z) > 30 ? null : { pos: [x * 1.55, y + 2.6, z * 1.55], q: por(a.q, [-0.085, 0, 0, 0.9964]), fov: a.fov + 7, t: 0, dura: 0.85 };
    } else if (this.cual !== null && cual !== this.cual && this.ultima) {
      const alto = Math.max(Math.abs(this.ultima.pos[1]), Math.abs(a.pos[1]));
      this.viene = { ...this.ultima, t: 0, dura: alto > 30 ? 1.25 : 0.6 };
    }
    this.cual = cual;
    const V = this.viene;
    let r = a;
    if (V) {
      V.t += dt;
      const k = suavisimo(V.t / V.dura);
      if (k >= 1) this.viene = null;
      else {
        // Subiendo a la aérea, el alto va por proporción: parejo en metros, arrancaba como un cohete.
        const y0 = Math.max(0.5, V.pos[1]),
          y1 = Math.max(0.5, a.pos[1]),
          y = y0 * (y1 / y0) ** k,
          f = Math.abs(y1 - y0) > 4 ? (y - y0) / (y1 - y0) : k,
          cruza = V.pos[2] * a.pos[2] < 0 ? 0.9 * Math.sin(Math.PI * k) : 0; // de la trompa a la cola, por arriba del techo
        r = { pos: [V.pos[0] + (a.pos[0] - V.pos[0]) * f, y + cruza, V.pos[2] + (a.pos[2] - V.pos[2]) * f], q: entre(V.q, a.q, k), fov: V.fov + (a.fov - V.fov) * k };
      }
    }
    this.ultima = r;
    if (r === a) return null;
    const p = girado(r.pos, auto.h);
    return { pos: [p[0] + auto.x, Math.max(aire, p[1] + auto.y), p[2] + auto.z], q: por(rumbo(auto.h), r.q), fov: r.fov };
  }
}
/** Cuánto dio vuelta la cabeza al mirar atrás, de 0 a 1: ~0,3 s, sin saltos si se suelta en el medio. s: { x, v }. */
export function darVuelta(s, quiere, dt) {
  const h = Math.min(dt, 0.1),
    w = 15,
    d = s.x - (quiere ? 1 : 0),
    k = (s.v + w * d) * h,
    e = Math.exp(-w * h);
  s.x = (quiere ? 1 : 0) + (d + k) * e;
  s.v = (s.v - w * k) * e;
  if (Math.abs(s.x - (quiere ? 1 : 0)) < 1e-3 && Math.abs(s.v) < 0.02) (s.x = quiere ? 1 : 0), (s.v = 0);
  return s.x;
}
