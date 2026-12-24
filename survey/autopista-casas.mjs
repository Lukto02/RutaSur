// Autopistas y puentes: casas cuya planta pisa la calzada y asoma sobre ella, y metros de autopista con la otra mano pegada y nada en el medio.
//   GPU=1 node survey/autopista-casas.mjs nombre,lat,lon …
import "./turno-gpu.mjs"; import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of process.argv.slice(2)) {
  const [n, lat, lon] = l.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  p.on("pageerror", (e) => console.log(n, "ERR", e.message.slice(0, 200)));
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14&policia=0&trafico=0`, { waitUntil: "commit", timeout: 90000 });
  await p.waitForFunction(() => globalThis.__world && globalThis.__coche && [...__world.tiles.values()].some((t) => t.stations && t.group), undefined, { timeout: 60000 }).catch(() => console.log(n, "sin calles"));
  await p.waitForTimeout(9000).catch(() => {});
  console.log(n, JSON.stringify(await p.evaluate(async () => {
    const { deckAt } = await import("/src/calles/bridges.js"), { closest } = await import("/src/mapa/world.js").then((m) => m.closest ? m : import("/roads.js")).catch(() => ({}));
    const cerca = closest || ((x, z, r) => { const dx = r[2] - r[0], dz = r[3] - r[1], t = Math.max(0, Math.min(1, ((x - r[0]) * dx + (z - r[1]) * dz) / (dx * dx + dz * dz || 1))); return { d: Math.hypot(x - r[0] - t * dx, z - r[1] - t * dz), x: r[0] + t * dx, z: r[1] + t * dz }; });
    const out = { teselas: 0, casas: 0, asoman: 0, bajo: 0, ej: [], autopista: 0, conPareja: 0, enPuente: 0, sinNada: 0, sinEj: [] };
    for (const t of __world.tiles.values()) {
      if (!t.roads) continue; out.teselas++;
      const altas = t.roads.filter((r) => (r.bridge || r.ramp || r.start || r.end || r[5] === "motorway") && r[5] !== "track" && !r.foso);
      const cel = [...(t.neighborhood?.cells?.values() || [])].flatMap((c) => c.houses);
      for (const h of cel) {
        out.casas++;
        let peor = 0, dk = 0, quien;
        const V = h.vertices, pts = []; for (let i = 0; i < V.length; i++) { const a = V[i], c = V[(i + 1) % V.length], m = Math.max(1, Math.ceil(Math.hypot(a[0] - c[0], a[1] - c[1]) / 2)); for (let k = 0; k < m; k++) pts.push([a[0] + (c[0] - a[0]) * k / m, a[1] + (c[1] - a[1]) * k / m]); } pts.push([h.x, h.z]);
        for (const r of altas) { const w = r[4] / 2; if (Math.hypot((r[0] + r[2]) / 2 - h.x, (r[1] + r[3]) / 2 - h.z) > 60 + Math.hypot(r[2] - r[0], r[3] - r[1]) / 2) continue;
          for (const [x, z] of pts) { const q = cerca(x, z, r), e = w - q.d; if (e > peor) { peor = e; dk = deckAt(r, x, z); quien = r; } } }
        if (peor > 0.3) { if (h.h > dk) { out.asoman++; if (out.ej.length < 400) out.ej.push([+peor.toFixed(1), +dk.toFixed(1), +h.h.toFixed(1), quien[5] + (quien.bridge ? "+puente" : "") + (quien.ramp ? "+rama" : ""), ...__world.ll(h.x, h.z).map((v) => +v.toFixed(5))]); } else out.bajo++; }
      }
      // Cada 5 m, de un eje al otro: ¿lo corta alguna defensa?
      const cr = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
      const corta = (ax, az, bx, bz, y) => { const L = [], R = Math.hypot(ax - bx, az - bz) / 2 + 1; for (const D of t.defensas || []) for (const k of [0, 1.4, -1.4]) D.near((ax + bx) / 2, (az + bz) / 2, R, y + k, L);
        return L.some((o) => cr(ax, az, bx, bz, o[0], o[1]) * cr(ax, az, bx, bz, o[2], o[3]) <= 0 && cr(o[0], o[1], o[2], o[3], ax, az) * cr(o[0], o[1], o[2], o[3], bx, bz) <= 0); };
      for (const r of t.roads) if (r[5] === "motorway" && !r.ramp && !r.foso && r.partner) { const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
        for (let d = 2.5; d < L; d += 5) { const x = r[0] + (r[2] - r[0]) * d / L, z = r[1] + (r[3] - r[1]) * d / L; if (x < t.x0 || !__world.tile || __world.tile(x, z) !== t) continue; const q = cerca(x, z, r.partner); if (q.d > r.islandD + 4) continue; const hueco = q.d - (r[4] + r.partner[4]) / 2, k = (r.bridge ? "P" : "S") + (hueco < 8 ? "<8" : ">8"); const m = (out.div ??= {})[k] ??= [0, 0]; m[0] += 5; if (!corta(x, z, q.x, q.z, __world.height(x, z) + deckAt(r, x, z))) { m[1] += 5; if (hueco < 8) out.sinEj.push([r.bridge ? 1 : 0, +hueco.toFixed(1), +deckAt(r, x, z).toFixed(1), +(deckAt(r.partner, q.x, q.z) - deckAt(r, x, z)).toFixed(1), ...__world.ll(x, z).map((v) => +v.toFixed(5))]); } } }
      for (const r of t.roads) if (r[5] === "motorway" && !r.ramp && !r.foso) {
        const L = Math.hypot(r[2] - r[0], r[3] - r[1]); out.autopista += L; if (!r.partner) continue; out.conPareja += L; const hueco = r.islandD - (r[4] + r.partner[4]) / 2;
        const k = (r.bridge ? "puente " : "suelo ") + (hueco < -1.5 ? "encimadas" : hueco < 2.5 ? "<2,5" : hueco < 8 ? "2,5-8" : hueco < 16 ? "8-16" : ">16"); out[k] = Math.round((out[k] || 0) + L); if (r.bridge) out.enPuente += L;
      } else if (r[5] === "trunk" && r.partner && !r.ramp) { const L = Math.hypot(r[2] - r[0], r[3] - r[1]), hueco = r.islandD - (r[4] + r.partner[4]) / 2, k = "semi " + (r.bridge ? "puente " : "suelo ") + (hueco < 2.5 ? "<2,5" : hueco < 8 ? "2,5-8" : ">8"); out[k] = Math.round((out[k] || 0) + L); }
    }
    out.ej.sort((a, b) => b[0] - a[0]); out.ej = out.ej.slice(0, 5); for (const k of ["autopista", "conPareja", "enPuente"]) out[k] = Math.round(out[k]); out.sinEj = out.sinEj.filter((_, i, A) => i % Math.ceil(A.length / 5) === 0); return out;
  })));
  await p.close();
}
await b.close(); process.exit();
