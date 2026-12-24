export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function closest(x, z, [a, b, c, d]) {
  const dx = c - a,
    dz = d - b,
    t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  const X = a + t * dx,
    Z = b + t * dz;
  return {
    x: X,
    z: Z,
    d: Math.hypot(x - X, z - Z),
    angle: Math.atan2(dx, -dz),
  };
}

const G = 9.81;

/**
 * Sedán mediano de tracción delantera (tipo Corolla / Cronos / 408 1.6): 1200 kg con el
 * conductor, 61 % del peso adelante, 1.6 de 112 CV con caja automática de 5 marchas.
 * a, b: del centro de masa al eje delantero y al trasero; hcg: altura del centro de masa; iz:
 * inercia de guiñada; bf, br, c: curva de la cubierta (Pacejka sin E: sin(c·atan(b·α))), con la
 * trasera más rígida para que el auto subvire como uno de calle; cda: Cx·área frontal; brake:
 * frenada máxima pedida en g (el ABS la corta en lo que da el agarre de cada eje), bias: reparto
 * adelante; steer: ángulo máximo de las ruedas (radio de giro de ~5,3 m).
 */
export const SEDAN = {
  m: 1200,
  iz: 1750,
  a: 1.02,
  b: 1.58,
  hcg: 0.55,
  track: 1.5,
  r: 0.3,
  mu: 1.05,
  muDirt: 0.65,
  bf: 11,
  br: 16,
  c: 1.55,
  // En tierra o ripio la cubierta llega a su máximo con más ángulo (la piedra rueda debajo): la
  // rigidez B baja, y más atrás, así la cola se abre y el auto anda cruzado.
  dirtBf: 0.6,
  dirtBr: 0.42,
  gears: [3.45, 1.94, 1.29, 0.97, 0.78],
  reverse: 3.2,
  final: 4.07,
  eff: 0.9,
  idle: 850,
  cut: 6800,
  up: 6300,
  torque: [
    [800, 92],
    [1500, 116],
    [2500, 134],
    [3500, 146],
    [4250, 150],
    [5000, 147],
    [5750, 139],
    [6500, 124],
    [7000, 100],
  ],
  cda: 0.7,
  crr: 0.012,
  crrDirt: 0.045,
  brake: 1.3,
  bias: 0.68,
  steer: 0.5,
  // Subviraje del modelo (rad por m/s² de aceleración lateral), para el volante de teclado.
  under: 0.0018,
  // Contravolanteo de las manos (rigid.js, sólo el auto propio): con teclas, sin esto, todo cruce terminaba en trompo.
  contra: 0.9,
  // Inercia del motor y de las ruedas (kg·m²): en primera suman ~30 % de masa al acelerar.
  ie: 0.16,
  iw: 0.9,
  // Tracción: parte del motor que va adelante (1 delantera, 0 trasera, 0,5 4x4). abs: false traba
  // las ruedas al frenar más de lo que agarran. Caja: rebajes a fondo (down) y sin acelerar (coast,
  // downCoast); el embrague patina hasta `launch` rpm al arrancar.
  front: 1,
  abs: true,
  diesel: false,
  down: 2300,
  coast: 2500,
  downCoast: 1250,
  launch: 2600,
  // Carrocería (suspend): resorte y amortiguador por rueda, inercias de cabeceo y rolido, mitad de la
  // distancia entre ejes y de la trocha para los resortes, y brazo de las fuerzas de inercia.
  kk: 27000,
  cc: 2600,
  ip: 1350,
  ir: 420,
  sx: 1.3,
  sy: 0.81,
  pitchArm: 0.5,
  rollArm: 0.45,
};

