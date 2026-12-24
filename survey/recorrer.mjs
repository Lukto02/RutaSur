// Recorre en el juego las ramas de enlace y los puentes alrededor de un punto, como lo haría el auto:
// cada 1 m por el eje de la rama, con world.nearest y la altura anterior (igual que main.js), y mira
// - saltos de altura de más de 25 cm entre un metro y el siguiente (escalones, caer al vacío);
// - que la calle que elige nearest sea la rama y no otra de arriba o de abajo;
// - y la diferencia entre esa altura y lo que se dibuja (un rayo para abajo contra las mallas de las
//   calzadas): flotar o hundirse.
//   GPU=1 PUERTO=5197 node survey/recorrer.mjs nombre lat lon [radio_m=300]
// o varios con un solo Chromium: node survey/recorrer.mjs nombre,lat,lon[,radio] ...
// Escribe un resumen por rama y el peor caso. Con el servidor en 5194 (o PUERTO=...).
import "./turno-gpu.mjs"; // con GPU=1
import { chromium } from "playwright";

const args = process.argv.slice(2),
  puntos = args[0]?.includes(",") ? args.map((a) => a.split(",")) : [args];
const port = process.env.PUERTO || 5194;
const browser = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
for (const [name, lat, lon, radius = 300] of puntos) try {
  const p = await browser.newPage({ viewport: { width: 500, height: 400 } });
  p.on("pageerror", (e) => console.error("ERR", e.message));
  await p.goto(`http://localhost:${port}/?lat=${lat}&lon=${lon}&rumbo=0`, { timeout: 180000 });
  let res = null;
  for (let attempt = 0; attempt < 6 && !res; attempt++) {
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && document.querySelector("#coords").textContent, undefined, { timeout: 300000 }).catch(() => 0);
    await p.waitForTimeout(5000);
    res = await p
      .evaluate((R) => {
        const w = globalThis.__world,
          T = { Raycaster: globalThis.__Raycaster };
        const key = (x, z) => Math.round(x * 10) + "," + Math.round(z * 10);
        // Tramos de rama o de puente de todas las teselas, sin repetir (las teselas se pisan en el borde).
        const all = [],
          seen = new Set();
        for (const t of w.tiles.values())
          for (const r of t.roads) {
            const k = key(r[0], r[1]) + ":" + key(r[2], r[3]);
            if (seen.has(k)) continue;
            seen.add(k);
            all.push(r);
          }
        const ends = new Map();
        for (const r of all)
          for (const k of [key(r[0], r[1]), key(r[2], r[3])]) {
            if (!ends.has(k)) ends.set(k, []);
            ends.get(k).push(r);
          }
        const elevated = (r) => r.ramp || r.bridge || r.start > 0.3 || r.end > 0.3;
        // Cadenas: tramos de rama/puente seguidos (por nudos con exactamente dos tramos de la cadena).
        const used = new Set(),
          chains = [];
        for (const r of all) {
          if (used.has(r) || !elevated(r) || !(r.ramp || r.bridge)) continue;
          if (Math.hypot((r[0] + r[2]) / 2, (r[1] + r[3]) / 2) > R) continue;
          // Ir para atrás hasta la punta.
          let head = r,
            hx = r[0],
            hz = r[1];
          const back = new Set([r]);
          for (;;) {
            const next = (ends.get(key(hx, hz)) || []).filter((s) => s !== head && !back.has(s) && (s.ramp || s.bridge) && s[5] === r[5]);
            if (next.length !== 1) break;
            head = next[0];
            back.add(head);
            const fwd = key(head[2], head[3]) === key(hx, hz);
            [hx, hz] = fwd ? [head[0], head[1]] : [head[2], head[3]];
          }
          // Y para adelante desde la punta, armando la polilínea.
          const pts = [[hx, hz]],
            segs = [];
          let cur = head,
            cx = hx,
            cz = hz;
          while (cur && !used.has(cur)) {
            used.add(cur);
            segs.push(cur);
            const fwd = key(cur[0], cur[1]) === key(cx, cz);
            [cx, cz] = fwd ? [cur[2], cur[3]] : [cur[0], cur[1]];
            pts.push([cx, cz]);
            const next = (ends.get(key(cx, cz)) || []).filter((s) => s !== cur && !used.has(s) && (s.ramp || s.bridge) && s[5] === r[5]);
            cur = next.length === 1 ? next[0] : null;
          }
          chains.push({ pts, segs, ramp: !!r.ramp, kind: r[5] });
        }
        // Mallas de calzada para el rayo: todas las de las teselas (sin árboles ni autos instanciados).
        const meshes = [];
        for (const t of w.tiles.values()) t.group.traverse((o) => o.isMesh && !o.isInstancedMesh && meshes.push(o));
        const ray = new T.Raycaster();
        const out = [];
        for (const c of chains) {
          const L = c.pts.reduce((s, q, k) => s + (k ? Math.hypot(q[0] - c.pts[k - 1][0], q[1] - c.pts[k - 1][1]) : 0), 0);
          if (L < 30) continue;
          let worst = { jump: 0, off: 0, wrong: 0, float: 0, sink: 0, maxLift: 0, grade: 0, n: 0 };
          for (const dir of [1, -1]) {
            const pts = dir > 0 ? c.pts : [...c.pts].reverse();
            // Si la cadena arranca en un puente (la punta está en alto), se arranca arriba: con lift 0 se recorría el
            // suelo de abajo y daba escalones de 0,5 a 1,1 m que no están en la rama.
            const s0 = dir > 0 ? c.segs[0] : c.segs.at(-1),
              alta = (key(s0[0], s0[1]) === key(pts[0][0], pts[0][1]) ? s0.start : s0.end) || 0;
            let last = alta || null,
              lastY = null,
              wrong = 0;
            for (let k = 1; k < pts.length; k++) {
              const [ax, az] = pts[k - 1],
                [bx, bz] = pts[k],
                l = Math.hypot(bx - ax, bz - az);
              for (let t = 0; t < l; t += 1) {
                const x = ax + ((bx - ax) * t) / l,
                  z = az + ((bz - az) * t) / l;
                // Primer punto: como el auto que llega desde la calle de abajo (altura 0 o la del nudo).
                // Fuera de las teselas cargadas no se cuenta (la cadena sigue en una tesela vecina sin cargar).
                // Después de un hueco no se compara con el último punto (daba saltos que no eran).
                // Tampoco se arrastra la altura: al volver, la cadena puede estar a mitad de la rama (lift 1 m) y con
                // lift 0 el auto elegía la calle de abajo que pasa a 10 m (saltos de 1,1 m que no eran).
                if (!w.tile(x, z)) {
                  lastY = null;
                  last = undefined;
                  continue;
                }
                worst.n++;
                const q = w.nearest(x, z, 12, last === undefined ? null : (last ?? 0));
                if (!q.seg) {
                  worst.off++;
                  lastY = null;
                  last = undefined;
                  continue;
                }
                if (!c.segs.includes(q.seg) && Math.abs((q.lift || 0) - (c.segs[0].start || 0)) > 3 && q.seg[5] !== c.kind) wrong++;
                const y = w.height(x, z) + (q.lift || 0);
                if (lastY != null) {
                  if (Math.abs(y - lastY) > worst.jump)
                    worst.jumpAt = w.ll(x, z).map((v) => v.toFixed(6)).join(",") + ` lift ${(last ?? 0).toFixed(2)}→${(q.lift || 0).toFixed(2)}${q.seg.bridge ? " puente" : ""}`;
                  worst.jump = Math.max(worst.jump, Math.abs(y - lastY));
                  worst.grade = Math.max(worst.grade, Math.abs(y - lastY) / 1);
                }
                worst.maxLift = Math.max(worst.maxLift, q.lift || 0);
                last = q.lift || 0;
                lastY = y;
                if (dir > 0 && Math.round(t) % 3 === 0) {
                  ray.set({ x, y: y + 3, z }, { x: 0, y: -1, z: 0 });
                  ray.ray.origin.set(x, y + 3, z);
                  ray.ray.direction.set(0, -1, 0);
                  ray.far = 8;
                  const hit = ray.intersectObjects(meshes, false).find((h) => h.distance > 0.5);
                  if (hit) {
                    const d = hit.point.y - y;
                    if (d > worst.sink && d > 0.3) worst.sinkAt = w.ll(x, z).map((v) => v.toFixed(6)).join(",") + " " + (hit.object.name || hit.object.material?.name || "");
                    if (-d > worst.float && -d > 0.3) worst.floatAt = w.ll(x, z).map((v) => v.toFixed(6)).join(",");
                    worst.float = Math.max(worst.float, -d);
                    worst.sink = Math.max(worst.sink, d);
                  }
                }
              }
            }
            worst.wrong = Math.max(worst.wrong, wrong);
          }
          const [la, lo] = w.ll(c.pts[0][0], c.pts[0][1]);
          out.push({ at: la.toFixed(6) + "," + lo.toFixed(6), kind: c.kind + (c.ramp ? " rama" : " puente"), L: Math.round(L), ...Object.fromEntries(Object.entries(worst).map(([k, v]) => [k, typeof v === "number" ? +v.toFixed(2) : v])) });
        }
        return out;
      }, +radius)
      .catch((e) => (console.log("reintento:", e.message), null));
  }
  if (!res) throw new Error("no cargó");
  res.sort((a, b) => b.jump - a.jump);
  for (const r of res) console.log(name, JSON.stringify(r));
  const bad = res.filter((r) => r.jump > 0.25 || r.off || r.wrong || r.float > 0.3 || r.sink > 0.3);
  console.log(name, "cadenas", res.length, "con problemas", bad.length);
  await p.close();
} catch (e) {
  console.log(name, "FALLÓ", e.message.split("\n")[0]);
}
await browser.close();
