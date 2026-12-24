/** Con esto conductor.mjs va por la vía de TelePASE del peaje más cercano (peaje.js) y vuelve a su carril. */
export const porLaVia = (page) =>
  page.evaluate(() => {
    let T, via;
    globalThis.__objetivo = (L) => {
      const c = __car, D = (t) => Math.hypot(t.x - c.x, t.z - c.z), q0 = __carril(L);
      if (!T) {
        T = __world.tolls().filter((t) => !t.libre && D(t) < 500 && Math.abs(Math.sin(c.h) * t.ux - Math.cos(c.h) * t.uz) > 0.7).sort((a, b) => D(a) - D(b))[0];
        if (!T) return q0;
        const back = T.mano ? 1 : Math.sin(c.h) * T.ux - Math.cos(c.h) * T.uz > 0 ? 1 : -1, v = T.vias(back);
        via = v.filter((l) => l.telepase)[0] || v.at(-1);
      }
      const q = T.locate(q0.x, q0.z);
      if (!q) return q0;
      const k = T.abre(q[0]), [x, z] = T.punto(q[0], via.off);
      return { ...q0, x: q0.x + (x - q0.x) * k, z: q0.z + (z - q0.z) * k };
    };
  });