/**
 * Los autos del garaje (tecla G, `OWN.model` de car.js) con los datos de sus fichas técnicas (el que
 * se vendió en Argentina; masa con el conductor). A cada uno se le arman la carrocería y la inercia
 * a partir de la masa, la distancia entre ejes y la frecuencia de la suspensión (hz, con `damp` del
 * amortiguamiento crítico). La versión que tiene el modelo:
 * - gol: Gol Trend 1.6 8v (101 CV a 5250, 145 Nm), 1085 kg, delantera, 5 marchas, ABS.
 * - p208: 208 1.6 16v (115 CV a 6000, 150 Nm a 4000), 1150 kg, delantera, ABS.
 * - r12: Renault 12 TS 1.4 (70 CV a 5500, 105 Nm a 3000), 975 kg, delantera, 4 marchas, sin ABS,
 *   tambores atrás, suspensión blanda (se ladea mucho).
 * - uno: Uno Fire 1.3 (66 CV a 5500, 106 Nm), 920 kg, delantera, sin ABS (el clásico, hasta 2013).
 * - corolla: Corolla 1.8 (140 CV a 6400, 173 Nm a 4000), 1365 kg, 6 marchas, ABS.
 * - hilux: Hilux 2.8 TDI 4x2 automática (177 CV a 3400, 420-450 Nm a 1600-2400), 2050 kg, trasera,
 *   centro de masa alto, cubiertas de todo terreno (menos en asfalto, bastante más en tierra: `muDirt`; `barro`: parte de lo que se
 *   pierde con el piso mojado). `doble`: fuera del asfalto se conecta sola la doble tracción (rigid.js), con esa parte adelante. `hilux4x4`: la
 *   misma con las cuatro ruedas (mitad del par adelante).
 * - p504: 504 2.0 (96 CV a 5200, 162 Nm a 3000), 1300 kg, trasera, 4 marchas, sin ABS, cuatro discos,
 *   suspensión blanda.
 * - furgon: Kangoo 1.6 8v (87 CV a 5500, 130 Nm a 3000), 1255 kg, delantera, alto, ABS.
 */
