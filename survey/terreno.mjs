// Terreno conducible: recorre en el juego las calles y rutas alrededor de un punto como las pisa el
// auto (world.height + la altura de la calzada de nearest, igual que surfaceY de main.js) cada 1 m y
// mide, por clase de calle:
// - salto: la mayor diferencia de altura entre un metro y el siguiente (escalones);
// - pend: pendiente máxima en 10 m;
// - quiebre: el mayor cambio de pendiente cada 10 m (rampas absurdas, lomos);
// - aire: metros donde a la velocidad de la clase (ruta 100 km/h, calle 50) la curvatura del perfil
//   despega el auto (−v²·y'' > g, medido en 6 m);
// - tapa: puntos de la calzada (eje y bordes) donde la malla del suelo queda por encima de lo que se
//   pisa (rayo para abajo contra el suelo de la tesela).
// Además: triángulos y llamadas de dibujo (renderer.info), y lo que tardó cada tesela en el relieve.
//   node survey/terreno.mjs nombre lat lon [radio=700] [extra de la dirección, p. ej. "relieve=0&dem=terrarium"]
// Escribe survey/cache/terreno/<nombre>.json. Con el servidor en 5194 (o PUERTO=...).
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { intentos, Recarga } from "./juego.mjs";

const [name, lat, lon, radius = 700, extra = ""] = process.argv.slice(2);
const port = process.env.PUERTO || 5194;
const dir = new URL("./cache/terreno/", import.meta.url);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await browser.newPage({ viewport: { width: 640, height: 400 } });
  p.on("pageerror", (e) => console.error("ERR", e.message));
  const url = `http://localhost:${port}/?lat=${lat}&lon=${lon}&rumbo=0${extra ? "&" + extra : ""}`;
  const res = await intentos(p, url, async () => {
    // Que terminen de cargar las teselas de alrededor.
    await p.waitForFunction(() => globalThis.__world.tiles.size >= 4, undefined, { timeout: 240000 }).catch(() => 0);
    await p.waitForTimeout(4000);
    // Si vite recargó la página (otro agente guardó un archivo), se vuelve a esperar.
    if (!(await p.evaluate(() => !!(globalThis.__world && globalThis.__marca)).catch(() => false))) throw new Recarga("recargó");
    return p.evaluate((R) => {
      const w = globalThis.__world,
        car = globalThis.__car,
        ray = new globalThis.__Raycaster();
      const FAST = new Set(["motorway", "trunk", "primary"]);
      const key = (x, z) => Math.round(x * 10) + "," + Math.round(z * 10);
      const all = [],
        seen = new Set();
      for (const t of w.tiles.values())
        for (const r of t.roads) {
          const k = key(r[0], r[1]) + ":" + key(r[2], r[3]);
          if (seen.has(k) || r.bridge || r.ramp) continue;
          seen.add(k);
          if (Math.hypot((r[0] + r[2]) / 2 - car.x, (r[1] + r[3]) / 2 - car.z) < R) all.push(r);
        }
      const ends = new Map();
      for (const r of all)
        for (const k of [key(r[0], r[1]), key(r[2], r[3])]) {
          if (!ends.has(k)) ends.set(k, []);
          ends.get(k).push(r);
        }
      // Cadenas de la misma clase por nudos de dos tramos (una calle de punta a punta o hasta un cruce).
      const used = new Set(),
        chains = [];
      for (const r of all) {
        if (used.has(r)) continue;
        let pts = [
          [r[0], r[1]],
          [r[2], r[3]],
        ];
        used.add(r);
        for (const dirn of [1, 0])
          for (;;) {
            const tip = dirn ? pts[pts.length - 1] : pts[0];
            const next = (ends.get(key(...tip)) || []).filter((s) => !used.has(s) && s[5] === r[5]);
            if (next.length !== 1 || (ends.get(key(...tip)) || []).length > 2) break;
            const s = next[0];
            used.add(s);
            const other = key(s[0], s[1]) === key(...tip) ? [s[2], s[3]] : [s[0], s[1]];
            if (dirn) pts.push(other);
            else pts.unshift(other);
          }
        chains.push({ cls: r[5], w: r[4], pts });
      }
      const land = (x, z) => {
        const t = w.tile(x, z);
        const mesh = t?.group?.children?.[0];
        if (!mesh) return null;
        ray.set({ x, y: 9000, z }, { x: 0, y: -1, z: 0 });
        const hit = ray.intersectObject(mesh, false)[0];
        return hit ? hit.point.y : null;
      };
      const out = {};
      for (const c of chains) {
        // Muestras cada 1 m por el eje.
        const P = [];
        let last = 0;
        for (let k = 1; k < c.pts.length; k++) {
          const [ax, az] = c.pts[k - 1],
            [bx, bz] = c.pts[k],
            L = Math.hypot(bx - ax, bz - az);
          for (let s = k === 1 ? 0 : 1; s <= Math.floor(L); s++) {
            const x = ax + ((bx - ax) * s) / L,
              z = az + ((bz - az) * s) / L;
            if (!w.tile(x, z)) continue;
            const q = w.nearest(x, z, 12, last);
            last = q.lift || 0;
            P.push({ x, z, y: w.height(x, z) + last, nx: -(bz - az) / L, nz: (bx - ax) / L });
          }
        }
        if (P.length < 30) continue;
        const v = FAST.has(c.cls) ? 100 / 3.6 : 50 / 3.6;
        const s = (out[c.cls] ??= { metros: 0, salto: 0, pend: 0, quiebre: 0, aire: 0, tapa: 0, puntos: 0, peor: null });
        s.metros += P.length;
        for (let k = 1; k < P.length; k++) {
          const d = Math.abs(P[k].y - P[k - 1].y);
          if (d > s.salto) (s.salto = d), (s.peor = [P[k].x, P[k].z]);
        }
        for (let k = 10; k < P.length; k++) s.pend = Math.max(s.pend, Math.abs(P[k].y - P[k - 10].y) / 10);
        for (let k = 20; k < P.length; k++) s.quiebre = Math.max(s.quiebre, Math.abs(P[k].y - 2 * P[k - 10].y + P[k - 20].y) / 10);
        for (let k = 6; k + 6 < P.length; k++) {
          const curv = (P[k + 6].y - 2 * P[k].y + P[k - 6].y) / 36;
          if (-v * v * curv > 9.81) s.aire++;
        }
        // Suelo por encima de la calzada: eje y a 40 cm de cada borde, cada 7 m.
        for (let k = 0; k < P.length; k += 7)
          for (const o of [0, c.w / 2 - 0.4, -(c.w / 2 - 0.4)]) {
            const x = P[k].x + P[k].nx * o,
              z = P[k].z + P[k].nz * o;
            const g = land(x, z);
            if (g == null) continue;
            s.puntos++;
            if (g > w.height(x, z) + (w.nearest(x, z, 12, 0).lift || 0) + 0.02) s.tapa++;
          }
      }
      const info = globalThis.__renderer.info.render;
      const tiles = [...w.tiles.values()].map((t) => ({ ...(t.terrain?.stats || {}), tris: t.group?.children?.[0]?.geometry?.index?.count / 3 }));
      return { clases: out, render: { tris: info.triangles, calls: info.calls }, tiles };
    }, +radius);
  });
  const lines = Object.entries(res.clases).sort((a, b) => b[1].metros - a[1].metros);
  console.log(`${name}: clase metros salto(m) pend(%) quiebre(%/10m) aire(m) tapa`);
  for (const [k, s] of lines)
    console.log(
      `  ${k.padEnd(10)} ${String(s.metros).padStart(6)} ${s.salto.toFixed(3).padStart(7)} ${(s.pend * 100).toFixed(1).padStart(6)} ${(s.quiebre * 100).toFixed(2).padStart(7)} ${String(s.aire).padStart(5)} ${s.tapa}/${s.puntos}  peor ${s.peor?.map((v) => v.toFixed(0))}`,
    );
  console.log("render:", res.render, "teselas:", res.tiles.map((t) => `${t.dem ?? "-"} ${Math.round(t.tris ?? 0)} tri ${Math.round(t.ms ?? 0)} ms tol ${t.mesh?.tol?.toFixed(2)}`).join(" | "));
  writeFileSync(new URL(name + ".json", dir), JSON.stringify(res, null, 1));
} finally {
  await browser.close();
}
