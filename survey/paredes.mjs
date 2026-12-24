import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
// Paredes invisibles: recorre la calzada alrededor de un punto (una grilla cada 1,5 m, sólo donde
// world.nearest dice que hay calle a nivel) y junta lo sólido de world.obstacles que la toca (a menos
// de 1 m: medio auto). Para cada obstáculo mira si hay algo dibujado ahí: rayos horizontales a 0,5 y
// 1,2 m del piso desde cuatro lados hacia el punto del obstáculo más cercano a la calle. Si ningún rayo
// pega a menos de r + 0,4 m de ese punto, no se ve: es una pared invisible.
// También dice cuánto entra en la calzada cada obstáculo (desde el cordón) aunque se vea: un edificio, un
// poste o un auto estacionado en medio de la calle (METIDO: más de 0,5 m; los estacionados, más de 2,6; las motos, 2,2; los contenedores, 1,7).
// Lo corto (motos, autos) se mira en cinco puntos de su largo y cinco alturas: una moto en diagonal es una lámina con
// huecos y los rayos a la punta pasaban de largo (las "invisibles" de Salta y Mendoza estaban dibujadas en su lugar).
// Más allá de la punta de una calle sin salida no hay calzada, aunque world.nearest la redondee (Pasaje Pedro Deza).
//   PUERTO=5197 node survey/paredes.mjs [lat lon] [radio_m=200]
//   PUERTO=5197 GPU=1 node survey/paredes.mjs [radio_m] nombre,lat,lon nombre,lat,lon ...   (un solo Chromium)
// Sin lat/lon, el lugar de aparición de siempre (Buenos Aires). Dice de qué fuente sale cada obstáculo
// (barrio, neighborhood, roadside, estación, tránsito relevado, postes, árboles, paredes de la tesela...).
import { chromium } from "playwright";

const args = process.argv.slice(2);
const lista = args.filter((a) => a.includes(",")).map((a) => a.split(",")),
  sueltos = args.filter((a) => !a.includes(","));