const CARS = {
  gol: { m: 1085, wb: 2.465, frontW: 0.62, len: 3.89, hcg: 0.53, track: 1.42, r: 0.29, gears: [3.45, 1.95, 1.28, 0.93, 0.74], final: 4.24, cut: 6300, up: 5900,
    torque: [[800, 95], [1500, 120], [2500, 142], [3000, 145], [4000, 143], [5000, 136], [5250, 134], [6000, 118], [6500, 100]], cda: 0.73, brake: 1.25, hz: 1.6, arbF: 0.04, rc: 0.04 },
  p208: { m: 1150, wb: 2.54, frontW: 0.62, len: 3.96, hcg: 0.53, track: 1.47, r: 0.31, gears: [3.42, 1.81, 1.28, 0.98, 0.77], final: 4.06, cut: 6800, up: 6400,
    torque: [[800, 90], [1500, 115], [2500, 133], [3500, 146], [4000, 150], [5000, 147], [6000, 135], [6500, 120], [7000, 95]], cda: 0.7, brake: 1.3, hz: 1.65 },
  r12: { m: 975, wb: 2.44, frontW: 0.6, len: 4.35, hcg: 0.55, track: 1.31, r: 0.29, gears: [3.61, 2.26, 1.48, 1.03], final: 3.78, cut: 6000, up: 5600, idle: 800,
    torque: [[800, 70], [1500, 88], [2500, 100], [3000, 105], [3500, 104], [4500, 97], [5500, 89], [6000, 80], [6300, 65]], cda: 0.85, mu: 0.95, muDirt: 0.62,
    brake: 0.85, bias: 0.72, abs: false, hz: 1.2, damp: 0.33, steer: 0.48, arbF: 0.42, arbR: 0.12, travel: 0.1 },
  uno: { m: 920, wb: 2.36, frontW: 0.61, len: 3.69, hcg: 0.55, track: 1.34, r: 0.28, gears: [3.91, 2.24, 1.52, 1.16, 0.95], final: 4.07, cut: 6200, up: 5800,
    torque: [[800, 72], [1500, 90], [2500, 104], [2750, 106], [3500, 103], [4500, 95], [5500, 84], [6200, 70]], cda: 0.72, mu: 0.98, brake: 0.9, bias: 0.72, abs: false, hz: 1.5, damp: 0.4 },
  corolla: { m: 1365, wb: 2.7, frontW: 0.6, len: 4.62, hcg: 0.54, track: 1.53, r: 0.31, gears: [3.3, 2.0, 1.42, 1.06, 0.84, 0.7], final: 4.06, cut: 6600, up: 6200,
    torque: [[800, 110], [1500, 135], [2500, 155], [3500, 168], [4000, 173], [5000, 170], [6000, 160], [6400, 153], [7000, 130]], cda: 0.72, brake: 1.3, hz: 1.55, arbF: 0.04, rc: 0.04 },
  hilux: { m: 2050, wb: 3.085, frontW: 0.57, len: 5.33, hcg: 0.78, track: 1.54, r: 0.386, gears: [3.6, 2.09, 1.49, 1.0, 0.69, 0.58], final: 3.58, reverse: 3.73,
    idle: 750, cut: 4200, up: 3700, down: 1500, coast: 1800, downCoast: 1100, launch: 2000, diesel: true,
    torque: [[750, 160], [1000, 250], [1400, 380], [1600, 440], [2400, 450], [2800, 420], [3400, 365], [3800, 310], [4200, 240]],
    cda: 1.3, mu: 0.98, muDirt: 0.92, dirtBf: 0.75, dirtBr: 0.68, crrDirt: 0.034, barro: 0.5, doble: 0.5, brake: 1.15, bias: 0.7, front: 0, hz: 1.45, damp: 0.42, steer: 0.45, under: 0.0024, ie: 0.25, iw: 1.6, crr: 0.014,
    arbF: 0.16, tall: 1.8, travel: 0.13, droop: 0.18 },
  p504: { m: 1300, wb: 2.74, frontW: 0.53, len: 4.8, hcg: 0.56, track: 1.42, r: 0.3, gears: [3.59, 2.13, 1.4, 1.0], final: 3.89, cut: 5800, up: 5400,
    torque: [[800, 110], [1500, 135], [2500, 155], [3000, 162], [3500, 160], [4500, 145], [5200, 130], [5800, 110]], cda: 0.78, mu: 0.97, brake: 0.9, bias: 0.66, abs: false,
    front: 0, hz: 1.25, damp: 0.35, arbF: 0.2, arbR: 0.05, travel: 0.1 },
  furgon: { m: 1255, wb: 2.6, frontW: 0.58, len: 4.2, hcg: 0.68, track: 1.47, r: 0.3, gears: [3.73, 2.05, 1.39, 1.03, 0.79], final: 4.21, cut: 6000, up: 5600,
    torque: [[800, 85], [1500, 105], [2500, 124], [3000, 130], [3500, 129], [4500, 120], [5500, 111], [6000, 95]], cda: 1.0, brake: 1.15, hz: 1.5, damp: 0.42, tall: 1.8 },
};
CARS.hilux4x4 = { ...CARS.hilux, m: 2150, front: 0.5, doble: 0, muDirt: 0.95 };
const specs = new Map();
/** Física del auto del garaje `model` (los de CARS; cualquier otro, el sedán de siempre). */
export function specFor(model) {
  const d = CARS[model];
  if (!d) return SEDAN;
  let C = specs.get(model);
  if (C) return C;
  const { m, wb, frontW, len, track, hcg } = d;
  // Inercias y carrocería escaladas desde las del sedán (1200 kg, 2,6 m entre ejes, 4,45 de largo,
  // 1,5 de trocha, 0,55 de alto del centro de masa).
  const ms = (0.88 * m) / 4,
    kk = (2 * Math.PI * d.hz) ** 2 * ms;
  C = {
    ...SEDAN,
    ...d,
    name: model,
    a: wb * (1 - frontW),
    b: wb * frontW,
    iz: SEDAN.iz * (m / SEDAN.m) * (len / 4.45) ** 2,
    kk,
    cc: (d.damp ?? 0.49) * 2 * Math.sqrt(kk * ms),
    ip: SEDAN.ip * (m / SEDAN.m) * (wb / 2.6) ** 2,
    ir: SEDAN.ir * (m / SEDAN.m) * (track / 1.5) ** 2 * (hcg / 0.55),
    sx: wb / 2,
    sy: track * 0.54,
    pitchArm: (0.5 * hcg) / 0.55,
    rollArm: (0.45 * hcg) / 0.55,
  };
  specs.set(model, C);
  return C;
}

// drift: true es el auto arcade que derrapa; por defecto, un auto de calle común. spec: el de
// specFor (sin él, SEDAN).
export function vehicle(x, z, h, drift = false, spec = null) {
  const p = { x, z, h, vx: 0, vz: 0, yaw: 0, steer: 0, slip: 0, drift, gear: 1, rpm: (spec || SEDAN).idle, throttle: 0, brake: 0, shift: 0, ax: 0, ay: 0, spin: 0 };
  if (spec) p.spec = spec;
  return p;
}

