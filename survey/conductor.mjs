// Conductor para las pruebas en pantalla: maneja apuntando adelante sobre su carril.
//    const c = conductor(page); await c.manejar(kmh | () => kmh, ms, hasta?, cadaTanto?)
// Si la página define globalThis.__objetivo(L) → { x, z, kmh }, sigue eso en vez de la calle.
// kmh 0: frena hasta quedar parado. Devuelve true si se cumplió `hasta` (se evalúa en la página).
// Por dónde ir sale de la red del tránsito (picadas.js: ubicar y recta), en el carril donde ya está: calculando los carriles por
// el ancho de la calle apuntaba a las islas de los peajes.
export function conductor(page) {
  const preparar = () => page.evaluate(async () => {
    if (globalThis.__carril) return;
    const { ubicar, recta } = await import("/src/modos/picadas.js");
    let ult = null, n = null;
    globalThis.__carril = (L) => {
      const yo = ubicar(__police.city.graph, __car.x, __car.z, __car.h, __car.lift || 0) || ult;
      if (!yo?.e) return null;
      ult = yo;
      const via = recta(yo.e, yo.dir, 300, { carriles: 1 }), s = yo.t + L, r = via.tramos.findLast((r) => r.s <= s) || via.tramos[0], e = r.e, t = Math.min(e.len, s - r.s),
        ux = e.ux * r.dir, uz = e.uz * r.dir, x0 = r.dir > 0 ? e.ax : e.bx, z0 = r.dir > 0 ? e.az : e.bz, lw = e.w / (e.oneway ? 1 : 2) / e.lanes;
      if (n === null) {
        const E = yo.e, lado = -(__car.x - E.ax) * E.uz * yo.dir + (__car.z - E.az) * E.ux * yo.dir;
        n = Math.max(0, Math.min(E.lanes - 1, Math.round((E.w / 2 - lado) / (E.w / (E.oneway ? 1 : 2) / E.lanes) - 0.5)));
      }
      const off = e.w / 2 - (Math.min(n, e.lanes - 1) + 0.5) * lw;
      return { x: x0 + ux * t - uz * off, z: z0 + uz * t + ux * off };
    };
  });
  // Maneja adentro del juego, cuadro a cuadro, con un joystick simulado: a 88 km/h y con la PC cargada, las teclas desde afuera
  // llegaban tarde, el auto zigzagueaba y terminaba volcado en una autopista recta.
  const instalar = () => page.evaluate(() => {
    if (globalThis.__conduce) return;
    const C = (globalThis.__conduce = { kmh: 0, on: false });
    const boton = (value) => ({ pressed: value > 0.5, touched: value > 0, value });
    navigator.getGamepads = () => {
      if (!C.on || !globalThis.__car) return [];
      const c = __car, v = Math.hypot(c.vx, c.vz), L = 8 + v * 0.8, o = globalThis.__objetivo?.(L) ?? globalThis.__carril(L);
      let giro = 0, tope = C.kmh;
      if (o) {
        const a = Math.atan2(o.x - c.x, -(o.z - c.z)) - c.h;
        giro = Math.max(-1, Math.min(1, 3.2 * Math.atan2(Math.sin(a), Math.cos(a))));
        tope = Math.min(tope, o.kmh ?? 999);
      }
      // El auto de adelante, en la misma huella: no se lo lleva puesto.
      const s = Math.sin(c.h), k = Math.cos(c.h);
      for (const q of globalThis.__police?.city?.cars || []) {
        const dx = q.x - c.x, dz = q.z - c.z, f = dx * s - dz * k;
        if (f < 2 || f > 90 || Math.abs(dx * k + dz * s) > 1.7 + f * 0.012 || Math.abs((q.lift || 0) - (c.lift || 0)) > 2.5) continue;
        tope = Math.min(tope, 3.6 * ((q.v ?? Math.hypot(q.vx || 0, q.vz || 0)) + Math.max(-3, (f - 11) * 0.35)));
      }
      // (effects.js, readPad: zona muerta de 0,1 y curva de 1,5; acá, al revés.)
      const e = Math.max(0, tope) - v * 3.6, buttons = Array.from({ length: 17 }, () => boton(0));
      buttons[7] = boton(tope > 1 ? Math.max(0, Math.min(1, 0.25 + e * 0.12)) * (e > -2 ? 1 : 0) : 0);
      buttons[6] = boton(v > 0.4 && e < -5 ? Math.min(1, -e * 0.05) : v > 0.4 && tope < 1 ? 0.6 : 0);
      return [{ id: "conductor", index: 0, connected: true, mapping: "standard", axes: [giro && Math.sign(giro) * (0.1 + 0.9 * Math.abs(giro) ** (2 / 3)), 0, 0, 0], buttons, timestamp: performance.now() }];
    };
  });
  async function manejar(kmh, ms, hasta = () => false, cada) {
    await preparar();
    await instalar();
    const t0 = Date.now(), pide = () => (typeof kmh === "function" ? kmh() : kmh);
    let ok = false;
    while (Date.now() - t0 < ms && !(ok = await page.evaluate(hasta))) {
      const v = await page.evaluate((k) => (Object.assign(__conduce, { kmh: k, on: true }), Math.hypot(__car.vx, __car.vz) * 3.6), pide());
      if (!pide() && v < 1) break;
      if (cada && (await cada(v))) break;
      await page.waitForTimeout(80);
    }
    await page.evaluate(() => void (__conduce.on = false));
    return ok;
  }
  return { manejar };
}
