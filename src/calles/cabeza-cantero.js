// Dónde entra la punta redondeada de un cantero (world.js, `noses`). Se arma y se mira entera: si algún punto cae sobre una calle que cruza, sobre un
// puente o en el agua, se corre un metro para adentro del cantero, y si no entra en ningún lado no va. Mirar sólo el medio no alcanzaba: Duarte Quirós
// cruza La Cañada (Córdoba) en diagonal y la mitad del puente quedaba tapada de pasto. Sin nada del navegador (cabeza-cantero.test.js).

/** Media elipse de 12 gajos: centro c, [nx, nz] de la calzada del tramo hacia la otra, [dx, dz] hacia adentro del cantero, medio ancho rr y largo. */
export function contorno([cx, cz], [nx, nz], [dx, dz], rr, largo) {
  const out = [];
  for (let k = 0; k <= 12; k++) {
    const a = (k / 12) * Math.PI,
      o = -Math.cos(a) * rr,
      h = -Math.sin(a) * largo;
    out.push([cx + nx * o + dx * h, cz + nz * o + dz * h]);
  }
  return out;
}

/** armar(t) → { puntos: [[x, z], ...], ... } o null si ahí no hay lugar; pisa(x, z). La primera que entra entre desde y hasta, o null. */
export function ubicar(desde, hasta, armar, pisa) {
  for (let t = desde; t <= hasta; t += 1) {
    const p = armar(t);
    if (p && !p.puntos.some(([x, z]) => pisa(x, z))) return p;
  }
  return null;
}
