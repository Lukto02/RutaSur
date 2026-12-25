// Costados de calle que la foto midió mal en el centro de una ciudad. La ortofoto se mira desde arriba: bajo las moreras y los plátanos de Mendoza
// el costado da "pasto" o "tierra" (la sombra de la copa), y la Av. Las Heras quedaba sin cordón ni vereda, con una franja de tierra hasta las
// vidrieras. Donde hay semáforos cerca y las casas están sobre la línea municipal hay vereda, mida lo que mida la foto. Lo dudoso vuelve a
// "sin dato" y decide la estimación de siempre (sideWalk y barrioWalk en world.js). Sin nada del navegador (costados.test.js).

const LEJOS = 250, // m a un semáforo: sigue siendo la parte consolidada
  AL_LADO = 90;

/**
 * roads con r.sides ya puesto (ortho-analysis.js, applySides); semaforos: [[x, z], ...]; frente(r, s) → [parte del costado con pared a menos de
 * 5,5 m del cordón, parte con casa a menos de 14 m]. Devuelve cuántos costados corrigió.
 */
export function costadosDeCentro(roads, semaforos, frente) {
  let n = 0;
  for (const r of roads) {
    if (!r.sides || r.dirt || r.private || r.wild || r.bridge || r.ramp || r.campo > 0.5 || !["primary", "secondary", "tertiary", "minor"].includes(r[5])) continue;
    if (r.sides[0] < 2 && r.sides[1] < 2) continue;
    const x = (r[0] + r[2]) / 2,
      z = (r[1] + r[3]) / 2,
      d = Math.min(r.centro ? LEJOS : Infinity, ...semaforos.map((q) => Math.hypot(q[0] - x, q[1] - z)));
    if (d > LEJOS) continue;
    for (const s of [0, 1]) {
      if (r.sides[s] < 2) continue;
      const [pared, casa] = frente(r, s ? 1 : -1);
      // En una avenida alcanza con que haya casas de ese lado; en una calle, sólo al lado del semáforo (el jardín puede llegar al cordón).
      if (pared < 0.5 && !((d < AL_LADO || r[5] === "primary" || r[5] === "secondary") && casa >= 0.5)) continue;
      r.sides[s] = 0;
      n++;
    }
  }
  return n;
}

/**
 * r.centro: el centro consolidado, donde la vereda es de baldosa entera, sin franja de pasto junto al cordón (Mendoza, Carlos Paz, Rosario). Cuatro
 * semáforos o más a menos de 260 m del medio del tramo, u ocho a menos de 400 (La Plata y Salta los tienen en las avenidas y no en cada esquina);
 * con menos (la plaza de Escobar) todavía hay pasto en la foto.
 * La Rioja y Catamarca no tienen los semáforos en OSM: ahí lo dicen los comercios (25 a menos de 180 m y 40 a menos de 260). En los centros de
 * capital hay de 29 a 120 a 180 m; en los barrios, de 0 a 11. comercios: [[x, z], ...] de esta tesela; caja: [X, Z, S] de la tesela, porque del otro
 * lado del borde no se ven y la cuenta se agranda por la parte del círculo que falta.
 */
const NO_COMERCIO = /^(bus|railway|park$|parking|playground|pitch|garden|swimming|sports|bicycle|gate|lift_gate|bollard|cycle_barrier|entrance|waste|recycling|bench|toilets|campsite|picnic|information|attraction|monument|cemetery|fuel|school|place_of_worship|art_gallery|golf|stadium|drinking|motorcycle_parking|shelter|post_box|dog_park|atm|telephone)/;
export const esComercio = (p) => !NO_COMERCIO.test(p.class || "") && !NO_COMERCIO.test(p.subclass || "");

export function marcarCentro(roads, semaforos, comercios = [], caja = null) {
  if (semaforos.length < 4 && comercios.length < 13) return;
  const adentro = (x, z, R) => {
    if (!caja) return 1;
    const [X, Z, S] = caja,
      parte = (v, a) => Math.max(0.5, Math.min(1, (Math.min(v + R, a + S) - Math.max(v - R, a)) / (2 * R)));
    return parte(x, X) * parte(z, Z);
  };
  for (const r of roads) {
    const x = (r[0] + r[2]) / 2,
      z = (r[1] + r[3]) / 2;
    let cerca = 0,
      lejos = 0;
    for (const q of semaforos) {
      const d = Math.hypot(q[0] - x, q[1] - z);
      if (d < 400) lejos++;
      if (d < 260) cerca++;
    }
    if (cerca > 3 || lejos > 7) r.centro = true;
    else {
      let a = 0,
        b = 0;
      for (const q of comercios) {
        const d = Math.hypot(q[0] - x, q[1] - z);
        if (d < 260) b++;
        if (d < 180) a++;
      }
      if (a >= 25 * adentro(x, z, 180) && b >= 40 * adentro(x, z, 260)) r.centro = true;
    }
  }
}

/** ¿Lleva pasto la franja junto al cordón de ese lado (0 o 1)? La foto manda si lo midió (menos de un cuarto, no). */
export const conFranja = (r, lado) => !r.centro && (r.verge?.[lado] ?? 100) >= 25;

// La franja no es un césped parejo: cada frentista la tiene de otra manera y muchas son de tierra pisada (Escobar y Mar del Plata, fotos).
const FRANJA = [0x77804b, 0x6f7f46, 0x77804b, 0x83805a, 0x85765a, 0x8a7c60];
export const franjaDe = (x, z) => FRANJA[Math.abs(Math.round(x * 13.7 + z * 7.1)) % FRANJA.length];

/**
 * ¿El pedazo de vereda [a, b] quedó suelto? En los cruces grandes, lo que sobra entre dos calzadas eran losas de 2 m cortadas en ángulo en medio
 * de la isla (Av. Argentina, Neuquén). Suelto: menos de 2,5 m y no sigue de ningún lado. trozo: [t, end] del tramo que se está dibujando; L: largo de la calle;
 * esquina: [en el arranque, en el final], si ahí se juntan tres calles o más; arco: [m, m] hasta donde llega el cordón redondeado, que sí la continúa.
 */
export function suelta([a, b], [t, end], L, esquina, arco = null) {
  if (b - a >= 2.5) return false;
  const antes = (arco?.[0] && Math.abs(a - arco[0]) < 0.1) || (a <= t + 0.05 && (t > 0.01 || !esquina[0])),
    sigue = (arco?.[1] && Math.abs(L - arco[1] - b) < 0.1) || (b >= end - 0.05 && (end < L - 0.01 || !esquina[1]));
  return !antes && !sigue;
}
