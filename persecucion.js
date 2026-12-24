// La cámara de seguimiento. Sin three.js: recibe cómo se mueve el auto y devuelve dónde va la cámara y qué mira (pruebas en node).
//
// Qué la hace sentir bien: gira hacia donde el auto VA y no sólo hacia donde apunta (de costado se ve el derrape; en un trompo la
// cámara sigue de largo), con un resorte sin rebote, así que al doblar queda un poco atrás y muestra el costado de adentro; se
// acerca a la curva con la mirada, se aleja y abre el campo con la velocidad, y se inclina apenas hacia la curva.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  suave = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  vuelta = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** Resorte sin rebote, resuelto exacto: da lo mismo a 30 que a 144 cuadros. s: { x, v }; w: rapidez (1/s). */
export function resorte(s, meta, w, dt) {
  const d = s.x - meta,
    k = (s.v + w * d) * dt,
    e = Math.exp(-w * dt);
  s.x = meta + (d + k) * e;
  s.v = (s.v - w * k) * e;
  return s.x;
}

export const GIRO = 6.2, // rapidez del giro: a 1 rad/s de curva queda ~0,3 rad atrás
  DERRAPE = 0.62; // cuánto del ángulo entre rumbo y marcha toma

/** Corrimiento del giro por el derrape. Con seno: en un trompo pasa por los 180° sin saltar de lado. */
export const haciaDondeVa = (h, vx, vz) => {
  const v = Math.hypot(vx, vz);
  if (v < 3) return 0;
  const b = vuelta(Math.atan2(vx, -vz) - h);
  // Marcha atrás derecho (b cerca de 180°) el seno ya da casi cero.
  return DERRAPE * Math.sin(b) * suave(3, 10, v);
};

export class Persecucion {
  constructor() {
    this.reset(0, 0);
  }
  reset(h, y) {
    this.giro = { x: h, v: 0 };
    this.alto = { x: y, v: 0 };
    this.cuesta = { x: 0, v: 0 };
    this.empuje = { x: 0, v: 0 }; // aceleración a lo largo, filtrada (m/s²)
    this.lado = { x: 0, v: 0 }; // a lo ancho
    this.campo = { x: 58, v: 0 };
    this.lejos = { x: 0, v: 0 };
    this.antes = null;
    this.t = 0;
  }
  /**
   * auto: { h, vx, vz, y, grade, len, alto (extra), quieta (sin vibrar) }. Devuelve { giro, mira, back, high, y, look, fov, rolido, tiembla: [x, y] }:
   * la cámara va `back` m atrás según `giro` a la altura y + high, y mira el punto a `look` m adelante según `mira`.
   */
  step(dt, auto) {
    const { h, vx, vz, y, grade = 0, len = 4.4 } = auto,
      s = Math.sin(h),
      c = Math.cos(h),
      v = Math.hypot(vx, vz),
      largo = vx * s - vz * c;
    if (Math.abs(y - this.alto.x) > 4) this.alto = { x: y, v: 0 };
    // Un giro grande de golpe es un cambio de lugar, no una curva.
    if (Math.abs(vuelta(h - this.giro.x)) > 2.9 && v < 3) this.giro = { x: h, v: 0 };
    if (dt > 0) {
      dt = Math.min(dt, 0.1);
      this.t += dt;
      const p = this.antes ?? { h, largo };
      // Un choque frena a 200 m/s²: acá cuenta como una frenada fuerte (el golpe lo muestra la sacudida).
      const a = clamp((largo - p.largo) / dt, -11, 11),
        r = clamp(vuelta(h - p.h) / dt, -2.5, 2.5);
      this.antes = { h, largo };
      this.r = (this.r ?? 0) + (r - (this.r ?? 0)) * (1 - Math.exp(-dt * 10));
      resorte(this.empuje, a, 7, dt);
      resorte(this.lado, clamp(largo * this.r, -11, 11), 5, dt);
      const meta = h + haciaDondeVa(h, vx, vz);
      // Estacionando gira más tranquila; rápido, más firme.
      resorte(this.giro, this.giro.x + vuelta(meta - this.giro.x), GIRO * (0.75 + 0.35 * suave(2, 25, v)), dt);
      resorte(this.alto, y, 13, dt);
      resorte(this.cuesta, clamp(grade, -0.4, 0.4), 5, dt);
      resorte(this.campo, 58 + 15 * (1 - Math.exp(-v / 30)) + 2.6 * clamp(this.empuje.x / 6, -0.6, 1) * suave(2, 9, v), 5, dt);
      resorte(this.lejos, 1.1 * suave(5, 55, v) + 0.5 * clamp(this.empuje.x / 7, -1, 1), 4, dt);
    }
    const giro = this.giro.x,
      atras = vuelta(h - giro),
      k = auto.quieta ? 0 : 0.007 * suave(28, 62, v);
    return {
      giro,
      // Mira hacia adentro de la curva: el auto queda corrido y se ve lo que viene.
      mira: giro + clamp(atras, -0.7, 0.7) * 0.45,
      back: len / 2 + 3.95 + this.lejos.x,
      high: 2.02 + 0.12 * suave(10, 50, v) + (auto.alto || 0) - (len / 2 + 3.95 + this.lejos.x) * this.cuesta.x,
      y: this.alto.x,
      look: 9,
      lookHigh: 1.28 + (auto.alto || 0) * 0.6 + 9 * this.cuesta.x,
      fov: this.campo.x,
      rolido: -clamp(this.lado.x * 0.0034, -0.034, 0.034),
      tiembla: [k * (Math.sin(this.t * 71) + Math.sin(this.t * 113 + 1)), k * (Math.sin(this.t * 83 + 2) + Math.sin(this.t * 127))],
    };
  }
}
