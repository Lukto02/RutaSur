// Que un dato roto del auto propio (NaN) no apague la pantalla. Una cuenta que da NaN se contagia sola: de la velocidad a la posición, de ahí
// a la cámara, y como todo se suaviza desde el cuadro anterior no vuelve nunca. Pasó en el Obelisco: pantalla negra hasta recargar.
// Esto no arregla la causa: vuelve al último lugar bueno y dice qué dato se rompió, para encontrarla.

const RAPIDOS = ["x", "z", "h", "vx", "vz", "yaw", "steer", "throttle", "brake", "rpm"],
  // Lo que la física arma de nuevo si falta (rigid.js, caja.js, gomas.js) o vuelve a escribir en el próximo paso.
  REHACE = ["rb", "goma", "motor", "rueda", "wslip", "push"];

/** ¿Tiene posición y velocidad de verdad? Sirve para cualquier auto (collide.js, `crash`). */
export const entero = (p) => Number.isFinite(p.x + p.z + p.h + p.vx + p.vz + (p.yaw ?? 0)); // con || un giro en NaN pasaba por 0

const roto = (v, hondo = 0) =>
  typeof v === "number" ? Number.isNaN(v) : !!v && typeof v === "object" && hondo < 3 && (Array.isArray(v) ? v : Object.values(v)).some((q) => roto(q, hondo + 1));

export class Sano {
  bueno = null;
  avisos = 0;
  /** Después de la física. Con todo en orden guarda dónde está y devuelve null; si no, lo repone y devuelve los nombres de lo que estaba roto. */
  mira(p) {
    const rb = p.rb;
    let bien = !rb || Number.isFinite(rb.P[0] + rb.P[1] + rb.P[2] + rb.V[0] + rb.V[1] + rb.V[2] + rb.W[0] + rb.W[1] + rb.W[2] + rb.Q[0] + rb.Q[1] + rb.Q[2] + rb.Q[3]);
    for (const k of RAPIDOS) if (Number.isNaN(p[k])) bien = false;
    if (bien) {
      const b = (this.bueno ??= {});
      b.p = p;
      b.x = p.x;
      b.z = p.z;
      b.h = p.h;
      b.lift = p.lift || 0;
      return null;
    }
    const mal = [];
    for (const k of Object.keys(p)) {
      if (REHACE.includes(k) ? !roto(p[k]) : !Number.isNaN(p[k])) continue;
      mal.push(k);
      p[k] = REHACE.includes(k) ? undefined : 0;
    }
    // Un auto que nació roto no tiene a dónde volver: queda en 0 y main.js lo pone en la calle.
    const b = this.bueno?.p === p ? this.bueno : null;
    if (b) (p.x = b.x), (p.z = b.z), (p.h = b.h), (p.lift = b.lift);
    p.vx = p.vz = p.yaw = p.steer = 0;
    p.rb = p.push = null;
    // Los primeros con todo: si se repite en cada cuadro, no llenar la consola.
    if (this.avisos++ < 5) console.error("El auto quedó con datos rotos (" + mal.join(", ") + ") y volvió al último lugar bueno: " + (b ? `${b.x.toFixed(1)}, ${b.z.toFixed(1)}` : "ninguno"));
    return mal;
  }
}
