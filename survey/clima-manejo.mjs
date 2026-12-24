// Lo que el viento y la nieve le hacen al auto, en node con la física del juego: node survey/clima-manejo.mjs
import { vehicle } from "../src/fisica/physics.js";
import { drive } from "../src/fisica/rigid.js";
import { conNieve, empuje } from "../src/cielo/clima.js";
import { SURFACES } from "../src/fisica/surface.js";
const DT = 1 / 120, asf = Object.values(SURFACES).find((s) => /asfalto/i.test(s.name)) || Object.values(SURFACES)[0];
const corre = ({ v, viento = null, manto = 0, k = {}, s }) => {
  const p = vehicle(0, 0, 0);
  p.vz = -v;
  p.gear = v < 13 ? 1 : v < 22 ? 2 : v < 30 ? 3 : 4;
  const piso = { s: conNieve([asf, asf, asf, asf], manto), wet: 0, puddle: () => 0 };
  let t = 0;
  for (; t < s && !(k.Space === undefined && k.KeyS && Math.hypot(p.vx, p.vz) < 0.5); t += DT) {
    // Racha: sube en 1 s, como weather.js.
    if (viento) { const [x, z] = empuje(p, [viento * Math.min(1, t), 0], p.spec?.m || 1100, p.spec?.cda); p.push = [x, 0, z]; }
    drive(p, k, DT, piso, () => 0);
  }
  return { x: p.x, z: -p.z, v: Math.hypot(p.vx, p.vz), h: p.h, t };
};
for (const kmh of [60, 90, 120]) {
  const a = corre({ v: kmh / 3.6, k: { KeyW: true }, s: 3 }), row = [8, 15, 22].map((w) => { const b = corre({ v: kmh / 3.6, viento: w, k: { KeyW: true }, s: 3 }); return `${w} m/s: ${(b.x - a.x).toFixed(2)} m`; });
  console.log(`${kmh} km/h, corrimiento en 3 s sin tocar nada:`, row.join(" · "));
}
for (const m of [0, 0.3, 0.6, 1]) { const b = corre({ v: 80 / 3.6, manto: m, k: { KeyS: true }, s: 20 }); console.log(`nieve ${m}: de 80 a 0 en ${b.z.toFixed(0)} m, ${b.t.toFixed(1)} s`); }
for (const m of [0, 1]) { const b = corre({ v: 60 / 3.6, manto: m, k: { KeyD: true, KeyW: true }, s: 3 }); console.log(`nieve ${m}: a 60 doblando 3 s gira ${(b.h * 57.3).toFixed(0)}°, queda a ${(b.v * 3.6).toFixed(0)} km/h`); }