/**
 * Un paso de la física. k: teclas (KeyW, KeyS, KeyA, KeyD, Space); road: asfalto (si no, tierra);
 * slope: pendiente a lo largo del rumbo (subida / avance). Deja p.ax y p.ay (aceleración hacia
 * adelante y hacia la derecha, la que siente el que va adentro) para la carrocería (suspend()).
 */
export function step(p, k, dt, road, slope) {
  if (!(dt > 0)) return;
  const vx = p.vx,
    vz = p.vz;
  if (!p.drift) normal(p, k, dt, road, slope);
  else arcade(p, k, dt, road, slope);
  if (p.drift || p.ax === undefined) {
    const s = Math.sin(p.h),
      c = Math.cos(p.h),
      ax = (p.vx - vx) / dt,
      az = (p.vz - vz) / dt,
      f = 1 - Math.exp(-20 * dt);
    p.ax = (p.ax || 0) + (s * ax - c * az - (p.ax || 0)) * f;
    p.ay = (p.ay || 0) + (c * ax + s * az - (p.ay || 0)) * f;
  }
}

function arcade(p, k, dt, road, slope) {
  const s = Math.sin(p.h),
    c = Math.cos(p.h);
  let u = s * p.vx - c * p.vz,
    v = c * p.vx + s * p.vz;
  const gas = +!!k.KeyW - !!k.KeyS,
    hand = k.Space;
  const target = ((+!!k.KeyD - !!k.KeyA) * 0.58) / (1 + 0.055 * Math.abs(u));
  p.steer += (target - p.steer) * (1 - Math.exp(-9 * dt));
  const brake = gas * u < -0.3;
  const thrust = brake
    ? 13
    : gas < 0
      ? u < -13
        ? 0
        : 4.3
      : 8.4 / (1 + Math.abs(u) * 0.024);
  const drag =
    0.00115 * u * u + (road ? 0.32 : 1.5 + 0.009 * u * u) + (hand ? 4 : 0);
  u += dt * (gas * thrust * (road ? 1 : 0.65) - 9.81 * slope);
  u -= Math.sign(u) * Math.min(Math.abs(u), dt * drag);
  const grip = road ? 10.6 : 5.4;
  const yaw = clamp((u * Math.tan(p.steer)) / 2.62, -1.6, 1.6);
  p.yaw +=
    ((hand ? 1.55 : 1) * yaw - p.yaw) * (1 - Math.exp(-(hand ? 4 : 8) * dt));
  p.h += p.yaw * dt;
  v -=
    Math.sign(v) *
    Math.min(Math.abs(v), dt * grip * (hand ? 0.21 : 1), Math.abs(v) * dt * 12);
  p.slip = Math.abs(v);
  p.gear = u < -0.2 ? -1 : Math.min(5, 1 + Math.floor(Math.abs(u) / 10));
  p.rpm = 900 + 5000 * clamp((Math.abs(u) - (p.gear - 1) * 10) / 10, 0, 1);
  p.vx = s * u + c * v;
  p.vz = -c * u + s * v;
  p.x += p.vx * dt;
  p.z += p.vz * dt;
}

// Par del motor a `rpm` (N·m), interpolado en la tabla.
export function torque(rpm, C = SEDAN) {
  const t = C.torque;
  if (rpm <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++)
    if (rpm <= t[i][0]) {
      const [r0, a] = t[i - 1],
        [r1, b] = t[i];
      return a + ((b - a) * (rpm - r0)) / (r1 - r0);
    }
  return t.at(-1)[1];
}

// Fuerza lateral de una cubierta (o un eje) con agarre máximo `grip` (N) y ángulo de deriva α.
const tire = (alpha, grip, B, C) => -grip * Math.sin(C * Math.atan(B * alpha));

