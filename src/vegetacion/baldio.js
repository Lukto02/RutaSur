// Los yuyos de un lote baldío: en manchones de tamaño desparejo contra los cercos y el fondo, como en las fotos. Cada mata son tres hojas
// volcadas para afuera: dos planos parados, vistos desde arriba, eran una crucecita oscura, todas iguales y repartidas parejo (Uspallata, h26).
// Sin three.js ni navegador (baldio.test.js).
const TONOS = [0xb0a884, 0xa3a07a, 0x959a70, 0xc2ba9c, 0x8d9566];

/**
 * El lote va de `a` a `d` a lo largo de la calle, y de 3,5 a 12,6 m para adentro. rnd(k): al azar de 0 a 1, siempre igual para el mismo k.
 * pisa(t, o, r): si ahí hay calzada, vereda o sendero. Devuelve [{ t, o, h, r, color, hojas: [[[t, o, y] x 4] x 3] }].
 */
export function yuyosDeBaldio(a, d, rnd, pisa = () => false) {
  const n = Math.round((d - a) * 0.7),
    grupos = Math.max(1, Math.round((d - a) / 5)),
    matas = [];
  for (let k = 0; k < n; k++) {
    const g = Math.floor(rnd(k + 400) * grupos),
      ancho = 0.6 + 2.2 * rnd(g + 430), // el del manchón
      lado = rnd(g + 440),
      gt = lado < 0.35 ? a + 0.8 : lado > 0.65 ? d - 0.8 : a + rnd(g + 450) * (d - a),
      t = Math.min(d - 0.4, Math.max(a + 0.4, gt + (rnd(k) + rnd(k + 20) - 1) * ancho * 1.6)),
      o = Math.min(12.6, Math.max(3.5, 3.6 + rnd(g + 460) * 9 + (rnd(k + 50) + rnd(k + 70) - 1) * ancho)),
      h = (0.25 + 0.75 * rnd(k + 100) ** 2) * (0.6 + 0.25 * ancho),
      r = 0.4 + rnd(k + 150) * 0.7,
      color = TONOS[Math.min(4, Math.floor(rnd(g + 200) * 2.5 + rnd(k + 200) * 2.5))];
    if (pisa(t, o, r)) continue;
    const hojas = [0, 1, 2].map((q) => {
      const w = rnd(k + 250) * 3.1 + q * 2.094,
        u = Math.cos(w),
        v = Math.sin(w),
        p = (l, s, y) => [t + u * l * r - v * s, o + v * l * r + u * s, y];
      return [p(-1, 0.08, -0.1), p(1, 0.08, -0.1), p(1, h * 0.62, h * 0.88), p(-1, h * 0.62, h * 0.88)];
    });
    matas.push({ t, o, h, r, color, hojas });
  }
  return matas;
}