const R = +(sueltos.length >= 2 ? sueltos[2] : sueltos[0]) || 200;
const lugares = lista.length ? lista : [["", ...(sueltos.length >= 2 ? sueltos : [])]];
const port = process.env.PUERTO || 5194;
const browser = await chromium.launch({
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
const context = await browser.newContext({ viewport: { width: 480, height: 300 } });
async function revisar([nombre, lat, lon]) {
  const t0 = Date.now(),
    p = await context.newPage();
  p.on("pageerror", (e) => console.error("ERR", e.message));
  const q = lat ? `?lat=${lat}&lon=${lon}` : "";
  await p.goto(`http://localhost:${port}/${q}`, { timeout: 180000 });
  await p.waitForFunction(() => globalThis.__world?.tiles?.size && document.querySelector("#coords")?.textContent, undefined, { timeout: 300000 });
  // La ortofoto rearma casas y veredas: se espera (a lo sumo 25 s) y después a que no quede nada por armar.
  const orto = await p.waitForFunction(() => globalThis.__world.tile(0, 0)?.ortho, undefined, { timeout: 25000 }).then(() => true, () => false);
  await p.waitForTimeout(6000);
  const out = await p.evaluate((R) => {
    const w = globalThis.__world,
      scene = globalThis.__scene,
      car = globalThis.__car,
      ray = new globalThis.__Raycaster();
    const V = globalThis.__camera.position.constructor;
    const cx = car.x,
      cz = car.z;
    // Fuente de cada obstáculo: se pide a cada parte por separado y se reconoce por sus números.
    const key = (o) => o.map((v) => Math.round(v * 100)).join(",");
    const tag = (x, z, r) => {
      const m = new Map(),
        put = (src, list) => list.forEach((o) => m.has(key(o)) || m.set(key(o), src));
      const add = (src, f) => {
        const l = [];
        try {
          f(l);
        } catch (e) {}
        put(src, l);
      };
      add("district", (l) => w.district.obstacles(x, z, r, l));
      for (const t of w.tiles.values()) {
        add("barrio", (l) => t.barrio?.obstacles(x, z, r, l));
        add("neighborhood", (l) => t.neighborhood?.obstacles(x, z, r, l));
        add("roadside", (l) => t.roadside?.obstacles(x, z, r, l));
        add("estacion", (l) => t.stations.forEach((s) => s.obstacles?.(x, z, r, l)));
        add("transito9", (l) => t.traffic?.obstacles(x - t.mx, z - t.mz, r, l, t.mx, t.mz));
      }
      return m;
    };
    // Lo dibujado que puede ser sólido: todo lo visible menos lo transparente.
    // Lo que se apaga por distancia (motos y estacionados de barrio.js `lod`, `cull` de world.js) cuenta
    // como dibujado: al acercarse aparece.
    const byDistance = (a) => a.userData?.parked || a.userData?.cull || /^motos /.test(a.name || "");
    const shown = (o) => {
      for (let a = o; a; a = a.parent) if (!a.visible && !(a === o && byDistance(a))) return false;
      const m = o.material;
      return !(m && !Array.isArray(m) && ((m.transparent && m.opacity < 0.3) || m.colorWrite === false));
    };
    const meshes = [];
    scene.traverse((o) => (o.isMesh || o.isInstancedMesh) && shown(o) && meshes.push(o));
    // Las mallas lejos no hacen falta: se filtra por la esfera envolvente.
    const near = meshes.filter((o) => {
      if (o.isInstancedMesh) return true;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const s = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld);
      return Math.hypot(s.center.x - cx, s.center.z - cz) < R + 60 + s.radius;
    });
    const seen = (o, px, pz, lift) => {
      const len = Math.hypot(o[2] - o[0], o[3] - o[1]);
      if (len && len < 6) return [0, 0.25, 0.5, 0.75, 1].some((t) => look(o, o[0] + (o[2] - o[0]) * t, o[1] + (o[3] - o[1]) * t, lift, [0.3, 0.5, 0.7, 0.9, 1.2]));
      return look(o, px, pz, lift, [0.5, 1.2]);
    };
    const look = (o, px, pz, lift, heights) => {
      // Punto del segmento más cercano a (px, pz).
      const ux = o[2] - o[0],
        uz = o[3] - o[1],
        L2 = ux * ux + uz * uz;
      // A 0,4 m de las puntas: en el canto de una pared (el borde de un paso abierto) los rayos pasan de largo.
      const e = L2 ? Math.min(0.5, 0.4 / Math.sqrt(L2)) : 0,
        t = L2 ? Math.max(e, Math.min(1 - e, ((px - o[0]) * ux + (pz - o[1]) * uz) / L2)) : 0;
      const X = o[0] + ux * t,
        Z = o[1] + uz * t,
        g = w.height(X, Z) + (lift || 0);
      const back = o[4] + 2.5;
      for (const hy of heights)
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          ray.set(new V(X - dx * back, g + hy, Z - dz * back), new V(dx, 0, dz));
          ray.near = 0;
          ray.far = back + o[4] + 0.4;
          // Todos los cortes: antes del obstáculo puede haber otra cosa (la moto de al lado).
          if (ray.intersectObjects(near, false).some((h) => Math.hypot(h.point.x - X, h.point.z - Z) < o[4] + 0.4)) return true;
        }
      return false;
    };
    // Puntas de calle: cuántos tramos llegan a cada una (los de dos teselas, una vez).
    const ends = new Map(),
      once = new Set(),
      near1 = (x, z) => Math.round(x / 1.5) + "," + Math.round(z / 1.5);
    for (const t of w.tiles.values())
      for (const r of t.roads) {
        const id = r.slice(0, 4).map((v) => Math.round(v)).join();
        if (once.has(id)) continue;
        once.add(id);
        for (const k of [near1(r[0], r[1]), near1(r[2], r[3])]) ends.set(k, (ends.get(k) || 0) + 1);
      }
    const beyond = (n, x, z) =>
      [[0, 2], [2, 0]].some(([a, b]) => {
        const s = n.seg;
        if ((x - s[a]) * (s[b] - s[a]) + (z - s[a + 1]) * (s[b + 1] - s[a + 1]) >= 0) return false;
        let c = 0;
        const i = Math.round(s[a] / 1.5),
          j = Math.round(s[a + 1] / 1.5);
        for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) c += ends.get(i + u + "," + (j + v)) || 0;
        return c < 2;
      });
    const found = new Map();
    let samples = 0;
    for (let x = cx - R; x <= cx + R; x += 1.5)
      for (let z = cz - R; z <= cz + R; z += 1.5) {
        const n = w.nearest(x, z, 12, 0);
        if (!n.seg || n.d > n.w / 2 - 0.3 || (n.lift || 0) > 0.5 || n.kind === "track" || beyond(n, x, z)) continue;
        samples++;
        for (const o of w.obstacles(x, z, 1)) {
          const ux = o[2] - o[0],
            uz = o[3] - o[1],
            L2 = ux * ux + uz * uz,
            t = L2 ? Math.max(0, Math.min(1, ((x - o[0]) * ux + (z - o[1]) * uz) / L2)) : 0;
          const d = Math.hypot(o[0] + ux * t - x, o[1] + uz * t - z) - o[4];
          if (d > 1) continue;
          const k = key(o),
            // Cuánto entra desde el cordón: lo que falta hasta el borde en el punto que toca.
            inside = d < 0.3 ? n.w / 2 - n.d - Math.max(0, d) : 0;
          if (found.has(k) && inside > found.get(k).inside) Object.assign(found.get(k), { inside, ix: x, iz: z, w: n.w });
          if (!found.has(k)) found.set(k, { inside, ix: x, iz: z, w: n.w, o, x, z, d, lift: n.lift || 0, name: n.seg?.name || n.kind || "" });
          else if (d < found.get(k).d) Object.assign(found.get(k), { x, z, d });
        }
      }
    const rows = [];
    for (const [k, f] of found) {
      const src = tag(f.x, f.z, 1.2).get(k) || "postes/paredes de la tesela";
      if (src === "transito9") continue; // se mueven: no es pared
      rows.push({ inside: f.inside, ix: f.ix - cx, iz: f.iz - cz, w: f.w, parked: !!f.o[5], src, x: f.x - cx, z: f.z - cz, d: f.d, r: f.o[4], len: Math.hypot(f.o[2] - f.o[0], f.o[3] - f.o[1]), name: f.name, ok: seen(f.o, f.x, f.z, f.lift) });
    }
    return { samples, rows, meshes: near.length };
  }, R);
  const bad = out.rows.filter((r) => !r.ok);
  const by = {};
  for (const r of out.rows) {
    by[r.src] ||= { total: 0, invisibles: 0 };
    by[r.src].total++;
    if (!r.ok) by[r.src].invisibles++;
  }
  console.log(`\n== ${nombre || "aparición"}${orto ? "" : " (sin ortofoto)"} · ${Math.round((Date.now() - t0) / 1000)} s\n${out.samples} puntos de calzada, ${out.meshes} mallas cerca, ${out.rows.length} obstáculos tocan la calle`);
  for (const [s, v] of Object.entries(by)) console.log(`  ${s.padEnd(28)} ${String(v.total).padStart(4)} sobre la calle, ${v.invisibles} invisibles`);
  bad.sort((a, b) => a.d - b.d);
  for (const r of bad.slice(0, 15))
    console.log(`INVISIBLE ${r.src.padEnd(28)} x ${r.x.toFixed(1).padStart(7)} z ${r.z.toFixed(1).padStart(7)}  metido ${(-r.d).toFixed(2)} m  r ${r.r.toFixed(2)}  largo ${r.len.toFixed(1)}  (${r.name})`);
  console.log(`${bad.length} paredes invisibles sobre la calle (coordenadas relativas al auto)`);
  const metidos = out.rows.filter((r) => r.inside > (r.parked ? 2.6 : r.src === "barrio" && r.r === 0.35 ? 2.2 : r.r === 0.62 ? 1.7 : 0.5)).sort((a, b) => b.inside - a.inside);
  for (const r of metidos.slice(0, 15))
    console.log(`METIDO ${(r.parked ? "auto estacionado" : r.src).padEnd(20)} x ${r.ix.toFixed(1).padStart(7)} z ${r.iz.toFixed(1).padStart(7)}  entra ${r.inside.toFixed(2)} de ${r.w.toFixed(1)} m  r ${r.r.toFixed(2)} largo ${r.len.toFixed(1)}  (${r.name})${r.ok ? "" : " INVISIBLE"}`);
  console.log(`${metidos.length} obstáculos metidos en la calzada`);
  await p.close();
}
try {
  for (const l of lugares) await revisar(l).catch((e) => console.log(l[0], "FALLÓ", e.message.split("\n")[0]));
} finally {
  await browser.close();
}
