import { SEDAN, clamp, torque } from "./physics.js";
import { roughness } from "./surface.js";
import { gomas, calentar } from "./gomas.js";
import { rebufo } from "./aire.js";
import { manual, motor, pedal } from "./caja.js";

/**
 * El auto propio como cuerpo rígido en 3D con cuatro ruedas independientes (estilo GTA IV: suspensión
 * blanda, mucho rolido y la carga de cada rueda cambia de verdad el agarre). El tránsito sigue con el
 * modelo de bicicleta de physics.js.
 *
 * - Cuerpo: posición del centro de masa, velocidad, orientación (cuaternión) y giro en 3D, con el
 *   tensor de inercia del auto (cabeceo, guiñada y rolido salen de la física, no se dibujan aparte).
 * - Cada rueda: un rayo desde su anclaje en la carrocería hacia abajo (eje de la suspensión) contra
 *   `ground(x, z)` (calle, cordón, vereda, lomo de burro, puente); resorte con precarga (la frecuencia
 *   de `hz` por eje), amortiguador más duro al extenderse, tope de compresión y la rueda que cuelga
 *   (`droop`) cuando el auto se levanta. Barra estabilizadora por eje (`arbF`, `arbR`).
 * - Cubierta por rueda con la carga de su resorte: deformación de la banda (largo de relajación
 *   SIG) que da la deriva y el resbalamiento; combinadas en un círculo de fricción con la curva de
 *   Pacejka de physics.js. Parado, la deformación es un resorte: el auto no se desliza en pendiente.
 * - Giro de cada rueda: motor (diferencial abierto: el mismo par a cada rueda del eje, la que está en
 *   el aire se dispara), frenos (sin ABS se trabán), rodadura; resuelto implícito con la cubierta
 *   (si no, a 120 Hz la rueda oscila).
 * - Carrocería: doce puntos (piso, cintura y techo) que tocan el suelo cuando vuelca.
 *
 * Interfaz con el resto del juego (collide.js, city.js, cámara, sonido): p.x, p.z (el centro del
 * modelo, a mitad de la distancia entre ejes), p.vx, p.vz, p.h, p.yaw como antes; lo de 3D queda en p.rb.
 */

const G = 9.81;
// Largo de relajación de la cubierta (m) y rigidez longitudinal (por unidad de resbalamiento).
const SIG = 0.25;
const BX = 14;

const sets = new WeakMap();
// Datos derivados de la ficha: resortes, amortiguadores, barras, inercias y puntos de la carrocería.
function setup(C) {
  let S = sets.get(C);
  if (S) return S;
  const { m, a, b, hcg, track, r } = C,
    L = a + b;
  const hz = C.hz ?? 1.5,
    hzR = hz * (C.hzR ?? 1.08),
    damp = C.damp ?? 0.4;
  const Wf = (m * G * b) / L / 2,
    Wr = (m * G * a) / L / 2;
  const corner = (front, side) => {
    const W = front ? Wf : Wr,
      f = 2 * Math.PI * (front ? hz : hzR),
      k = (f * f * W) / G;
    return {
      front,
      x: (side * track) / 2,
      z: front ? -a : b,
      W,
      k,
      c: damp * 2 * Math.sqrt((k * W) / G),
      arb: k * (front ? (C.arbF ?? 0.1) : (C.arbR ?? 0)),
      share: front ? C.front / 2 : (1 - C.front) / 2,
      bias: front ? C.bias / 2 : (1 - C.bias) / 2,
    };
  };
  const lrest = 0.25,
    droop = C.droop ?? 0.13,
    bump = C.travel ?? 0.09;
  const len = C.len ?? 4.45,
    tall = C.tall ?? 1.45,
    over = Math.max(0.3, len - L);
  // Puntos de la carrocería (en ejes del auto: x derecha, y arriba, z atrás; desde el centro de masa).
  const wB = track / 2 + 0.12,
    zf = -(a + over * 0.45),
    zr = b + over * 0.55,
    // ride: carrocería más alta o más baja que de fábrica (tune.js); el centro de masa subió con ella.
    ride = C.ride || 0,
    yb = -hcg + 0.17 + ride + Math.max(0, hcg - ride - 0.55) * 0.5,
    ys = -hcg + ride + tall * 0.6,
    yt = tall + ride - hcg;
  const shell = [
    [-wB, yb, zf], [wB, yb, zf], [-wB, yb, zr], [wB, yb, zr],
    [-wB, ys, zf * 0.85], [wB, ys, zf * 0.85], [-wB, ys, zr * 0.85], [wB, ys, zr * 0.85],
    [-wB * 0.8, yt, -0.9], [wB * 0.8, yt, -0.9], [-wB * 0.8, yt, 0.9], [wB * 0.8, yt, 0.9],
  ];
  S = {
    w: [corner(true, -1), corner(true, 1), corner(false, -1), corner(false, 1)],
    lrest,
    droop,
    bump,
    yH: -hcg + r + lrest,
    ray: lrest + droop + r,
    // Inercias en ejes del auto: x (cabeceo), y (guiñada), z (rolido).
    I: [0.95 * C.iz, C.iz, 0.6 * m * (track / 2) ** 2 * (tall / 1.45)],
    // Del centro de masa al centro del modelo (a mitad de los ejes), en z del auto.
    zo: (b - a) / 2,
    shell,
    rc: C.rc ?? 0.05,
  };
  sets.set(C, S);
  return S;
}

