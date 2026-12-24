// Mira de cerca un punto que marcó survey/recorrer.mjs (un salto, flotar o hundirse): las calzadas a menos
// de 15 m con su altura en ese punto, y un recorrido de 30 m por la calzada elevada más cercana, metro a metro,
// con lo que elige world.nearest (como el auto), la altura del terreno y la del dibujo (un rayo para abajo).
//   node survey/sondear.mjs lat lon [altura_de_llegada=alta]
// Con el servidor en 5194 (o PUERTO=...).
import { chromium } from "playwright";

const [lat, lon, from = "alta"] = process.argv.slice(2);
const port = process.env.PUERTO || 5194;
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await browser.newPage({ viewport: { width: 400, height: 300 } });
  p.on("pageerror", (e) => console.error("ERR", e.message));
  await p.goto(`http://localhost:${port}/?lat=${lat}&lon=${lon}&rumbo=0`, { timeout: 180000 });
  let out = null;
  for (let attempt = 0; attempt < 6 && !out; attempt++) {
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && document.querySelector("#coords").textContent, undefined, { timeout: 300000 }).catch(() => 0);
    await p.waitForTimeout(4000);
    out = await p
      .evaluate(
        ([lat, lon, from]) => {
          const w = globalThis.__world,
            N = 2 ** 14,
            pi = Math.PI;
          const x = (((+lon + 180) / 360) * N - w.x) * w.size,
            z = (((1 - Math.asinh(Math.tan((+lat * pi) / 180)) / pi) / 2) * N - w.z) * w.size;
          const lines = [];
          const near = [];
          for (const t of w.tiles.values())
            for (const r of t.roads) {
              const L = Math.hypot(r[2] - r[0], r[3] - r[1]),
                s = Math.max(0, Math.min(L, ((x - r[0]) * (r[2] - r[0]) + (z - r[1]) * (r[3] - r[1])) / L)),
                d = Math.hypot(r[0] + ((r[2] - r[0]) * s) / L - x, r[1] + ((r[3] - r[1]) * s) / L - z);
              if (d < 15) near.push({ r, d, s, L, tile: t.x + "," + t.z });
            }
          near.sort((a, b) => a.d - b.d);
          for (const { r, d, s, L, tile } of near)
            lines.push(
              `tesela ${tile} ${r[5]} ancho ${r[4]} ${r.ramp ? "rama" : ""} ${r.bridge ? "puente" + r.bridge : ""} a ${d.toFixed(1)} m, t ${s.toFixed(0)}/${L.toFixed(0)}, alturas ${(r.start || 0).toFixed(2)}→${(r.end || 0).toFixed(2)}`,
            );
          const e = near.find((n) => (n.r.start || 0) + (n.r.end || 0) > 0.6) || near[0];
          if (!e) return lines;
          const r = e.r,
            ux = (r[2] - r[0]) / e.L,
            uz = (r[3] - r[1]) / e.L;
          const ray = new globalThis.__Raycaster();
          const meshes = [];
          for (const t of w.tiles.values()) t.group.traverse((o) => o.isMesh && !o.isInstancedMesh && meshes.push(o));
          // "alta": el primer punto toma la calzada más cercana sea cual sea su altura (con la base lisa de
          // los puentes el lift no es 6,2 justo: es 6,2 más lo que el terreno baja bajo la recta).
          let last = from === "alta" ? null : 0;
          for (let k = -15; k <= 15; k++) {
            const px = x + ux * k,
              pz = z + uz * k;
            const q = w.nearest(px, pz, 12, last);
            const ground = w.height(px, pz),
              y = ground + (q.lift || 0);
            ray.ray.origin.set(px, y + 3, pz);
            ray.ray.direction.set(0, -1, 0);
            ray.far = 10;
            const hits = ray.intersectObjects(meshes, false).filter((h) => h.distance > 0.5);
            const hit = hits[0];
            // Qué malla es: nombre o material, y el color del vértice que tocó (cada lote junta muchas cosas).
            const what = (h) => {
              const g = h.object.geometry,
                c = g.attributes.color,
                i = h.face?.a;
              const col = c && i != null ? [c.getX(i), c.getY(i), c.getZ(i)].map((v) => Math.round(Math.pow(v, 1 / 2.2) * 255).toString(16).padStart(2, "0")).join("") : "";
              return (h.object.name || h.object.material?.type || "?") + " #" + col + " " + (h.point.y - y).toFixed(2);
            };
            lines.push(
              `${String(k).padStart(3)} m: terreno ${ground.toFixed(2)} lift ${(q.lift ?? NaN).toFixed(2)} y ${y.toFixed(2)} dibujo ${hit ? (hit.point.y - y).toFixed(2) : "-"} [${hits.slice(0, 3).map(what).join(" | ")}] calle ${q.seg ? q.seg[5] + (q.seg.ramp ? " rama" : "") + (q.seg.bridge ? " puente" : "") + " a " + q.d.toFixed(1) : "ninguna"}${q.seg === r ? " (la misma)" : ""}`,
            );
            if (q.seg) last = q.lift;
          }
          return lines;
        },
        [lat, lon, from],
      )
      .catch((e) => (console.log("reintento:", e.message), null));
  }
  for (const l of out || ["no cargó"]) console.log(l);
} finally {
  await browser.close();
}
