// ¿Se puede pasar? Un conductor de prueba quiere ir a `quiere` km/h por la autopista del campo: elige carril, frena si no hay lugar.
// Dice a cuánto pudo ir y cuánto tiempo quedó encerrado (los dos carriles tapados a menos de 25 m).   node survey/filtrar-pasa.mjs
import { City } from "../src/transito/city.js";
const S = 1000, seg = (x, z, u, v) => { const r = [x, z, u, v, 7.5, "motorway", Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)]; r.oneway = 1; return r; };
const w = { tiles: new Map(), obstacles: () => [], height: () => 0, bump: () => null, clock: 0, size: S };
for (let k = -26; k <= 2; k++) w.tiles.set("0," + k, { roads: Array.from({ length: 10 }, (_, a) => seg(8, k * S + a * 100 + 100, 8, k * S + a * 100)), signals: [], mx: 0, mz: k * S, X: -500, Z: k * S });
for (const quiere of [130, 170]) { let V = 0, n = 0, preso = 0, largo = 0, racha = 0, cambios = 0, toques = 0, ms = 0;
  for (const seed of [1, 2]) { const c = new City(null, { count: 42, seed }); c.hour = 14.5; let v = 30, z = 500, car = 0; const X = [9.8, 6.2]; let x = X[0];
    for (let i = 0; i < 120 * 15; i++) { const me = { x, z, h: 0, vx: 0, vz: -v }; c.tick(1 / 15, w, me, { x, z: z + 6, fx: 0, fz: -1 }); ms += c.ms;
      const gap = [0, 1].map((k) => Math.min(...c.cars.filter((o) => Math.abs(o.x - X[k]) < 1.8 && z - o.z > -7).map((o) => z - o.z - (o.len || 4) / 2 - 2.2), 200)), otro = 1 - car;
      if (gap[car] < v * 1.3 && gap[otro] > gap[car] + 8 && Math.abs(x - X[car]) < 0.4) car = otro, cambios++;
      x += Math.max(-0.2, Math.min(0.2, X[car] - x));
      const quiero = gap[car] < v * 0.6 ? v - 6 : quiere / 3.6; v += Math.max(-0.5, Math.min(0.17, quiero - v)); z -= v / 15;
      if (gap[car] < 0) toques++;
      if (i > 300) { V += v * 3.6; n++; const p = Math.max(...gap) < 25; if (p) preso++, racha++; else racha = 0; largo = Math.max(largo, racha); } } }
  console.log(`quiere ${quiere}: va a ${(V / n).toFixed(0)} km/h, encerrado ${((100 * preso) / n).toFixed(0)} % (racha ${(largo / 15).toFixed(1)} s), ${(cambios / 4).toFixed(1)} cambios/min, cuadros tocándose ${toques}, tránsito ${(ms / n).toFixed(2)} ms`); }
