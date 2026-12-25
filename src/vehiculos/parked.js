// Autos estacionados que se mueven cuando se los choca (física). barrio.js los pone como cápsulas de
// 0,88 m de radio con el auto de sexto elemento ([ax, az, bx, bz, 0.88, auto]) y models.js anota en
// `auto.slot` la malla y el número de instancia. collide.js `resolve` llama a `push(o)` cuando el auto
// propio toca uno: devuelve su cuerpo (masa según el largo del modelo) y el impulso se reparte entre
// los dos. `tick` lo hace deslizar (cubiertas de costado, freno de mano de adelante para atrás) hasta
// que para, contra lo sólido de alrededor, y mueve la cápsula y el dibujo.
import * as T from "three";
import { flat, resolve } from "../fisica/collide.js";
import { dentParked, parkedLod } from "./models.js";
import { KINDS } from "./vehicles.js";

const G = 9.81;
const LEJOS = 90; // m: más lejos no hace falta la chapa de verdad
/** Los que se chocaron y siguen en la calle, para choques.js (les pone una copia con la chapa hundida de verdad). */
export const chocados = new Set();
const moving = new Set(),
  ringing = new Map();
// Los que se tocaron, por el lugar donde estaban: barrio.js tira la celda al alejarse (o la rearma cuando llega una tesela vecina) y
// hace autos nuevos, y el chocado volvía sano a su lugar.
const tocados = new Map(),
  TOPE = 300;
const lugar = (car) => car.kind + car.P[0].toFixed(1) + "," + car.P[2].toFixed(1);
/** Una celda recién armada, con sus mallas: a los que se habían chocado los deja donde y como quedaron. edges: las cápsulas de la celda. */
export function vuelven(cars, edges) {
  if (!tocados.size) return;
  for (const car of cars) {
    const antes = tocados.get(lugar(car)),
      o = antes && edges.find((o) => o[5] === car);
    if (!o || antes === car) continue;
    const s = (car.mv = antes.mv);
    antes.mv = { ...s }; // al viejo le queda su copia: su celda puede seguir a la vista un cuadro más
    Object.assign(s, { o, vx: 0, vz: 0, yaw: 0, oculto: false });
    place(s);
    tocados.set(lugar(car), car);
    const [mesh, n] = car.slot || [],
      lod = mesh?.userData.lod;
    if (!lod) continue;
    for (const g of s.golpes) dentParked(mesh, n, g);
    if (s.m1) {
      s.m1.toArray(lod.matrices, 16 * n);
      lod.xz[2 * n] = s.x;
      lod.xz[2 * n + 1] = s.z;
      lod.side[n] = -1;
    }
    s.lejos = true; // tick lo suma a los chocados si está cerca
  }
}

/** Alarmas de los que se chocaron: dos bocinazos por segundo durante 9 s. `beep(volumen)` hace sonar uno. */
export function alarms(dt, x, z, beep) {
  for (const [car, a] of ringing) {
    if ((a.left -= dt) <= 0 || !car.slot?.[0]?.parent) {
      ringing.delete(car);
      continue;
    }
    if ((a.beep -= dt) > 0) continue;
    a.beep = 0.55;
    const d = Math.hypot((car.mv?.x ?? car.P[0]) - x, (car.mv?.z ?? car.P[2]) - z);
    if (d < 80) beep(0.35 / (1 + d / 9));
  }
}

function state(o) {
  const car = o[5];
  if (car.mv) return car.mv;
  const L = KINDS[car.kind]?.L ?? 4.4,
    W = KINDS[car.kind]?.W ?? 1.75,
    x = (o[0] + o[2]) / 2,
    z = (o[1] + o[3]) / 2,
    // La cápsula puede ir de la cola a la trompa: el rumbo es el de la trompa.
    k = (o[2] - o[0]) * (car.fx || 0) + (o[3] - o[1]) * (car.fz || 0) < 0 ? -0.5 : 0.5,
    hx = (o[2] - o[0]) * k,
    hz = (o[3] - o[1]) * k,
    // Un sedán de 4,45 m pesa ~1150 kg; una camioneta de 5,3, ~1900.
    m = 1150 * (L / 4.45) ** 2.4;
  car.mv = {
    o,
    x,
    z,
    x0: x,
    z0: z,
    h0: Math.atan2(hx, -hz),
    h: Math.atan2(hx, -hz),
    hx,
    hz,
    vx: 0,
    vz: 0,
    yaw: 0,
    m,
    I: (m * (L * L + W * W)) / 12,
    shape: { A: L / 2, W: 0.88, rr: 0.3 },
    // La misma planta, para lo que se hunde (collide.js). `shape` es la de sus propios choques contra lo de alrededor, rígidos.
    A: L / 2,
    W: 0.88,
    rr: 0.3,
    huecos: [],
    golpes: [], // lo que se le pidió a dentParked, para repetirlo en una malla nueva
    m1: null, // dónde está el dibujo (Matrix4)
    oculto: false, // lo dibuja choques.js
  };
  tocados.set(lugar(car), car);
  if (tocados.size > TOPE) tocados.delete(tocados.keys().next().value);
  return car.mv;
}

// La cápsula según dónde quedó el auto.
function place(s) {
  const a = s.h - s.h0,
    c = Math.cos(a),
    n = Math.sin(a),
    hx = s.hx * c - s.hz * n,
    hz = s.hx * n + s.hz * c;
  s.o[0] = s.x - hx;
  s.o[1] = s.z - hz;
  s.o[2] = s.x + hx;
  s.o[3] = s.z + hz;
}