/**
 * Auto de calle con dinámica de verdad (modelo de bicicleta con dos ejes):
 * - Cubiertas: fuerza lateral por eje con una curva de Pacejka simplificada sobre el ángulo de
 *   deriva, con el agarre de cada eje según su carga (transferencia longitudinal por la
 *   aceleración y lateral entre las dos ruedas del eje, con sensibilidad a la carga: el eje que
 *   más carga pasa de un lado al otro pierde agarre). Lo que se usa para acelerar o frenar sale
 *   del mismo círculo de fricción.
 * - Motor y caja: par por tabla, embrague que patina al arrancar, cambios automáticos con 0,28 s
 *   sin tracción, freno motor, corte a 6800 rpm. Tracción delantera: con mucho par la rueda
 *   patina y el auto abre la curva.
 * - Frenos con ABS suave: la presión sube en ~0,17 s y cada eje frena hasta el 96 % de lo que da
 *   su cubierta, dejando agarre para doblar. El freno de mano bloquea las traseras: patinan.
 * - Resistencia del aire (Cx·A 0,7) y de rodadura (más en tierra), y la pendiente.
 * - Volante para teclado: el ángulo máximo baja con la velocidad (a fondo pide ~0,7 g) y gira a
 *   una velocidad limitada, más rápido al soltar.
 * Abajo de 3 m/s la deriva se mide contra 3 m/s (si no, a 0 explota) y cada fuerza lateral se
 * limita a lo que frena el deslizamiento de esa rueda en un paso: estable a 120 Hz parado.
 */
function normal(p, k, dt, road, slope) {
  const n = Math.hypot(p.vx, p.vz) < 6 ? 2 : 1;
  for (let i = 0; i < n; i++) dynamic(p, k, dt / n, road, slope);
}

