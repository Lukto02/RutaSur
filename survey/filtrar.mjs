// Cuánto tránsito se pasa manejando rápido: una ruta de doble mano y una autopista rectas de 24 km en el campo, sin navegador.
// El auto propio es un fantasma que va por su carril a velocidad fija (no frena ni choca): cuenta a cuántos pasa, cuántos vienen de
// frente, el hueco entre uno y otro (s) y el rato más largo sin nadie.   node survey/filtrar.mjs [carpeta con otro city.js]
import { pathToFileURL } from "node:url";
const { City } = await import(process.argv[2] ? pathToFileURL(process.argv[2] + "/src/transito/city.js").href : "../src/transito/city.js");
const S = 1000, seg = (x, z, u, v, kind, w, oneway) => { const r = [x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)]; r.oneway = oneway; return r; };
function mundo(tipo) {
  const tiles = new Map();
  for (let k = -24; k <= 2; k++) { const roads = [];
    for (let a = 0; a < S; a += 100) { const z = k * S + a;
      if (tipo === "ruta") roads.push(seg(0, z + 100, 0, z, "primary", 7.3, 0));
      else roads.push(seg(8, z + 100, 8, z, "motorway", 7.5, 1), seg(-8, z, -8, z + 100, "motorway", 7.5, 1)); }
    tiles.set("0," + k, { roads, signals: [], mx: 0, mz: k * S, X: -500, Z: k * S }); }
  return { tiles, obstacles: () => [], height: () => 0, bump: () => null, clock: 0, size: S };
}
console.log("tipo      km/h hora | cupo autos | paso/min frente/min | hueco medio  máx (s)");
for (const [tipo, kmh] of [["ruta", 110], ["ruta", 140], ["autopista", 130], ["autopista", 170]]) for (const hora of [14.5, 3]) {
  let paso = 0, frente = 0, huecos = [], cupo = 0, n = 0, T = 0;
  for (const seed of [1, 2]) { const w = mundo(tipo), c = new City(null, { count: 42, seed }); c.hour = hora;
    const v = kmh / 3.6, me = { x: tipo === "ruta" ? 1.8 : 9.8, z: 500, h: 0, vx: 0, vz: -v, fantasma: true }, antes = new Map(); let ult = 0;
    for (let i = 0; i < 150 * 15; i++) { const t = i / 15; me.z -= v / 15; c.tick(1 / 15, w, me, { x: me.x, z: me.z + 6, fx: 0, fz: -1 });
      for (const o of c.cars) { const d = o.z - me.z, a = antes.get(o.id); if (a !== undefined && a < 0 && d >= 0 && t > 20) { if (o.vz < 0) { paso++; huecos.push(t - ult); ult = t; } else frente++; } antes.set(o.id, d); }
      if (t <= 20) ult = 20; else if (i % 15 === 0) cupo += c.target, n++, T += c.cars.length; }
    huecos.push(150 - ult); }
  const min = (2 * 130) / 60; console.log(tipo.padEnd(10), kmh, String(hora).padStart(5), "|", (cupo / n).toFixed(1).padStart(4), (T / n).toFixed(1).padStart(5), "|", (paso / min).toFixed(1).padStart(8), (frente / min).toFixed(1).padStart(9), " |", (huecos.reduce((a, b) => a + b, 0) / huecos.length).toFixed(1).padStart(8), Math.max(...huecos).toFixed(0).padStart(6));
}
