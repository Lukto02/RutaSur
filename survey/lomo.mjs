// El auto propio rígido (rigid.js) pasando un lomo de burro (el de furniture.js: 3,2 m de largo, 10 cm
// de alto, el que se arma con OSM traffic_calming) y un bache de una rueda (1 m de largo, 6 cm de hondo,
// sólo bajo las ruedas izquierdas), a velocidad sostenida. Mide cabeceo, rolido, el golpe vertical y si
// alguna rueda se despega. Uso: node survey/lomo.mjs [modelo] [km/h ...]
import { vehicle, specFor } from "../src/fisica/physics.js";
import { drive, place, attitude } from "../src/fisica/rigid.js";
// El perfil de furniture.js (no se puede importar en node: importa "./physics" sin extensión).
const BUMP = { length: 3.2, height: 0.1 };
const bumpProfile = (t) => (Math.abs(t) >= BUMP.length / 2 ? 0 : BUMP.height * Math.cos((Math.PI * t) / BUMP.length) ** 2);

const H = 1 / 120,
  deg = (x) => ((x * 180) / Math.PI).toFixed(1);
const name = process.argv[2] || "gol",
  speeds = process.argv.length > 3 ? process.argv.slice(3).map(Number) : [20, 50];
const C = specFor(name);
// El lomo atraviesa la calle en z = -30; el bache, en z = -30 sólo del lado izquierdo (x < 0).
const grounds = {
  lomo: (x, z) => bumpProfile(z + 30),
  bache: (x, z) => (x < -0.2 && x > -1.6 && Math.abs(z + 30) < 0.5 ? -0.06 * Math.cos(Math.PI * (z + 30)) ** 2 : 0),
};
for (const [what, ground] of Object.entries(grounds))
  for (const v of speeds) {
    const p = vehicle(0, 0, 0, false, C);
    p.vz = -v / 3.6;
    p.gear = 1 + Math.max(0, C.gears.findIndex((g) => (v / 3.6 / C.r) * g * C.final * (30 / Math.PI) < 3000));
    place(p, ground);
    let pmin = 0,
      pmax = 0,
      roll = 0,
      ay = 0,
      air = 0,
      lastVy = 0;
    for (let i = 0; i < 20 * 120 && p.z > -50; i++) {
      // Sostiene la velocidad: gas si va lento.
      const u = -p.vz;
      drive(p, { KeyW: u < v / 3.6 }, H, true, ground);
      const a = attitude(p);
      if (p.z < -20) {
        pmin = Math.min(pmin, a.pitch);
        pmax = Math.max(pmax, a.pitch);
        if (Math.abs(a.roll) > Math.abs(roll)) roll = a.roll;
        ay = Math.max(ay, Math.abs(p.rb.V[1] - lastVy) / H / 9.81);
        air = Math.max(air, p.rb.wheels.filter((w) => !w.on).length);
      }
      lastVy = p.rb.V[1];
    }
    console.log(
      `${name} ${what} a ${v}: cabeceo ${deg(pmin)}..${deg(pmax)}°, rolido ${deg(roll)}°, golpe vertical ${ay.toFixed(2)} g, ` +
        `ruedas en el aire ${air}, queda a ${(Math.hypot(p.vx, p.vz) * 3.6).toFixed(0)} km/h`,
    );
  }
