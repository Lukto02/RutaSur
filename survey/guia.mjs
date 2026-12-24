// La guía del GPS sobre calles reales (volcadas por survey/volcar-transito.mjs): viajes al azar manejados por la línea del camino.
//   node survey/guia.mjs [viajes=40] [nombre ...]     (VER=n: las indicaciones de n viajes por lugar)
// recalculó: veces que buscó otro camino yendo por el que marcaba; saltos: veces que la indicación volvió a una anterior o la
// distancia a la esquina creció más de 5 m; tarde: indicaciones que aparecieron con la esquina a menos de 25 m (y sin avisar en `luego`).
import { readFileSync, readdirSync } from "node:fs";
import { Graph } from "../src/transito/city.js";
import { camino } from "../src/transito/camino.js";
import { Gps } from "../src/viajes/gps.js";
import { girosDe, lector } from "../src/calles/giros.js";
import { cargar } from "./transito-real.mjs";
lector.leer = async (key) => { try { return JSON.parse(readFileSync(new URL(`../public/osm-giros/${key}.json`, import.meta.url), "utf8")); } catch { return null; } };
const n = +process.argv[2] || 40, lugares = process.argv.length > 3 ? process.argv.slice(3) : readdirSync(new URL("./cache/transito-real/", import.meta.url)).map((f) => f.slice(0, -5));
for (const lugar of lugares) {
  const w = cargar(lugar), g = new Graph();
  g.giros.entra = () => {};
  for (let k = 0; k < 500; k++) g.sync(w, 50);
  for (const [key, t] of w.tiles) { const [i, j] = key.split(",").map(Number); g.giros.poner(t, await girosDe(i, j, (a, b) => [t.X + (a - i) * w.size, t.Z + (b - j) * w.size])); }
  g.giros.paso();
  const arcos = [...g.edges.values()].filter((e) => e.len > 12);
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const c = { viajes: 0, llegó: 0, recalculó: 0, saltos: 0, tarde: 0, dichas: 0, km: 0 }, tipos = {};
  for (let v = 0; v < n; v++) {
    const e = arcos[Math.floor(rnd() * arcos.length)], o = arcos[Math.floor(rnd() * arcos.length)], d = e.oneway || 1, gx = (o.ax + o.bx) / 2, gz = (o.az + o.bz) / 2;
    let x = (e.ax + e.bx) / 2, z = (e.az + e.bz) / 2, h = Math.atan2(e.ux * d, -e.uz * d), now = 0, path = null, antes = null, ve = [], pre = null;
    if (!camino(g, x, z, h, gx, gz)?.llega) continue;
    c.viajes++;
    const gps = new Gps(); gps.set(0, 0, "x");
    for (let k = 0; k < 6000; k++) {
      if (gps.tick((now += 100), g, x, z, gx, gz, h) === "llegaste") { c.llegó++; break; }
      if (!gps.path) break;
      if (path && gps.path !== path) { c.recalculó++; if (process.env.VER) console.log("   recalculó en", x.toFixed(0), z.toFixed(0), "fuera", antes?.texto, "→", gps.info.turn?.texto); }
      path = gps.path;
      const t = gps.info.turn;
      if (t && t.texto !== antes?.texto) {
        c.dichas++; tipos[t.tipo] = (tipos[t.tipo] || 0) + 1;
        if (t.d < 25 && antes && pre?.texto !== t.texto) c.tarde++;
        ve.push(`${Math.round(t.d)} m ${t.texto}${t.carril ? " [" + t.carril.texto + " de " + t.carril.total + "]" : ""}`);
      } else if (t && antes && t.texto === antes.texto && t.d > antes.d + 5 && antes.d > 12) c.saltos++;
      antes = t; pre = gps.info.luego;
      // 1,2 m por cuadro hacia un punto de la línea 7 m adelante.
      let falta = 7, [px, pz] = [x, z];
      for (let i = gps.next; i < path.length && falta > 0; i++) { const q = path[i], l = Math.hypot(q[0] - px, q[1] - pz); if (l > falta) { px += ((q[0] - px) * falta) / l; pz += ((q[1] - pz) * falta) / l; falta = 0; } else [px, pz, falta] = [q[0], q[1], falta - l]; }
      h = Math.atan2(px - x, -(pz - z)); x += Math.sin(h) * 1.2; z -= Math.cos(h) * 1.2; c.km += 0.0012;
    }
    if (v < +process.env.VER) console.log(`  viaje ${v}:\n    ` + ve.join("\n    "));
  }
  console.log(lugar.padEnd(9), Object.entries(c).map(([k, q]) => k + " " + (k === "km" ? q.toFixed(0) : q)).join(", "), JSON.stringify(tipos));
}
