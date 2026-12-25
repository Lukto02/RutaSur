// La foto satelital del campo tiene un píxel cada 8 m. Adentro de una tesela la placa los mezcla, pero en el límite cada una termina en el centro de su
// último píxel y el salto hasta el primero de la vecina quedaba en una línea recta; el sombreador del suelo, que decide por el color si eso es pasto, lo
// agrandaba (RP 36: verde de un lado y oliva del otro). Acá las dos filas que se tocan pasan a ser el promedio de las dos, y el salto se reparte en 16 m.
// Sólo entre fotos del mismo tamaño: contra la ortofoto de una ciudad no es un píxel, es otra foto.

/** a, b: las dos tiras de píxeles que se tocan. Las deja iguales, en el promedio. */
export function promedia(a, b) {
  for (let k = 0; k < a.length; k++) a[k] = b[k] = (a[k] + b[k]) >> 1;
}

const cosidas = new Map(); // "i,j" → { tex, ctx, n }, mientras la foto está puesta
const lee = ({ ctx, n }, x, y, w, h) => ctx.getImageData(x, y, w, h);

/** tex: la foto (una textura con su ImageBitmap) de la tesela i, j. Queda en un canvas propio, cosida con las vecinas que ya están. */
export function coser(tex, i, j) {
  const im = tex.image,
    n = im?.width;
  if (!n || im.height !== n || n > 512 || typeof document === "undefined") return tex;
  const lienzo = document.createElement("canvas");
  lienzo.width = lienzo.height = n;
  const ctx = lienzo.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(im, 0, 0);
  tex.image = lienzo;
  tex.flipY = false; // un ImageBitmap se sube como viene y un canvas se da vuelta: la foto quedaba espejada norte-sur (groundTexture, world.js)
  tex.needsUpdate = true;
  const clave = i + "," + j,
    yo = { tex, ctx, n };
  cosidas.set(clave, yo);
  tex.addEventListener("dispose", () => {
    if (cosidas.get(clave) === yo) cosidas.delete(clave);
    im.close?.(); // quien suelta la tesela cierra tex.image, que ahora es el canvas
  });
  for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const otra = cosidas.get(i + di + "," + (j + dj));
    if (!otra || otra.n !== n) continue;
    const [a, b] = di + dj > 0 ? [yo, otra] : [otra, yo], // b, al este o al sur de a
      [xa, ya, w, h] = di ? [n - 1, 0, 1, n] : [0, n - 1, n, 1],
      fa = lee(a, xa, ya, w, h),
      fb = lee(b, 0, 0, w, h);
    promedia(fa.data, fb.data);
    a.ctx.putImageData(fa, xa, ya);
    b.ctx.putImageData(fb, 0, 0);
    otra.tex.needsUpdate = true;
  }
  return tex;
}