/** Cuerpo para collide.js de la cápsula o de un estacionado (o[5]); lo deja moviéndose. */
export function push(o) {
  const s = state(o);
  moving.add(o[5]);
  const f = flat(s, s.m, s.I);
  return {
    ...f,
    huecos: s.huecos,
    shift(dx, dz) {
      s.x += dx;
      s.z += dz;
      place(s);
    },
    // El golpe c (punto y normal hacia el que chocó) a v m/s: la chapa de este se hunde para adentro.
    hit(c, v) {
      const [mesh, n] = o[5].slot || [];
      if (!mesh?.parent) return;
      const fx = Math.sin(s.h),
        fz = -Math.cos(s.h),
        dx = c.x - s.x,
        dz = c.z - s.z;
      // En los ejes del modelo: la trompa hacia +z y +x a la izquierda.
      const local = (x, z) => [-(x * -fz + z * fx), x * fx + z * fz],
        [lx, lz] = local(dx, dz),
        [nx, nz] = local(-c.nx, -c.nz);
      // La abolladura del sombreador es una sola por auto: con otro golpe más flojo en la otra punta quedaba a la vista la vieja y la nueva no
      // aparecía. Es lo que se ve de lejos o si no hay copia con chapa (choques.js).
      const golpe = [lx, lz, v, Math.atan2(nz, nx)];
      dentParked(mesh, n, golpe);
      if (s.golpes.length < 12) s.golpes.push(golpe);
      chocados.add(o[5]);
      // Se le dispara la alarma.
      if (v > 3) ringing.set(o[5], { left: 9, beep: 0 });
    },
  };
}

/** choques.js dibuja (o deja de dibujar) este estacionado con su chapa: acá se esconde su instancia. */
export function esconde(car, si, x, z) {
  const s = car.mv,
    [mesh, n] = car.slot || [];
  if (!s || s.oculto === si || !mesh?.parent) return;
  s.oculto = si;
  const lod = mesh.userData.lod;
  if (!s.m1) s.m1 = new T.Matrix4().fromArray(lod.matrices, 16 * n);
  (si ? NADA : s.m1).toArray(lod.matrices, 16 * n);
  lod.side[n] = -1;
  parkedLod([mesh], x, z);
}

const NADA = new T.Matrix4().makeScale(0, 0, 0),
  M = new T.Matrix4(),
  A = new T.Matrix4(),
  B = new T.Matrix4();

/**
 * Un cuadro: cada estacionado que se mueve frena con las cubiertas (0,8 g de costado; de punta, 0,4 g:
 * tiene el freno de mano y el cambio puesto), choca con lo sólido de alrededor y se dibuja donde quedó.
 * (x, z): el auto propio, para el nivel de detalle de models.js.
 */
export function tick(dt, world, x, z) {
  for (const car of chocados)
    if (!car.slot?.[0]?.parent || Math.hypot(car.mv.x - x, car.mv.z - z) > LEJOS) {
      chocados.delete(car);
      car.mv.lejos = true;
    }
  // Al volver, otra vez con la chapa de verdad.
  for (const car of tocados.values())
    if (car.mv.lejos && car.mv.huecos.length && car.slot?.[0]?.parent && Math.hypot(car.mv.x - x, car.mv.z - z) < LEJOS - 15) {
      car.mv.lejos = false;
      chocados.add(car);
    }
  for (const car of moving) {
    const s = car.mv,
      [mesh, n] = car.slot || [];
    if (!mesh?.parent) {
      moving.delete(car);
      continue;
    }
    for (const e of s.huecos) if (e.vivo > 0) e.vivo--;
    const fx = Math.sin(s.h),
      fz = -Math.cos(s.h);
    // Velocidad de punta (u) y de costado (v, hacia la derecha (-fz, fx)).
    let u = s.vx * fx + s.vz * fz,
      v = -s.vx * fz + s.vz * fx;
    u -= Math.sign(u) * Math.min(Math.abs(u), 0.4 * G * dt);
    v -= Math.sign(v) * Math.min(Math.abs(v), 0.8 * G * dt);
    s.vx = u * fx - v * fz;
    s.vz = u * fz + v * fx;
    s.yaw -= Math.sign(s.yaw) * Math.min(Math.abs(s.yaw), 3 * dt);
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    s.h += s.yaw * dt;
    // Contra lo sólido de alrededor (casas, postes, otros estacionados, que también se mueven).
    const near = world.obstacles(s.x, s.z, 4).filter((o) => o !== s.o);
    resolve(s, near, { car: s.shape, body: { ...flat(s, s.m, s.I), shift: (dx, dz) => ((s.x += dx), (s.z += dz)) }, push: (o) => (o[5] !== car ? push(o) : null) });
    place(s);
    // El dibujo: la matriz original girada y corrida alrededor del centro de la cápsula.
    const lod = mesh.userData.lod;
    if (!s.m0) s.m0 = s.m1?.clone() || new T.Matrix4().fromArray(lod.matrices, 16 * n);
    A.makeTranslation(-s.x0, 0, -s.z0);
    B.makeRotationY(-(s.h - s.h0));
    M.copy(s.m0).premultiply(A).premultiply(B).premultiply(A.makeTranslation(s.x, 0, s.z));
    (s.m1 ||= new T.Matrix4()).copy(M);
    (s.oculto ? NADA : M).toArray(lod.matrices, 16 * n);
    lod.xz[2 * n] = s.x;
    lod.xz[2 * n + 1] = s.z;
    lod.side[n] = -1;
    parkedLod([mesh], x, z);
    if (Math.hypot(s.vx, s.vz) < 0.01 && Math.abs(s.yaw) < 0.01) {
      s.vx = s.vz = s.yaw = 0;
      moving.delete(car);
    }
  }
}
