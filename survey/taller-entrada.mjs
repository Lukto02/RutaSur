// El perfil que pisa el auto al entrar a los talleres (y estaciones) cercanos: altura sobre la calle cada 25 cm y el mayor escalón.
// node survey/taller-entrada.mjs nombre,lat,lon ...   (PUERTO; FOTOS=carpeta saca una vista de cada taller; con EST=1, de las estaciones)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
await Promise.all([0].map(async (q) => {
  for (const [k, l] of process.argv.slice(2).entries()) {
    if (false) continue;
    const [n, lat, lon] = l.split(","), p = await b.newPage({ viewport: process.env.FOTOS ? { width: 960, height: 540 } : { width: 240, height: 140 } });
    try {
      await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14&policia=0&trafico=0`, { waitUntil: "commit", timeout: 90000 });
      await p.waitForFunction(() => !!(globalThis.__world && !__world.pending.size && document.querySelector("#coords")?.textContent), undefined, { timeout: 90000 }).catch(() => {});
      await p.waitForTimeout(9000);
      console.log(await p.evaluate(([n, process_est]) => {
        const out = [];
        for (const t of __world.tiles.values()) for (const s of t.stations || []) {
          const pisa = (u, v) => { const [x, z] = s.point(u, v), y = __world.height(x, z); return Math.max(y, __world.curb(x, z, y)); };
          // A qué distancia del frente (y del fondo) está la calle más cercana, y quién hay entre los dos.
          const calle = (x, z) => { let d = 1e9; for (const t of __world.tiles.values()) for (const l of t.segments?.values?.() || []) for (const r of l) { if (r[5] === "service") continue; const a = r[2] - r[0], b = r[3] - r[1], k = Math.max(0, Math.min(1, ((x - r[0]) * a + (z - r[1]) * b) / (a * a + b * b || 1))); d = Math.min(d, Math.hypot(x - r[0] - a * k, z - r[1] - b * k) - r[4] / 2); } return d.toFixed(1); };
          if (process_est && !s.taller && !s.costado) out.push(`${n} calle ${s.brand} ${s.source || ""} frente ${calle(...s.point(0, s.ad))} fondo ${calle(...s.point(0, -s.ad))} lados ${calle(...s.point(s.aw, 0))} ${calle(...s.point(-s.aw, 0))} · ${__world.ll(s.x, s.z).map((q) => q.toFixed(5)).join(",")}`);
          const donde = (s.taller ? s.nombre : s.brand) + ' ' + __world.ll(...s.point(0, s.ad + 5)).map((q) => q.toFixed(6)).join(',');
          const F = s.taller ? 10.5 : s.ad, us = s.taller ? [-5, -3.75, 0, 5] : [-s.aw * 0.6, 0, s.aw * 0.6];
          for (const u of us) {
            const v = []; for (let d = -1; d <= 6; d += 0.25) v.push(pisa(u, F + d));
            const esc = Math.max(...v.slice(1).map((y, i) => Math.abs(y - v[i]))), base = v.at(-1);
            out.push(`${n} ${s.taller ? "taller " + donde : "estación " + s.brand} ${__world.ll ? "" : ""} u ${u.toFixed(1)} escalón ${(esc * 100).toFixed(0)} cm: ${v.filter((_, i) => i % 2 === 0).map((y) => ((y - base) * 100).toFixed(0)).join(" ")}`);
          }
        }
        return out.join("\n") || n + " sin talleres";
      }, [n, !!process.env.EST]));
      for (let k = 0; process.env.FOTOS && k < 3; k++) {
        const hay = await p.evaluate(([k, est]) => {
          const s = [...__world.tiles.values()].flatMap((t) => t.stations || []).filter((q) => (est ? !q.taller && !q.costado : q.taller))[k];
          if (!s) return null;
          const [x, z] = s.point(-9, s.ad + 10.5);
          Object.assign(__car, { x, z, h: s.angle + 0.5, vx: 0, vz: 0, yaw: 0, lift: 0 });
          return s.nombre || s.brand;
        }, [k, !!process.env.EST]);
        if (!hay) break;
        await p.waitForTimeout(6000);
        await p.screenshot({ path: `${process.env.FOTOS}/${n}-${k}.jpg`, type: "jpeg", quality: 90 });
        console.log("foto", n, k, hay);
      }
    } catch (e) { console.log(n, "FALLÓ", e.message.split("\n")[0]); }
    await p.close();
  }
}));
await b.close();
