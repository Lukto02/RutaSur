import { test } from "node:test";
import assert from "node:assert/strict";
import { coser } from "./costura-foto.js";

// Un canvas de mentira: lo justo que usa coser.
class Lienzo {
  getContext() {
    return {
      drawImage: (im) => (this.d = Uint8ClampedArray.from(im.d)),
      getImageData: (x, y, w, h) => {
        const data = new Uint8ClampedArray(4 * w * h);
        for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) for (let c = 0; c < 4; c++) data[4 * (v * w + u) + c] = this.d[4 * ((y + v) * this.width + x + u) + c];
        return { data, width: w, height: h };
      },
      putImageData: (q, x, y) => {
        for (let v = 0; v < q.height; v++) for (let u = 0; u < q.width; u++) for (let c = 0; c < 4; c++) this.d[4 * ((y + v) * this.width + x + u) + c] = q.data[4 * (v * q.width + u) + c];
      },
    };
  }
}
const N = 8;
const textura = (rojo) => {
  const oyen = [];
  return {
    image: { width: N, height: N, d: Uint8ClampedArray.from({ length: 4 * N * N }, (_, k) => (k % 4 ? 255 : rojo + (k >> 2) % N)) },
    addEventListener: (_, f) => oyen.push(f),
    dispose: () => oyen.forEach((f) => f()),
  };
};
const rojo = (t, x, y) => t.image.d[4 * (y * N + x)];

test("dos fotos vecinas terminan en el mismo color, en cualquier orden de llegada y de los cuatro lados", () => {
  globalThis.document = { createElement: () => new Lienzo() };
  try {
    const centro = coser(textura(100), 5, 5),
      este = coser(textura(180), 6, 5),
      sur = coser(textura(40), 5, 6),
      oeste = coser(textura(140), 4, 5),
      norte = coser(textura(60), 5, 4);
    for (let k = 1; k < N - 1; k++) {
      assert.equal(rojo(centro, N - 1, k), rojo(este, 0, k));
      assert.equal(rojo(centro, k, N - 1), rojo(sur, k, 0));
      assert.equal(rojo(centro, 0, k), rojo(oeste, N - 1, k));
      assert.equal(rojo(centro, k, 0), rojo(norte, k, N - 1));
      assert.equal(rojo(centro, 3, k), 103, "adentro no cambia");
    }
    assert.ok(centro.needsUpdate && este.needsUpdate, "se vuelven a subir a la placa");
    assert.equal(centro.flipY, false, "un canvas se sube dado vuelta y la foto quedaba espejada norte-sur");
    // La que se fue (o que ya tiene la ortofoto) no se cose más.
    este.dispose();
    const antes = rojo(este, 0, 3);
    coser(textura(10), 7, 5);
    coser(textura(20), 5, 5);
    assert.equal(rojo(este, 0, 3), antes);
  } finally {
    delete globalThis.document;
  }
});
