// Daño del auto propio: qué se rompe con cada golpe (motor, faros, rueda torcida) y la chapa hundida (chapa.js). La física sólo suma un
// ángulo fijo a la rueda (rigid.js, `p.damage.toe`) y le saca fuerza al motor (`p.damage.engine`). Se arregla solo al volver a aparecer
// (reset hace un `p` nuevo) o al cambiar de auto. Las piezas sueltas, los vidrios y lo que hunde un golpe fuerte los maneja choques.js.
import * as T from "three";
import { Chapa } from "./chapa.js";

// Un golpe chico (o el techo contra el piso) hace un bollo: desde qué velocidad (m/s, contra la normal) y cuánto por m/s.
const FROM = 3,
  PER = 0.022,
  MAX = 0.36;
// Radio del bollo (horizontal y vertical, m; crece con el golpe) y alto sobre el piso (paragolpes).
const RH = 0.5,
  RV = 0.38,
  GROW = 0.045,
  Y = 0.55;
// Rueda torcida: golpes de más de 6 m/s a menos de 0,8 m del centro de una rueda; hasta 2,5°.
const TOE_FROM = 6,
  TOE_NEAR = 0.8,
  TOE_MAX = (2.5 * Math.PI) / 180;

/** La chapa del auto propio (car.js deja la malla en `userData.body`, geometría propia, y las ópticas de atrás en `userData.lamps`). */
export function chapaDe(car) {
  const U = car?.userData,
    mallas = [U?.body, U?.lamps].filter((m) => m?.geometry?.attributes?.position);
  if (!mallas.length) return null;
  if (U.chapa?.mallas[0].m !== mallas[0] || U.chapa.propias !== mallas.length) U.chapa = new Chapa(mallas);
  U.chapa.agrega(U.piezas); // lo que se le puso en el taller (vestidor.js)
  return U.chapa;
}

/**
 * Un golpe del auto propio: hit = { v, n: [nx, nz] (empuja al auto, sale del obstáculo), at: [x, z] } en el mundo; y, up: contra el piso,
 * volcando (alto del punto y la normal para arriba). car: el grupo del auto (main.js). soloDano: la chapa la hunde otro (choques.js, con lo
 * que entró de verdad). Devuelve true si abolló.
 */
export function damage(p, car, hit, soloDano = false) {
  if (!hit || hit.v < FROM) return false;
  p.damage ??= { toe: [0, 0, 0, 0], dents: 0, last: -1 };
  const D = p.damage,
    C = p.spec;
  D.engine ??= 0;
  D.lamps ??= [0, 0];
  // En los ejes del auto: adelante y a la derecha desde el centro del modelo (mitad de los ejes).
  const fx = Math.sin(p.h),
    fz = -Math.cos(p.h),
    dx = hit.at[0] - p.x,
    dz = hit.at[1] - p.z,
    ahead = dx * fx + dz * fz,
    side = dx * -fz + dz * fx;
  // De trompa: se rompe el faro de ese lado (o los dos) y el motor pierde fuerza (rigid.js) y larga vapor.
  const L = (C?.len ?? 4.45) / 2;
  if (!hit.up && ahead > L - 0.8 && -(hit.n[0] * fx + hit.n[1] * fz) > 0.5) {
    if (hit.v > 7) {
      if (side < 0.35) D.lamps[0] = 1;
      if (side > -0.35) D.lamps[1] = 1;
    }
    if (hit.v > 8) D.engine = Math.min(1, D.engine + (hit.v - 8) * 0.06);
  }
  // Rueda torcida: la más cercana al golpe, hacia donde la empujó el golpe (convergencia).
  if (C && !hit.up && hit.v > TOE_FROM) {
    const half = (C.a + C.b) / 2,
      wheels = [
        [half, -C.track / 2],
        [half, C.track / 2],
        [-half, -C.track / 2],
        [-half, C.track / 2],
      ];
    let best = -1,
      bd = TOE_NEAR;
    wheels.forEach(([a, s], i) => {
      const d = Math.hypot(ahead - a, side - s);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    if (best >= 0) {
      // Lo que empuja el golpe de costado sobre esa rueda: + a la derecha. Un golpe de costado en la
      // de adelante izquierda la cierra hacia la derecha, y el auto tira para ese lado.
      const push = hit.n[0] * -fz + hit.n[1] * fx,
        k = Math.min(1, (hit.v - TOE_FROM) / 8) * (1 - bd / TOE_NEAR);
      const t = p.damage.toe;
      t[best] = Math.max(-TOE_MAX, Math.min(TOE_MAX, t[best] + Math.sign(push || 1) * TOE_MAX * 0.6 * k));
    }
  }
  if (soloDano) return D.dents++, true;
  const c = chapaDe(car);
  if (!c) return false;
  // Punto y dirección del golpe en los ejes de la malla.
  const m = c.mallas[0].m;
  car.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(m.matrixWorld).invert(),
    at = new T.Vector3(hit.at[0], hit.y ?? car.position.y + Y, hit.at[1]).applyMatrix4(inv),
    dir = new T.Vector3(hit.n[0], hit.up || 0, hit.n[1]).transformDirection(inv);
  c.bollo(at.x, at.y, at.z, dir, Math.min(MAX, PER * (hit.v - FROM)), RH + GROW * (hit.v - FROM), RV + 0.4 * GROW * (hit.v - FROM));
  c.rehace();
  D.dents++;
  return true;
}

/** Deja la chapa como estaba (el auto volvió a aparecer). */
export function repair(car) {
  car.userData.chapa?.arregla();
}
