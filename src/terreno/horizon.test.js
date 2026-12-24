import { test } from "node:test";
import assert from "node:assert/strict";
import { profile, snowline } from "./horizon.js";

test("horizonte: una sierra de 1.000 m a 10 km al norte y llanura alrededor", () => {
  // Altura 0 salvo una franja de 1.000 m entre 9,5 y 10,5 km al norte (latitud -34).
  const lat = -34,
    lon = -58;
  const sample = (la, lo) => {
    const north = (la - lat) * 111320,
      east = (lo - lon) * 111320 * Math.cos((lat * Math.PI) / 180);
    return north > 9500 && north < 10500 && Math.abs(east) < 3000 ? 1000 : 0;
  };
  const [far, mid, near] = profile(sample, lat, lon, 2, 8);
  const deg = (a) => (a * 180) / Math.PI;
  // Al norte (columna 0): el borde de adelante, a 9,5 km, da 6°; la capa de 8 km no la ve.
  assert.ok(Math.abs(deg(far.angle[0]) - 5.95) < 0.2, String(deg(far.angle[0])));
  assert.ok(Math.abs(deg(mid.angle[0]) - 5.95) < 0.2);
  assert.ok(deg(near.angle[0]) < 0);
  // Al sur, llanura: por la curvatura queda apenas bajo el horizonte.
  assert.ok(deg(far.angle[4]) < 0 && deg(far.angle[4]) > -0.5, String(deg(far.angle[4])));
});

test("línea de nieve de verano por latitud", () => {
  assert.ok(snowline(-33) > 3500 && snowline(-33) < 4000);
  assert.ok(snowline(-41.1) > 1900 && snowline(-41.1) < 2100);
  assert.equal(snowline(-24.8), 5000);
});