function dynamic(p, k, dt, road, slope) {
  const C = p.spec || SEDAN;
  const { m, iz, a, b, hcg, r } = C,
    L = a + b;
  p.gear ??= 1;
  p.rpm ??= C.idle;
  p.throttle ??= 0;
  p.brake ??= 0;
  p.shift ??= 0;
  p.ax ??= 0;
  p.ay ??= 0;
  const s = Math.sin(p.h),
    c = Math.cos(p.h);
  const u = s * p.vx - c * p.vz,
    v = c * p.vx + s * p.vz,
    w = p.yaw,
    speed = Math.hypot(u, v);

  // Marcha atrás: con S casi parado entra la reversa; con W, la primera.
  if (k.KeyS && !k.KeyW && u < 0.4 && p.gear > 0) p.gear = -1;
  if (k.KeyW && !k.KeyS && u > -0.4 && p.gear < 0) p.gear = 1;
  const back = p.gear < 0,
    go = back ? k.KeyS : k.KeyW,
    stop = back ? k.KeyW : k.KeyS,
    hand = !!k.Space;
  p.throttle += clamp((go ? 1 : 0) - p.throttle, -8 * dt, 5 * dt);
  p.brake += clamp((stop ? 1 : 0) - p.brake, -10 * dt, 8 * dt);

  // Volante: a fondo pide ~0,7 g (con el subviraje del auto); más rápido vuelve que va.
  const max = Math.min(C.steer, (L / Math.max(u * u, 1) + C.under) * (C.turn ?? 0.7) * G);
  const target = (+!!k.KeyD - !!k.KeyA) * max;
  const rate = (Math.abs(target) < Math.abs(p.steer) || target * p.steer < 0 ? 3 : 1.7) / (1 + 0.05 * Math.abs(u));
  p.steer += clamp(target - p.steer, -rate * dt, rate * dt);
  const d = p.steer,
    cd = Math.cos(d),
    sd = Math.sin(d);

  // Cargas por eje y por rueda; agarre de cada eje con sensibilidad a la carga.
  const mu = road ? C.mu : C.muDirt,
    Fz0 = (m * G) / 4;
  const zf = Math.max(0.15 * m * G, (m * G * b - m * p.ax * hcg) / L),
    zr = Math.max(0.15 * m * G, (m * G * a + m * p.ax * hcg) / L);
  const shiftLoad = (m * p.ay * hcg) / C.track;
  const axle = (z, share) => {
    const t = shiftLoad * share,
      l = Math.max(0, z / 2 + t),
      q = Math.max(0, z / 2 - t);
    const muw = (f) => mu * (1 - 0.08 * (f / Fz0 - 1));
    return l * muw(l) + q * muw(q);
  };
  const gf = axle(zf, 0.58),
    gr = axle(zr, 0.42);

  // Velocidad de cada contacto: delantero en ejes de la rueda (girada d), trasero en los del auto.
  const vfa = v + a * w,
    uf = u * cd + vfa * sd,
    vf = -u * sd + vfa * cd,
    vr = v - b * w;
  const U0 = 3;
  const alphaF = Math.atan(vf / Math.max(Math.abs(uf), U0)),
    alphaR = Math.atan(vr / Math.max(Math.abs(u), U0));
  // Masa efectiva de cada eje de costado (traslación más giro), para el límite de estabilidad.
  const mf = 1 / (1 / m + (a * a) / iz),
    mr = 1 / (1 / m + (b * b) / iz);
  const limitF = (Math.abs(vf) * mf * 0.5) / dt,
    limitR = (Math.abs(vr) * mr * 0.5) / dt;
  const bf = road ? C.bf : C.bf * C.dirtBf,
    br = road ? C.br : C.br * C.dirtBr;
  let fyF = clamp(tire(alphaF, gf, bf, C.c), -limitF, limitF),
    fyR = clamp(tire(alphaR, gr, br, C.c), -limitR, limitR);

  // Motor, embrague y caja.
  const ratio = (back ? C.reverse : C.gears[p.gear - 1]) * C.final,
    wheelRpm = ((back ? -uf : uf) / r) * ratio * (30 / Math.PI);
  let rpm, engine;
  const launch = (p.gear === 1 || back) && wheelRpm < C.launch - 1000;
  if (launch) {
    // Embrague patinando: el motor sube a ~2600 (el diésel, 2000) con el acelerador y empuja con su par.
    rpm = Math.max(wheelRpm, C.idle + p.throttle * (C.launch - C.idle));
    engine = p.throttle * torque(rpm, C);
  } else {
    rpm = Math.max(wheelRpm, C.idle);
    engine = p.throttle > 0.02 ? p.throttle * torque(rpm, C) : -(10 + 0.0045 * rpm) * clamp((wheelRpm - 900) / 400, 0, 1);
  }
  // Corte de inyección (en reversa a 4000 rpm: ~35 km/h).
  if (rpm > (back ? Math.min(4000, C.cut) : C.cut)) engine = Math.min(engine, 0);
  if (p.shift > 0) {
    p.shift -= dt;
    engine = 0;
  } else if (!back) {
    // Cambios: arriba a 6300 a fondo (2500 sin acelerar); abajo cuando el motor cae.
    const up = p.throttle > 0.5 ? C.up : C.coast,
      down = p.throttle > 0.5 ? C.down : C.downCoast;
    if (p.gear < C.gears.length && wheelRpm > up) {
      p.gear++;
      p.shift = 0.28;
    } else if (p.gear > 1 && wheelRpm < down && (wheelRpm * C.gears[p.gear - 2]) / C.gears[p.gear - 1] < C.up - 300) {
      p.gear--;
      p.shift = 0.15;
    }
  }
  p.rpm += (rpm - p.rpm) * (1 - Math.exp(-25 * dt));
  const drive = ((engine * ratio * C.eff) / r) * (back ? -1 : 1);

  // Frenos con ABS: cada eje hasta el 96 % de lo que le queda a su cubierta, dejando la mitad
  // de lo que dobla.
  const want = p.brake * C.brake * m * G;
  const abs = (grip, fy) => 0.96 * Math.sqrt(Math.max(0, grip * grip - 0.5 * fy * fy));
  const sgn = (x) => (x > 0.05 ? 1 : x < -0.05 ? -1 : x / 0.05);
  let brakeF, brakeR, lockF = false, lockR = hand;
  if (C.abs) {
    brakeF = Math.min(want * C.bias, abs(gf, fyF));
    brakeR = hand ? 0 : Math.min(want * (1 - C.bias), abs(gr, fyR));
  } else {
    // Sin ABS: el freno aprieta lo que pide el pedal; si es más de lo que agarra la cubierta, la
    // rueda se traba y patina (y la de adelante deja de doblar).
    brakeF = want * C.bias;
    brakeR = hand ? 0 : want * (1 - C.bias);
    lockF = brakeF > gf && speed > 0.5;
    lockR ||= brakeR > gr && speed > 0.5;
  }
  // Tracción repartida entre los ejes (delantera, trasera o 4x4), cada eje hasta el 95 % de su agarre:
  // más es patinar.
  const driveF = drive * C.front,
    driveR = drive - driveF;
  let fxF = driveF,
    spin = 0;
  if (Math.abs(fxF) > 0.95 * gf) {
    spin = Math.abs(fxF) / gf - 0.95;
    fxF = Math.sign(fxF) * 0.95 * gf;
  }
  if (lockF) {
    // Delanteras trabadas: la cubierta patina contra la velocidad de su contacto.
    const vel = Math.max(Math.hypot(uf, vf), 0.5),
      slide = 0.85 * gf;
    fxF = (-slide * uf) / vel;
    fyF = (-slide * vf) / vel;
  } else {
    fxF -= sgn(uf) * brakeF;
    fxF = clamp(fxF, -gf, gf);
    const fyFmax = Math.sqrt(Math.max(0, gf * gf - fxF * fxF));
    fyF = clamp(fyF, -fyFmax, fyFmax);
  }
  // Atrás: tracción y freno, o trabadas (freno de mano o sin ABS): la cubierta patina contra su
  // velocidad. Con tracción trasera, acelerando doblando el eje de atrás pierde agarre de costado.
  let fxR = driveR;
  if (Math.abs(fxR) > 0.95 * gr) {
    spin = Math.max(spin, Math.abs(fxR) / gr - 0.95);
    fxR = Math.sign(fxR) * 0.95 * gr;
  }
  fxR = clamp(fxR - sgn(u) * brakeR, -gr, gr);
  if (lockR && speed > 0.05) {
    const vel = Math.max(Math.hypot(u, vr), 0.5),
      slide = 0.85 * gr;
    fxR = (-slide * u) / vel;
    fyR = (-slide * vr) / vel;
  } else {
    const fyRmax = Math.sqrt(Math.max(0, gr * gr - fxR * fxR));
    fyR = clamp(fyR, -fyRmax, fyRmax);
  }

  // Fuerzas sobre el auto (adelante, derecha) y momento de guiñada.
  const roll = (road ? C.crr : C.crrDirt) * m * G,
    gravity = (m * G * slope) / Math.sqrt(1 + slope * slope);
  const fx = fxF * cd - fyF * sd + fxR - 0.5 * 1.2 * C.cda * u * Math.abs(u) - roll * Math.tanh(u / 0.4) - gravity;
  const fy = fxF * sd + fyF * cd + fyR,
    mz = a * (fxF * sd + fyF * cd) - b * fyR;
  // Lo que gira con las ruedas (y el motor si el embrague está metido) también hay que acelerarlo.
  const spin2 = launch || p.shift > 0 ? 0 : C.ie * (ratio / r) ** 2 * C.eff;
  const ax = fx / (m + (4 * C.iw) / (r * r) + spin2),
    ay = fy / m;
  // La velocidad se guarda en el mundo: se integra en los ejes del auto de este paso (u, v) y se
  // vuelve al mundo con los mismos ejes; el giro del auto no arrastra la velocidad (eso lo hacen
  // las cubiertas).
  let nu = u + ax * dt,
    nv = v + ay * dt,
    nw = w + (mz / iz) * dt;
  // Al cambiar de sentido con freno, se para (la fuerza de frenado no empuja para atrás). Sólo si
  // no va de costado: cruzado, la velocidad hacia adelante pasa por cero en medio del trompo y
  // cortarla frenaba el auto de golpe.
  const sideways = Math.abs(nv) > 1 || Math.abs(nw) > 0.5;
  if ((brakeF + brakeR > 0 || hand) && u * nu < 0 && Math.abs(drive) < 50 && !sideways) nu = 0;
  // Frenado y casi parado: los frenos lo sostienen (también en pendiente) si alcanzan. Casi parado
  // de verdad: con el auto cruzado (hacia adelante casi nada, de costado mucho) esto le sacaba la
  // velocidad de costado a 20/s, como un golpe de 6-8 g al final de cada trompo.
  if ((p.brake > 0.3 || hand) && Math.abs(nu) < 0.3 && !sideways && Math.abs(drive) < 50 && Math.abs(gravity) < 0.9 * want + (hand ? 0.8 * gr : 0)) {
    nu = 0;
    nv *= Math.exp(-20 * dt);
    nw *= Math.exp(-20 * dt);
  }
  p.vx = s * nu + c * nv;
  p.vz = -c * nu + s * nv;
  p.yaw = nw;
  p.h += nw * dt;
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  // Lo que siente el de adentro (fuerzas sobre la masa), algo filtrado para no realimentar.
  const f = 1 - Math.exp(-15 * dt);
  p.ax += (ax - p.ax) * f;
  p.ay += (ay - p.ay) * f;
  p.spin = spin;
  // Ruedas trabadas sin ABS (para el sonido: chirrido en vez del traqueteo del ABS).
  p.locked = (lockF || (lockR && !hand)) && speed > 0.5;
  p.slip = Math.max(Math.abs(vf), Math.abs(vr), spin * 8, lockR && speed > 1 ? Math.hypot(u, vr) * 0.6 : 0, lockF && speed > 1 ? Math.hypot(uf, vf) * 0.6 : 0);
}