// Matriz de rotación (por filas) del cuaternión q = [x, y, z, w].
function matrix([x, y, z, w]) {
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
    2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
    2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y),
  ];
}
const mul = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];
const tmul = (R, v) => [R[0] * v[0] + R[3] * v[1] + R[6] * v[2], R[1] * v[0] + R[4] * v[1] + R[7] * v[2], R[2] * v[0] + R[5] * v[1] + R[8] * v[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// Gira el cuaternión `angle` alrededor del eje vertical del mundo.
function turn(q, angle) {
  const s = Math.sin(angle / 2),
    c = Math.cos(angle / 2),
    [x, y, z, w] = q;
  return [c * x + s * z, c * y + s * w, c * z - s * x, c * w - s * y];
}
function qmul(a, b) {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}
const grip = (x) => [-x, x];
const wrap = (x) => x - 2 * Math.PI * Math.round(x / (2 * Math.PI));

/** Arma el cuerpo sobre el piso en (p.x, p.z) mirando a p.h, con la velocidad de p. */
export function place(p, ground, C = p.spec || SEDAN) {
  const S = setup(C);
  // Apoyado según el piso bajo las ruedas: cabeceo entre ejes y rolido entre los costados.
  const s = Math.sin(p.h),
    c = Math.cos(p.h),
    L = C.a + C.b,
    t = C.track;
  const at = (f, sd) => ground(p.x + s * f + c * sd, p.z - c * f + s * sd);
  const pitch = Math.atan2((at(L / 2, -t / 2) + at(L / 2, t / 2) - at(-L / 2, -t / 2) - at(-L / 2, t / 2)) / 2, L),
    roll = Math.atan2((at(0, t / 2) - at(0, -t / 2)) / 1, t);
  // Rumbo, después cabeceo (x) y rolido (z) en ejes del auto: YXZ como el modelo.
  const qy = [0, Math.sin(-p.h / 2), 0, Math.cos(-p.h / 2)],
    qx = [Math.sin(pitch / 2), 0, 0, Math.cos(pitch / 2)],
    qz = [0, 0, Math.sin(roll / 2), Math.cos(roll / 2)];
  const q = qmul(qmul(qy, qx), qz);
  const R = matrix(q),
    o = mul(R, [0, 0, S.zo]);
  const x = p.x - o[0],
    z = p.z - o[2];
  const speed = Math.sin(p.h) * p.vx - Math.cos(p.h) * p.vz;
  p.rb = {
    P: [x, ground(x, z) + C.hcg, z],
    V: [p.vx, 0, p.vz],
    Q: q,
    W: [0, -(p.yaw || 0), 0],
    h: p.h,
    n: [0, 1, 0],
    wheels: S.w.map(() => ({ w: speed / C.r, dx: 0, dy: 0, e: 0, g: null, on: false, load: 0, turn: 0 })),
    C,
    x: p.x,
    z: p.z,
  };
  return p.rb;
}

/**
 * Caja automática: la marcha que toca. Antes miraba sólo las vueltas y si el pedal pasaba de la mitad: con el teclado, cada vez que se
 * soltaba subía y cada vez que se pisaba bajaba (30 cambios en 12 s), y a fondo desde 80 se quedaba en quinta.
 * - A fondo: estira hasta C.up, y rebaja (de a varias si hace falta) a la que más empuja.
 * - Al soltar aguanta la marcha un segundo (una curva, un toque de pedal); recién después sube para andar tranquilo.
 * - Frenando derecho rebaja sola, para salir de la curva con fuerza; doblando no, que el freno motor cruzaba al R12 y al Uno.
 * - Derrapando o en el aire mandan las ruedas; sin acelerar, sólo baja.
 * - Las ruedas que patinan no cuentan: manda la velocidad del auto.
 * rueda: giro de las tractoras (rad/s); u: velocidad hacia adelante; suelta: derrapando o en el aire; dobla: doblando fuerte; colea: la cola algo suelta.
 */
export function marcha(p, C, { rueda, u, r, dt, suelta = false, dobla = false, colea = false }) {
  const fondo = p.throttle > 0.5,
    n = C.gears.length,
    giro = Math.min(rueda, (Math.max(u, 0) / r) * 1.2 + 6),
    vueltas = (g, w = giro) => (w * C.gears[g - 1] * C.final * 30) / Math.PI,
    empuje = (g) => torque(Math.max(vueltas(g), C.idle), C) * C.gears[g - 1];
  p.enMarcha = (p.enMarcha ?? 1) + dt;
  p.pisado = fondo ? (p.pisado || 0) + dt : 0;
  p.soltado = fondo ? 0 : (p.soltado || 0) + dt;
  // Contra el corte más de 0,6 s (en barro, derrapando): pasa igual, para no quedarse clavado.
  p.alCorte = fondo && vueltas(p.gear, rueda) > C.up ? (p.alCorte || 0) + dt : 0;
  const g = p.gear;
  if (p.alCorte > 0.6 && g < n) return g + 1;
  if (suelta) {
    // Cruzado y a fondo mandan las ruedas: sin eso la Hilux se quedaba sin fuerza para seguir derrapando.
    if (fondo && g < n && vueltas(g, rueda) > C.up) return g + 1;
    if (fondo && g > 1 && vueltas(g, rueda) < C.down && vueltas(g - 1, rueda) < C.up - 300) return g - 1;
    // Con el freno de mano (las de atrás trabadas) baja, para salir del derrape con fuerza.
    if (!fondo && g > 1 && vueltas(g, rueda) < C.downCoast) return g - 1;
    return g;
  }
  if (fondo) {
    if (g < n && vueltas(g) > C.up) return g + 1;
    // Patinando o con la cola apenas suelta no rebaja: sólo patinaría más.
    if (g > 1 && !colea && p.pisado > (dobla ? 0.5 : 0.12) && p.enMarcha > 0.3 && rueda < (u / r) * 1.08 + 1) {
      let mejor = g;
      for (let k = g - 1; k >= 1 && vueltas(k) < C.up * 0.82; k--) if (empuje(k) > empuje(mejor) * 1.12) mejor = k;
      return mejor;
    }
    return g;
  }
  if (g > 1 && vueltas(g) < C.downCoast) return g - 1;
  if (g > 1 && p.brake > 0.1 && !dobla) return vueltas(g) < C.up * 0.42 && vueltas(g - 1) < C.up * 0.72 && p.enMarcha > 0.25 ? g - 1 : g;
  if (g < n && p.soltado > 1.1 && p.enMarcha > 0.7 && vueltas(g) > C.coast && vueltas(g + 1) > C.downCoast * 1.2) return g + 1;
  return g;
}

/**
 * Un paso del auto propio. k: teclas (KeyW, KeyS, KeyA, KeyD, Space); road: asfalto (si no, tierra);
 * ground(x, z): alto del piso en el mundo. Deja p.ax, p.ay (lo que siente el de adentro), p.rpm,
 * p.gear, p.slip, p.spin, p.locked, p.body.hit (para el sonido) y p.curb (lo que frenó un cordón).
 * autos (opcional): los de alrededor, [{ x, z, h, v, kind }], para el rebufo (aire.js; queda en p.rebufo, 0 a 0,72).
 * p.goma: temperatura y desgaste (gomas.js). p.rueda: lo que le pasa a cada rueda por afuera (una pinchada), en el
 * orden de siempre: agarre (por el de la goma), arrastre (lo que frena, en partes de su carga: 0,1 es mucho) y
 * radio (por el suyo; 0,9 es casi en llanta). Con 1, 0 y 1, nada cambia. Con dt = 0 no se mueve nada.
 */
export function drive(p, k, dt, road, ground, autos = null) {
  const C = p.spec || SEDAN,
    S = setup(C);
  // road: true asfalto / false tierra (como siempre) o lo que pisa cada rueda (surface.js):
  // { s: [4 superficies, del. izq., der., tras. izq., der.], wet: 0-1, puddle(x, z, wet) }.
  const surf = road && typeof road === "object" ? road : null;
  let rb = p.rb;
  // Nuevo, otro modelo o movido de lugar por afuera (un salto de más de 3 m): se apoya de nuevo.
  if (!rb || rb.C !== C || Math.hypot(p.x - rb.x, p.z - rb.z) > 3) rb = place(p, ground, C);
  const rueda = (p.rueda ??= [0, 1, 2, 3].map(() => ({ agarre: 1, arrastre: 0, radio: 1 }))),
    goma = gomas(p, C.goma);
  if (!(dt > 0)) return;
  const { m, r } = C;
  // Lo que movieron los choques (collide.js, city.js) desde el paso anterior.
  if (p.h !== rb.h) rb.Q = turn(rb.Q, -(p.h - rb.h));
  let R = matrix(rb.Q);
  {
    const o = mul(R, [0, 0, S.zo]);
    rb.P[0] = p.x - o[0];
    rb.P[2] = p.z - o[2];
    rb.V[0] = p.vx;
    rb.V[2] = p.vz;
    rb.W[1] = -(p.yaw || 0);
  }
  const { P, V, W } = rb;
  const right = [R[0], R[3], R[6]],
    up = [R[1], R[4], R[7]],
    fwd = [-R[2], -R[5], -R[8]];
  p.gear ??= 1;
  p.rpm ??= C.idle;
  p.throttle ??= 0;
  p.brake ??= 0;
  p.shift ??= 0;
  p.steer ??= 0;
  const u = dot(V, fwd),
    speed = Math.hypot(V[0], V[1], V[2]);

  // Pedales y volante como en physics.js.
  // Con caja manual (caja.js) la marcha la pone el que maneja y cada pedal hace siempre lo suyo.
  const man = manual(p),
    embrague = p.caja === "manual";
  if (!man && p.gear === 0) p.gear = 1;
  if (!man && k.KeyS && !k.KeyW && u < 0.4 && p.gear > 0) p.gear = -1;
  if (!man && k.KeyW && !k.KeyS && u > -0.4 && p.gear < 0) p.gear = 1;
  const back = p.gear < 0,
    dado = back && !man, // los pedales dados vuelta de la automática
    go = dado ? k.KeyS : k.KeyW,
    stop = dado ? k.KeyW : k.KeyS,
    hand = !!k.Space;
  // k.gas y k.frena (0 a 1, joystick): cuánto se aprieta cada pedal; con el teclado, a fondo.
  const full = (key) => (key === "KeyW" ? k.gas : k.frena) ?? 1;
  p.throttle += clamp((go ? full(dado ? "KeyS" : "KeyW") : 0) - p.throttle, -8 * dt, 5 * dt);
  p.brake += clamp((stop ? full(dado ? "KeyW" : "KeyS") : 0) - p.brake, -10 * dt, 8 * dt);
  const L = C.a + C.b;
  // Carga del alerón (tune.js), con el cuadrado de la velocidad. El tope del volante sigue a lo que aguanta la goma:
  // más con carga, menos fría o recalentada.
  const carga = C.cla ? 0.6 * C.cla * u * u : 0,
    // Con lluvia también se gira menos el volante: con el tope de seco, la trompa resbalaba y volvía de golpe.
    moja = surf && !surf.s[0].dirt ? 1 - 0.6 * (surf.wet || 0) * (1 - surf.s[0].wetMu * (C.rain ?? 1)) : 1,
    firme = (1 + carga / (m * G)) * ((goma.k[0] + goma.k[1]) / 2) * moja;
  const max = Math.min(C.steer, (L / Math.max(u * u, 1) + C.under) * (C.turn ?? 0.7) * G * firme);
  // Contravolanteo: con la cola afuera (deriva β, + la velocidad a la derecha de la trompa), doblar
  // hacia donde va el auto deja girar el volante lo que hace falta para apuntar las ruedas de
  // adelante ahí (β más el límite de siempre) y rápido, como hace el que maneja. Sin esto, con el
  // límite por velocidad (~6° a 50 km/h) el freno de mano terminaba siempre en trompo.
  const beta = speed > 3 ? Math.atan2(dot(V, right), Math.max(Math.abs(u), 0.5)) : 0,
    // k.stick (joystick, -1 a 1): como las teclas pero a medias; con contravolanteo y todo.
    side = k.stick || +!!k.KeyD - !!k.KeyA,
    counter = side !== 0 && side * beta > 0 && Math.abs(beta) > 0.05;
  // contra (tune.js, 0 a 1): cruzado, el volante suelto se va solo para donde va el auto, como el de verdad por el
  // avance de la dirección, y además frena el giro (sin eso, cada toque de tecla se pasaba para el otro lado). Las
  // teclas corrigen alrededor de ahí: hacia adentro abre más la cola, hacia afuera la cierra.
  // Con el freno de mano apretado ayuda mucho menos: si se lo mantiene, el auto sigue girando (la vuelta en U de película).
  // Cruzado del todo (más de ~80°) o ya ladeado con ruedas en el aire no ayuda: ahí se va de costado y puede volcar.
  const entero = clamp((0.24 - Math.abs(R[3])) / 0.1, 0, 1) * (rb.wheels.every((w) => w.on || w.g === null) ? 1 : 0.4);
  const cruce = C.contra && u > 0 ? C.contra * (hand ? 0.45 : 1) * clamp((Math.abs(beta) - 0.06) / 0.14, 0, 1) * clamp((1.45 - Math.abs(beta)) / 0.35, 0, 1) * entero : 0,
    tope = C.steer * (1 + 0.28 * cruce);
  // Sin tocar el volante sigue derecho: en una calle caída de costado se iba 2 m cuesta abajo en 6 s (survey/ladera.mjs) y con
  // teclas no hay cómo sostenerlo. Guarda el rumbo al enderezarse y lo corrige de a poquito; con un golpe o derrapando, lo suelta.
  let sosten = 0;
  const suave = !side && !cruce && !hand && Math.abs(beta) < 0.06;
  if (!suave || rueda.some((q) => q.radio !== 1 || q.arrastre) || p.damage?.toe.some((a) => Math.abs(a) > 1e-4) || u < 3 || typeof k.steer === "number") p.recto = null;
  else {
    if (p.recto == null && Math.abs(p.yaw) < 0.04 && Math.abs(p.steer) < 0.012) p.recto = p.h;
    if (p.recto != null) {
      const e = Math.atan2(Math.sin(p.recto - p.h), Math.cos(p.recto - p.h));
      if (Math.abs(e) > 0.07) p.recto = null;
      // Menos de una décima de grado no se corrige: en lo liso el volante queda quieto.
      else if (Math.abs(e) > 0.0015 || Math.abs(p.yaw) > 0.004) sosten = clamp(((e * 9 - p.yaw * 0.6) * L) / Math.max(u, 5), -0.3 * max, 0.3 * max);
    }
  }
  const target = sosten || (cruce
    ? clamp(cruce * (0.72 * beta - clamp(0.25 * p.yaw, -0.4, 0.4)) + side * Math.max(max, 0.2 * cruce), -tope, tope)
    : side * (counter ? Math.min(C.steer, max + Math.abs(beta)) : max));
  // El tope baja mucho con la velocidad (2° a 100 km/h) y a la misma cantidad de grados por segundo se
  // llegaba en centésimas: cada toque era un volantazo. Llegar al tope tarda 0,08 s despacio y hasta
  // 0,28 s en ruta; volver al medio, dos tercios de eso (tanda 15).
  const home = Math.abs(target) < Math.abs(p.steer) || target * p.steer < 0,
    reach = (0.08 + 0.2 * clamp((Math.abs(u) - 8) / 22, 0, 1)) * (home ? 0.66 : 1);
  // Derrapando, las manos rápidas de siempre.
  const quick = (home ? 3 : 1.7) / (1 + 0.05 * Math.abs(u));
  const rate = counter || cruce ? 5 : hand || Math.abs(beta) > 0.08 ? quick : Math.min(quick, Math.max(max, Math.abs(p.steer)) / reach);
  // Volante analógico (k.steer, -1 a 1 del tope a esa velocidad; + a la derecha): lo sigue sin la rampa
  // del teclado. Lo usan las pruebas (un volante suave) y serviría para un joystick.
  if (typeof k.steer === "number") p.steer = clamp(k.steer, -1, 1) * max;
  else p.steer += clamp(target - p.steer, -rate * dt, rate * dt);
  const cd = Math.cos(p.steer),
    sd = Math.sin(p.steer);

  // Motor, embrague y caja, con las vueltas de las ruedas que tracciona.
  let wAvg = 0;
  // Doble tracción que se conecta sola (Hilux): con dos ruedas o más fuera del asfalto, en un cuarto de segundo; en asfalto sigue trasera.
  if (C.doble) {
    const afuera = surf ? surf.s.reduce((n, s) => n + (s.dirt ? 1 : 0), 0) >= 2 : !road;
    p.doble = clamp((p.doble || 0) + (afuera ? 4 : -2) * dt, 0, 1);
  }
  const front = C.front + (C.doble ? (C.doble - C.front) * p.doble : 0),
    parte = [front / 2, front / 2, (1 - front) / 2, (1 - front) / 2];
  for (let i = 0; i < 4; i++) wAvg += rb.wheels[i].w * parte[i];
  const ratio = (back ? C.reverse : p.gear ? C.gears[p.gear - 1] : 0) * C.final,
    wheelRpm = (back ? -wAvg : wAvg) * ratio * (30 / Math.PI);
  // Motor golpeado (damage.js): hasta la mitad de la fuerza.
  const health = 1 - 0.5 * (p.damage?.engine || 0);
  let rpm, engine;
  let launch = (p.gear === 1 || back) && wheelRpm < C.launch - 1000;
  if (embrague) {
    pedal(p, k.embrague, dt);
    const q = motor(p, C, { rueda: wAvg, dt, salud: health, gas: !!go });
    rpm = q.rpm;
    engine = q.par;
    launch = !q.junto; // patinando, el motor no suma su inercia a la de las ruedas
  } else if (launch) {
    rpm = Math.max(wheelRpm, C.idle + p.throttle * (C.launch - C.idle));
    engine = p.throttle * torque(rpm, C) * health;
  } else {
    rpm = Math.max(wheelRpm, C.idle);
    engine = p.throttle > 0.02 ? p.throttle * torque(rpm, C) * health : -(10 + 0.0045 * rpm) * clamp((wheelRpm - 900) / 400, 0, 1);
  }
  if (!embrague && rpm > (back ? Math.min(4000, C.cut) : C.cut)) engine = Math.min(engine, 0);
  // Frenando en plena curva la caja suelta el embrague: con las traseras trabadas (sin ABS), el freno motor de una marcha corta
  // hacía que la cola del Uno se fuera 34° (6° antes de la caja nueva).
  const dobla = Math.abs(p.yaw * u) > 2.5 || Math.abs(beta) > 0.07 || Math.abs(p.steer) > 0.35 * max,
    suelto = !embrague && !back && dobla && p.brake > 0.1 && p.throttle < 0.1;
  if (suelto) engine = Math.max(engine, 0);
  if (p.shift > 0) {
    p.shift -= dt;
    if (!embrague) engine = 0;
  } else if (!back && !man) {
    const g = marcha(p, C, { rueda: wAvg, u, r: C.r, dt, suelta: hand || Math.abs(beta) > 0.2 || !!p.air, dobla, colea: Math.abs(beta) > 0.06 });
    if (g !== p.gear) {
      p.shift = g > p.gear ? 0.28 : 0.15;
      p.gear = g;
      p.enMarcha = 0;
    }
  }
  p.rpm += (rpm - p.rpm) * (1 - Math.exp(-25 * dt));
  // Pasado de ángulo (más de ~35° y abriéndose), el pie afloja solo: con W apretada no termina en trompo.
  // Con tracción trasera, antes: en tierra o mojado el 504 y la Hilux daban la vuelta entera con sólo acelerar doblando.
  if (cruce && engine > 0) {
    const abre = Math.abs(beta) + 0.25 * Math.max(0, p.yaw * -Math.sign(beta)),
      desde = 0.6 - 0.25 * (1 - front);
    engine *= 1 - 0.85 * cruce * clamp((abre - desde) / 0.4, 0, 1);
  }
  const axleTorque = engine * ratio * C.eff * (back ? -1 : 1);
  // Lo que gira con las ruedas tractoras si el embrague está metido.
  const engineI = launch || p.shift > 0 || suelto ? 0 : C.ie * ratio * ratio * C.eff;
  const want = p.brake * C.brake * m * G;
  // Parado sin acelerar: lo sostienen los frenos (como la P de una automática) hasta que se acelera.
  // Con embrague: en punto muerto, o calado con la marcha puesta, también; con el embrague pisado y sin freno, en una cuesta se va.
  const quieto = embrague && (!p.gear || (p.motor.calado && p.embrague < 0.5));
  if ((go && !quieto) || (embrague && !quieto && p.embrague > 0.5 && !stop && !hand)) rb.parked = false;
  else if (Math.abs(u) < 0.3 && speed < 0.5) rb.parked = true;
  const hold = rb.parked ? 0.5 * m * G * 0.25 * r : 0;

  // Ruedas: rayo, resorte, amortiguador y barra.
  const F = [0, -m * G, 0],
    T = [0, 0, 0],
    feel = [0, 0, 0];
  const add = (f, at) => {
    F[0] += f[0];
    F[1] += f[1];
    F[2] += f[2];
    const t = cross([at[0] - P[0], at[1] - P[1], at[2] - P[2]], f);
    T[0] += t[0];
    T[1] += t[1];
    T[2] += t[2];
  };
  const probe = [];
  let samples = 0,
    hit = 0;
  p.curb = p.dig = 0;
  // Autoblocante (tune.js, `lsd`): la que patina le pasa par a la otra del eje.
  const giro = C.lsd ? rb.wheels.map((w) => w.w) : null;
  for (let i = 0; i < 4; i++) {
    const s = S.w[i],
      wh = rb.wheels[i];
    const M = mul(R, [s.x, S.yH, s.z]);
    M[0] += P[0];
    M[1] += P[1];
    M[2] += P[2];
    if (up[1] < 0.35) {
      probe.push(null);
      wh.g = null;
      continue;
    }
    // Donde pega el rayo si el piso sigue a la altura del paso anterior; ahí se pregunta el alto.
    const guess = clamp(wh.g === null ? S.ray : (M[1] - wh.g) / up[1], 0, S.ray);
    const gx = M[0] - up[0] * guess,
      gz = M[2] - up[2] * guess;
    // Más la aspereza del piso (tierra, ripio, pasto, adoquín: surface.js), que mueve la suspensión.
    const g = surf ? ground(gx, gz) + roughness(surf.s[i], gx, gz) : ground(gx, gz);
    // La rueda no sube un escalón en un paso: lo que sube más que una pendiente de 60 % se reparte en
    // ~30 ms (la cubierta y la masa de la rueda); para abajo, sigue al piso.
    let ge = g;
    if (wh.g !== null && wh.ge !== undefined && g > wh.ge) {
      const free = Math.min(g - wh.ge, 0.6 * Math.hypot(gx - wh.px, gz - wh.pz) + 0.002);
      ge = wh.ge + free + (g - wh.ge - free) * (1 - Math.exp(-dt / 0.03));
    }
    wh.ge = ge;
    wh.px = gx;
    wh.pz = gz;
    const t = (M[1] - ge) / up[1];
    probe.push({ M, t, x: gx, y: ge, z: gz });
    samples++;
    // Un cordón que sube de golpe bajo la rueda (más que la pendiente del paso): le pega.
    if (wh.g !== null && wh.on && g - wh.g > 0.04 + 0.25 * speed * dt) {
      // Pega en el borde, a la altura del cordón: saca parte de la velocidad que va contra el borde
      // (normal: del alto hacia lo bajo, con cuatro puntos alrededor).
      const at = [gx - P[0], wh.g - P[1], gz - P[2]],
        vc = cross(W, at);
      const vx = V[0] + vc[0],
        vz = V[2] + vc[2];
      let nx = ground(gx - 0.3, gz) - ground(gx + 0.3, gz),
        nz = ground(gx, gz - 0.3) - ground(gx, gz + 0.3);
      const nl = Math.hypot(nx, nz);
      if (nl > 1e-6) {
        nx /= nl;
        nz /= nl;
      } else {
        nx = -vx / (Math.hypot(vx, vz) || 1);
        nz = -vz / (Math.hypot(vx, vz) || 1);
      }
      const vn = Math.min(0, vx * nx + vz * nz);
      // De costado la rueda no puede trepar rodando: el cordón la frena casi en seco y puede volcar el auto.
      const sideways = clamp((Math.abs(nx * right[0] + nz * right[2]) - 0.75) / 0.2, 0, 1) * clamp((-vn - 7) / 4, 0, 1),
        f = clamp((0.46 * (g - wh.g)) / 0.3, 0, 0.6) * (1 + 1.6 * sideways * sideways);
      rb.kick ??= [0, 0, 0, 0, 0, 0];
      const J = [(-f * vn * nx * m) / 4, 0, (-f * vn * nz * m) / 4];
      const tj = cross(at, J);
      rb.kick[0] += J[0];
      rb.kick[2] += J[2];
      rb.kick[3] += tj[0];
      rb.kick[4] += tj[1];
      rb.kick[5] += tj[2];
      p.curb = Math.max(p.curb, -f * vn);
    }
    wh.g = g;
  }
  // Normal del piso: el plano de los cuatro puntos bajo las ruedas.
  if (samples === 4) {
    const [p0, p1, p2, p3] = probe.map((q) => [q.x, q.y, q.z]);
    const A = [0, 1, 2].map((j) => (p0[j] + p1[j] - p2[j] - p3[j]) / 2),
      B = [0, 1, 2].map((j) => (p1[j] + p3[j] - p0[j] - p2[j]) / 2);
    const n = cross(B, A);
    const l = Math.hypot(...n);
    if (l > 1e-6 && n[1] > 0) rb.n = n.map((v) => v / l);
  }
  const n = rb.n;
  const comp = [0, 0, 0, 0],
    rateOf = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    const q = probe[i],
      wh = rb.wheels[i];
    if (!q) {
      comp[i] = -S.droop;
      continue;
    }
    const e = S.lrest - (q.t - r * rueda[i].radio);
    comp[i] = Math.max(e, -S.droop);
    rateOf[i] = wh.on ? clamp((comp[i] - wh.e) / dt, -6, 6) : 0;
  }
  for (let i = 0; i < 4; i++) {
    const s = S.w[i],
      wh = rb.wheels[i],
      q = probe[i],
      ext = rueda[i],
      r = C.r * ext.radio;
    const e = comp[i];
    const on = !!q && q.t - r < S.lrest + S.droop;
    let Fn = 0;
    if (on) {
      let fs = s.W + s.k * e;
      if (e > S.bump) fs += 8 * s.k * (e - S.bump);
      if (e > S.bump + 0.04) fs += 25 * s.k * (e - S.bump - 0.04);
      const ed = rateOf[i];
      fs += s.c * ed * (ed > 0 ? 0.7 : 1.3);
      fs += s.arb * (e - comp[i ^ 1]);
      Fn = Math.max(0, fs);
      hit = Math.max(hit, e);
    }
    wh.e = comp[i];
    wh.on = on;
    wh.load = Fn;

    // Cubierta: velocidad del contacto en sus ejes (la delantera girada con el volante).
    // Una rueda torcida por un choque (damage.js, p.damage.toe en rad, + a la derecha) apunta de más.
    const bent = p.damage ? p.damage.toe[i] : 0,
      ang = bent ? (s.front ? p.steer : 0) + bent : 0;
    const fw = bent
      ? fwd.map((v, j) => v * Math.cos(ang) + right[j] * Math.sin(ang))
      : s.front
        ? fwd.map((v, j) => v * cd + right[j] * sd)
        : fwd;
    const fn = dot(fw, n);
    let ft = fw.map((v, j) => v - n[j] * fn);
    const fl = Math.hypot(...ft) || 1;
    ft = ft.map((v) => v / fl);
    const rt = cross(ft, n);
    // Par del motor, freno y rodadura en esta rueda.
    const Iw = C.iw + engineI * parte[i];
    let Td = axleTorque * parte[i],
      Tb = want * s.bias * r;
    if (giro && parte[i]) {
      // Con 3 rad/s de juego: lo que gira de más la de afuera en una curva no lo despierta (si no, se va de trompa).
      const mas = giro[i ^ 1] - giro[i];
      Td += Math.sign(mas) * clamp(40 * (Math.abs(mas) - 3), 0, 500 * C.lsd);
    }
    // Freno de mano: traba las de atrás (el ABS no lo corta: va por cable a las traseras).
    const hb = hand && !s.front ? 3 * s.W * r : 0;
    Tb = Math.max(Tb, hold, hb);
    if (!on) {
      // En el aire: gira libre con el motor y el freno.
      let w = wh.w + (dt * Td) / Iw;
      const dB = (dt * Tb) / Iw;
      w = Math.abs(w) <= dB ? 0 : w - Math.sign(w) * dB;
      wh.w = clamp(w, -250, 250);
      wh.dx = wh.dy = 0;
      wh.turn = 0;
      continue;
    }
    const cp = [q.x, q.y, q.z],
      at = [cp[0] - P[0], cp[1] - P[1], cp[2] - P[2]];
    const wv = cross(W, at),
      vcv = [V[0] + wv[0], V[1] + wv[1], V[2] + wv[2]];
    const vx = dot(vcv, ft),
      vy = dot(vcv, rt);
    const Fz = Math.min(Fn, 3 * s.W);
    // Superficie de esta rueda: agarre (menos mojado), rigidez y rodadura (surface.js). En un charco,
    // a más de ~50 km/h la cubierta flota (hasta 3/4 menos de agarre a ~100) y el agua la frena.
    const sf = surf ? surf.s[i] : null,
      dirt = sf ? sf.dirt : !road;
    let muK = 1,
      bK = 1,
      crrK = 1,
      drag = 0;
    if (sf) {
      muK = sf.mu * (1 - (surf.wet || 0) * (sf.dirt ? (1 - sf.wetMu) * (C.barro ?? 1) : 1 - sf.wetMu * (C.rain ?? 1)));
      bK = sf.b;
      crrK = sf.crr;
      wh.puddle = 0;
      if (!sf.dirt && surf.wet > 0.5 && surf.puddle) {
        const pd = surf.puddle(q.x, q.z, surf.wet);
        if (pd > 0) {
          muK *= 1 - 0.75 * pd * clamp((Math.hypot(vx, vy) - 13) / 14, 0, 1);
          drag = 1.6 * pd * vx * Math.abs(vx);
          wh.puddle = pd;
        }
      }
    }
    const mu = (dirt ? C.muDirt : C.mu) * muK * (1 - 0.08 * (Fz / s.W - 1)) * goma.k[i] * ext.agarre;
    const By = (s.front ? (dirt ? C.bf * C.dirtBf : C.bf) : dirt ? C.br * C.dirtBr : C.br) * bK,
      Bx = dirt ? BX * 0.7 : BX,
      Cc = C.c,
      Fmax = mu * Fz;
    Td -= ((dirt ? C.crrDirt : C.crr) * crrK + ext.arrastre) * Fz * r * Math.tanh((wh.w * r) / 0.4);
    // Control de tracción (tune.js): lo que empuja el motor, hasta lo que le queda a la cubierta después de doblar.
    // En lo suelto y derecho, el pie afloja solo: a fondo con el teclado la Hilux patinaba y a los 8 s iba a 28 km/h en ripio
    // (survey/derecho.mjs). Doblando no: ahí la cola se abre con el acelerador.
    if (C.tc || (suave && surf?.s[i].dirt && p.throttle > 0)) Td = clamp(Td, ...grip(0.95 * r * Math.sqrt(Math.max(0.04 * Fmax * Fmax, Fmax * Fmax - 0.7 * wh.turn * wh.turn))));
    // ABS: el freno hasta el 96 % de lo que le queda a la cubierta después de doblar.
    // Atrás les deja más para doblar: frenando en plena curva, la van (alta, se descarga atrás) se cruzaba.
    if (C.abs) Tb = Math.max(Math.min(Tb, (s.front ? 0.96 : 0.9) * r * Math.sqrt(Math.max(0, Fmax * Fmax - (s.front ? 0.5 : 1.15) * wh.turn * wh.turn))), Math.min(Tb, hold), hb);
    // Rigidez (secante) de la banda con la deformación que trae.
    const a0 = (wh.dx / SIG) * Bx,
      b0 = (wh.dy / SIG) * By,
      r0 = Math.hypot(a0, b0);
    const sec = r0 < 1e-4 ? Cc : Math.sin(Cc * Math.atan(r0)) / r0;
    const kx = (Fmax * sec * Bx) / SIG;
    const vc = Math.hypot(vx, vy),
      Dn = 1 + (dt * Math.max(vc, Math.abs(wh.w * r))) / SIG,
      tau = 0.03 * clamp(1 - vc / 4, 0, 1);
    // Giro de la rueda y deformación de la banda juntos (implícito).
    const A = (wh.dx + dt * vx) / Dn + tau * vx,
      Bc = r * (dt / Dn + tau),
      den = 1 + (dt * r * kx * Bc) / Iw;
    let w = (wh.w + (dt * Td) / Iw + (dt * r * kx * A) / Iw) / den;
    const dB = (dt * Tb) / Iw / den;
    w = Math.abs(w) <= dB ? 0 : w - Math.sign(w) * dB;
    wh.w = clamp(w, -250, 250);
    let dx = (wh.dx + dt * (vx - r * wh.w)) / Dn,
      dy = (wh.dy + dt * vy) / Dn;
    // Casi parado, la banda no se estira más allá de donde agarra más (después patina).
    const cap = 1.6 + Math.max(0, vc - 1) * 5,
      rho = Math.hypot((dx / SIG) * Bx, (dy / SIG) * By);
    if (rho > cap) {
      dx *= cap / rho;
      dy *= cap / rho;
    }
    wh.dx = dx;
    wh.dy = dy;
    const ax = ((dx + tau * (vx - r * wh.w)) / SIG) * Bx,
      ay = ((dy + tau * vy) / SIG) * By,
      rr = Math.hypot(ax, ay);
    const Ft = rr < 1e-6 ? 0 : Fmax * Math.sin(Cc * Math.atan(rr));
    const Fx = rr < 1e-6 ? 0 : (-Ft * ax) / rr,
      Fy = rr < 1e-6 ? 0 : (-Ft * ay) / rr;
    wh.turn = Fy;
    calentar(p, i, (Math.abs(Fx * (vx - r * wh.w)) + Math.abs(Fy * vy)) / s.W, Fn / s.W, speed, dt, surf?.wet, dirt);
    wh.slip = Math.max(Math.abs(vy), Math.abs(vx - r * wh.w) * 0.6);
    wh.spinning = -Math.sign(vx || 1) * (vx - r * wh.w) > 2 && Td !== 0;
    wh.locked = wh.w === 0 && Math.abs(vx) > 0.5 && Tb > hold;
    add(n.map((v) => v * Fn), cp);
    // De costado y rápido, la rueda deja de resbalar y se clava: en el asfalto la llanta muerde (desde ~50 km/h
    // de costado) y en lo blando la rueda se entierra (desde ~20). Es lo que vuelca a un auto: con la goma
    // sola (~1 g) uno bajo resbala siempre sin levantar las ruedas (vuelca a partir de ~1,3 g). Tanda 15.
    const soft = dirt ? 1 - 0.4 * (surf?.wet || 0) : 0,
      bite = soft ? 1.15 * soft * clamp((Math.abs(vy) - 5.5) / 9, 0, 1) : 0.75 * clamp((Math.abs(vy) - 13.5) / 8, 0, 1);
    if (bite) {
      const dig = -Math.sign(vy) * bite * Math.min(Fn, 3 * s.W);
      add([rt[0] * dig, rt[1] * dig, rt[2] * dig], cp);
      p.dig = Math.max(p.dig || 0, bite);
    }
    const tire = [ft[0] * Fx, ft[1] * Fx, ft[2] * Fx];
    add(tire, cp);
    // El agua del charco frena esa rueda sola: con una de un lado adentro, el auto tira para ese lado.
    if (drag) add([-ft[0] * drag, -ft[1] * drag, -ft[2] * drag], cp);
    // Polvo que levanta (gráficos lo puede dibujar con p.dust): según la superficie, seca, con la
    // velocidad y más si la rueda resbala.
    if (sf) wh.dust = sf.dust * (1 - (surf.wet || 0)) * clamp(vc / 12, 0, 1) * clamp(0.35 + wh.slip / 4, 0, 1);
    const side = [rt[0] * Fy, rt[1] * Fy, rt[2] * Fy];
    // La fuerza de costado se aplica a la altura del centro de rolido (no en el piso): regula cuánto se ladea.
    add(side, [cp[0] + n[0] * S.rc, cp[1] + n[1] * S.rc, cp[2] + n[2] * S.rc]);
    for (let j = 0; j < 3; j++) feel[j] += tire[j] + side[j];
  }
  p.body = { hit, y: 0, pitch: 0, roll: 0 };
  p.scrape = null;

  // Carrocería contra el piso (vuelco): sólo los puntos que quedan cerca del plano de las ruedas.
  let ref = null;
  if (samples) {
    let sx = 0,
      sy = 0,
      sz = 0;
    for (const q of probe)
      if (q) {
        sx += q.x;
        sy += q.y;
        sz += q.z;
      }
    ref = [sx / samples, sy / samples, sz / samples];
  } else ref = [P[0], ground(P[0], P[2]), P[2]];
  for (const pt of S.shell) {
    const at = mul(R, pt),
      X = [P[0] + at[0], P[1] + at[1], P[2] + at[2]];
    const above = dot([X[0] - ref[0], X[1] - ref[1], X[2] - ref[2]], n);
    if (above > 0.15) continue;
    const g = ground(X[0], X[2]),
      pen = g - X[1];
    if (pen <= 0) continue;
    const wv = cross(W, at),
      vp = [V[0] + wv[0], V[1] + wv[1], V[2] + wv[2]];
    const vn = dot(vp, n);
    const Fn = Math.max(0, 160000 * pen - 14000 * vn);
    const vt = vp.map((v, j) => v - n[j] * vn),
      lt = Math.hypot(...vt);
    const Ft = lt < 1e-6 ? 0 : Math.min(0.55 * Fn, (lt * m) / 4 / dt * 0.3);
    add(
      n.map((v, j) => v * Fn - (lt < 1e-6 ? 0 : (vt[j] / lt) * Ft)),
      X,
    );
    hit = Math.max(hit, pen);
    // La chapa contra el piso, para las chispas y el techo abollado (main.js): el punto que pega más fuerte.
    if (!p.scrape || -vn > p.scrape.v) p.scrape = { v: -vn, slide: lt, at: X, n: [...n] };
  }

  // Aire (menos detrás de otro, aire.js: se pierde de a poco al abrirse para pasar) y fuerzas de prueba.
  const reparo = rebufo(p, autos);
  p.rebufo = (p.rebufo || 0) + (reparo - (p.rebufo || 0)) * (1 - Math.exp(-dt / 0.6));
  if (p.rebufo < 1e-4) p.rebufo = 0;
  const drag = 0.5 * 1.2 * C.cda * (1 - p.rebufo) * speed;
  if (carga > 0)
    // El alerón aprieta un poco más atrás, y el labio que viene con él, adelante.
    for (const [z, parte] of [[-C.a, 0.44], [C.b, 0.56]]) {
      const at = mul(R, [0, 0, z]);
      add([-up[0] * carga * parte, -up[1] * carga * parte, -up[2] * carga * parte], [P[0] + at[0], P[1] + at[1], P[2] + at[2]]);
    }
  for (let j = 0; j < 3; j++) {
    F[j] -= drag * V[j];
    feel[j] -= drag * V[j];
    if (p.push) F[j] += p.push[j];
  }

  // Despacio no vuelca por un cordón: la Hilux y la van se daban vuelta subiéndose a una vereda a 30 km/h. Ladeado más de ~10° un
  // par lo endereza, entero a menos de 45 km/h y nada a más de 65 (cuenta con la que empezó a ladearse). De costado o si el golpe ya lo hace rolar
  // fuerte, no: ahí vuelca como siempre.
  const ladeo = Math.asin(clamp(R[3], -1, 1)),
    ayuda =
      up[1] > 0.4 && samples
        ? clamp((Math.abs(ladeo) - 0.16) / 0.2, 0, 1) * clamp((18 - (rb.vino ?? speed)) / 5.5, 0, 1) * clamp((1.1 - Math.abs(beta)) / 0.3, 0, 1) * clamp((4 - Math.abs(dot(W, fwd))) / 1.5, 0, 1)
        : 0;
  if (Math.abs(ladeo) < 0.12 && up[1] > 0.9) rb.vino = speed;
  if (ayuda) {
    const gira = dot(W, fwd), // + baja el lado derecho
      M = ayuda * (0.55 * m * G * Math.sign(ladeo) - 1.6 * S.I[2] * gira);
    for (let j = 0; j < 3; j++) T[j] += fwd[j] * M;
  }
  // Después de un golpe que no lo empujó de costado (`body`), no vuelca solo por quedar deslizando: un roce a 130 dejaba a la Hilux de costado a
  // 30 km/h y un segundo después se daba vuelta despacito, sin nada que se viera. Volcar pide una causa: que lo embistan de costado, la llanta
  // que muerde (`dig`), un cordón, el aire o el terreno. Sólo existe si hubo un golpe: manejando no cambia nada.
  if (rb.golpe) {
    const g = rb.golpe;
    g.t += dt;
    // Lo que lo hace rolar con causa: se suelta y ya no ayuda.
    if (p.dig > 0.05 || p.curb > 1 || samples < 4 || n[1] < 0.96 || g.lado > 8.5 || Math.abs(ladeo) > 0.75) g.causa = true;
    if (g.causa || g.t > 3.5) {
      if (g.t > 0.6) rb.golpe = null;
    } else {
      const k = clamp((Math.abs(ladeo) - 0.07) / 0.12, 0, 1),
        M = k * (0.5 * m * G * Math.sign(ladeo) - 1.4 * S.I[2] * dot(W, fwd));
      for (let j = 0; j < 3; j++) T[j] += fwd[j] * M;
    }
  }
  // Con la cola abriéndose y sin el freno de mano, además frena el giro (lo que hace el control de estabilidad con los frenos): sin
  // esto, pasados ~40° ya no volvía ninguno aunque se contravolanteara bien. Cerrándose no toca nada.
  if (cruce && !hand && samples === 4) {
    const abriendo = Math.max(0, p.yaw * -Math.sign(beta));
    T[1] += Math.sign(p.yaw) * abriendo * C.iz * 5 * (C.estable ?? 1) * cruce * clamp((Math.abs(beta) - 0.2) / 0.4, 0, 1);
  }

  // Integración: velocidad y giro (con la inercia en ejes del auto), después posición y orientación.
  for (let j = 0; j < 3; j++) V[j] += (F[j] / m) * dt;
  const I = S.I,
    wb = tmul(R, W),
    tb = tmul(R, T),
    Iw = [I[0] * wb[0], I[1] * wb[1], I[2] * wb[2]],
    gyro = cross(wb, Iw);
  for (let j = 0; j < 3; j++) wb[j] += ((tb[j] - gyro[j]) / I[j]) * dt;
  const Wn = mul(R, wb);
  if (rb.kick) {
    // Golpes de cordón (impulsos).
    for (let j = 0; j < 3; j++) V[j] += rb.kick[j] / m;
    const kb = tmul(R, rb.kick.slice(3));
    const dw = mul(R, [kb[0] / I[0], kb[1] / I[1], kb[2] / I[2]]);
    for (let j = 0; j < 3; j++) Wn[j] += dw[j];
    rb.kick = null;
  }
  for (let j = 0; j < 3; j++) {
    W[j] = Wn[j];
    P[j] += V[j] * dt;
  }
  {
    const [x, y, z, w] = rb.Q,
      hx = (W[0] * dt) / 2,
      hy = (W[1] * dt) / 2,
      hz = (W[2] * dt) / 2;
    const q = [x + hx * w + hy * z - hz * y, y + hy * w + hz * x - hx * z, z + hz * w + hx * y - hy * x, w - hx * x - hy * y - hz * z];
    const l = Math.hypot(...q);
    rb.Q = q.map((v) => v / l);
  }

  // De vuelta a la interfaz 2D.
  R = matrix(rb.Q);
  const f2 = [-R[2], -R[8]],
    r2 = [R[0], R[6]];
  const hn = Math.hypot(...f2) > 0.3 ? Math.atan2(f2[0], -f2[1]) : Math.atan2(r2[1], r2[0]);
  p.h += wrap(hn - p.h);
  rb.h = p.h;
  const o = mul(R, [0, 0, S.zo]);
  p.x = rb.x = P[0] + o[0];
  p.z = rb.z = P[2] + o[2];
  p.vx = V[0];
  p.vz = V[2];
  p.yaw = -W[1];
  p.y = P[1];
  const s = Math.sin(p.h),
    c = Math.cos(p.h),
    f = 1 - Math.exp(-15 * dt);
  p.ax = (p.ax || 0) + ((s * feel[0] - c * feel[2]) / m - (p.ax || 0)) * f;
  p.ay = (p.ay || 0) + ((c * feel[0] + s * feel[2]) / m - (p.ay || 0)) * f;
  const ws = rb.wheels;
  p.slip = Math.max(...ws.map((w) => (w.on ? w.slip || 0 : 0)));
  p.spin = ws.some((w) => w.on && w.spinning) ? 0.5 : 0;
  p.locked = ws.some((w) => w.on && w.locked) && !hand;
  // Por rueda (sound.js `cubiertas`): deslizamiento en m/s y si patina con el motor.
  p.wslip = ws.map((w) => (w.on ? w.slip || 0 : 0));
  p.wspin = ws.map((w) => (w.on && w.spinning ? 1 : 0));
  p.air = ws.every((w) => !w.on);
  p.body.hit = hit;
  if (surf) {
    // Para gráficos (polvo), sonido (ripio) y las pruebas: qué pisa y cuánto polvo levanta cada rueda.
    p.dust = ws.map((w) => (w.on ? w.dust || 0 : 0));
    p.surface = surf.s.map((x) => x.name);
    p.puddle = Math.max(...ws.map((w) => (w.on ? w.puddle || 0 : 0)));
  }
}

/**
 * Pose para dibujar: posición del origen del modelo (en el piso, a mitad de los ejes) y cuaternión,
 * más cuánto sube cada rueda respecto de su lugar de reposo (delantera izq., der., trasera izq., der.).
 */
export function pose(p) {
  const rb = p.rb,
    S = setup(rb.C),
    R = matrix(rb.Q),
    o = mul(R, [0, -rb.C.hcg, S.zo]);
  return { x: rb.P[0] + o[0], y: rb.P[1] + o[1], z: rb.P[2] + o[2], q: rb.Q, e: rb.wheels.map((w) => w.e), w: rb.wheels.map((w) => w.w) };
}

/** Rolido (+ derecha arriba) y cabeceo (+ trompa arriba) del cuerpo, en radianes. */
export function attitude(p) {
  const R = matrix(p.rb.Q);
  return { roll: Math.asin(clamp(R[3], -1, 1)), pitch: Math.asin(clamp(-R[5], -1, 1)), up: R[4] };
}

/**
 * El auto propio como cuerpo para los choques (collide.js `resolve`, `crash`): el impulso va en el
 * punto del golpe a la altura del paragolpes (`bumper`, 0,42 m del piso: la viga, abajo del centro de masa), con el tensor de inercia en
 * 3D: un golpe en una punta lo hace girar y, si no pasa por el centro de masa, también lo ladea o lo
 * cabecea. Deja p.vx, p.vz y p.yaw al día (drive los lee al empezar el paso).
 */
export function body(p) {
  const rb = p.rb,
    C = rb.C,
    S = setup(C),
    R = matrix(rb.Q),
    m = C.m,
    dy = (C.bumper ?? 0.42) - C.hcg;
  const arm = (x, z) => [x - rb.P[0], dy, z - rb.P[2]];
  // Inversa del tensor de inercia en ejes del mundo por v.
  const inv = (v) => {
    const b = tmul(R, v);
    return mul(R, [b[0] / S.I[0], b[1] / S.I[1], b[2] / S.I[2]]);
  };
  return {
    m,
    vel(x, z) {
      const w = cross(rb.W, arm(x, z));
      return [rb.V[0] + w[0], rb.V[2] + w[2]];
    },
    inv(x, z, nx, nz) {
      const r = arm(x, z),
        n = [nx, 0, nz];
      return 1 / m + dot(n, cross(inv(cross(r, n)), r));
    },
    apply(x, z, jx, jz) {
      // Cuánto lo empujó de costado este choque (m/s): es lo que decide si puede volcar.
      const g = rb.golpe && rb.golpe.t < 0.35 ? rb.golpe : (rb.golpe = { t: 0, lado: 0, suma: 0, causa: false });
      g.suma += (jx * R[0] + jz * R[6]) / m;
      g.lado = Math.max(g.lado, Math.abs(g.suma));
      rb.V[0] += jx / m;
      rb.V[2] += jz / m;
      const dw = inv(cross(arm(x, z), [jx, 0, jz]));
      for (let j = 0; j < 3; j++) rb.W[j] += dw[j];
      p.vx = rb.V[0];
      p.vz = rb.V[2];
      p.yaw = -rb.W[1];
    },
    shift(dx, dz) {
      p.x += dx;
      p.z += dz;
      rb.P[0] += dx;
      rb.P[2] += dz;
      rb.x = p.x;
      rb.z = p.z;
    },
  };
}