/**
 * Golpe de una rueda contra un cordón que sube `rise` metros. (dx, dz): de el centro a la rueda;
 * (nx, nz): normal del cordón hacia la calle. Saca parte de la velocidad que va contra el cordón
 * (más cuanto más alto: un cordón de 13 cm de frente a 30 km/h deja ~-20 % entre las cuatro ruedas)
 * y, como pega en una rueda, hace girar el auto hacia ese lado.
 */
export function curbHit(p, dx, dz, nx, nz, rise, C = p.spec || SEDAN) {
  const w = p.yaw || 0;
  // Velocidad de la rueda: la del centro más el giro (ω × d = w·(-dz, dx)).
  const wx = p.vx - w * dz,
    wz = p.vz + w * dx;
  const vn = wx * nx + wz * nz;
  if (vn >= 0) return 0;
  const f = clamp((0.46 * rise) / 0.3, 0, 0.6);
  const j = (-vn * f * C.m) / 4;
  p.vx += (j * nx) / C.m;
  p.vz += (j * nz) / C.m;
  p.yaw = w + ((dx * nz - dz * nx) * j) / C.iz;
  return -vn * f;
}

/**
 * Carrocería sobre cuatro resortes: alto (y), cabeceo (pitch, + trompa arriba) y rolido (roll,
 * + lado derecho arriba). ground: alto del piso bajo cada rueda sobre la calle (delantera
 * izquierda, derecha, trasera izquierda, derecha: cordón, vereda, lomo de burro). Las fuerzas de
 * inercia (p.ax, p.ay) cabecean y ladean el auto. Un resorte de 1,6 Hz por rueda con ~0,45 del
 * amortiguamiento crítico, tope de compresión a 8 cm y la rueda se despega si se estira mucho.
 * Deja p.body = { y, pitch, roll } y la compresión más fuerte (p.body.hit) para el sonido.
 */
export function suspend(p, ground, dt, C = p.spec || SEDAN) {
  const B = (p.body ??= { y: 0, vy: 0, pitch: 0, vp: 0, roll: 0, vr: 0, g: [...ground], hit: 0 });
  const m = C.m * 0.88,
    { ip, ir, kk, cc } = C,
    X = C.sx,
    Y = C.sy;
  const n = Math.max(1, Math.ceil(dt * 120 - 1e-6)),
    h = dt / n;
  const rate = ground.map((g, i) => (g - B.g[i]) / Math.max(dt, 1e-4));
  B.hit = 0;
  for (let s = 1; s <= n; s++) {
    let fz = 0,
      mp = 0,
      mr = 0;
    for (let i = 0; i < 4; i++) {
      const x = i < 2 ? X : -X,
        y = i % 2 ? Y : -Y;
      const g = B.g[i] + ((ground[i] - B.g[i]) * s) / n;
      const c = g - (B.y + B.pitch * x + B.roll * y),
        cv = rate[i] - (B.vy + B.vp * x + B.vr * y);
      let f = (m * G) / 4 + kk * c + cc * cv;
      if (c > 0.08) f += 9 * kk * (c - 0.08);
      if (c < -0.14) f = 0;
      f = Math.max(0, f);
      B.hit = Math.max(B.hit, c);
      fz += f;
      mp += f * x;
      mr += f * y;
    }
    mp += m * (p.ax || 0) * C.pitchArm;
    mr += m * (p.ay || 0) * C.rollArm;
    B.vy += (fz / m - G) * h;
    B.vp += (mp / ip) * h;
    B.vr += (mr / ir) * h;
    B.y += B.vy * h;
    B.pitch += B.vp * h;
    B.roll += B.vr * h;
  }
  B.g = [...ground];
  return B;
}
