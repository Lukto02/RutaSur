// El viaje por satélite con la conexión frenada, cuadro por cuadro. Sólo el viaje (viaje-lento.html): sin el juego ni la placa.
//   node survey/viaje-lento.mjs carpeta [mbps=2] [carga=14]      (PUERTO, DE=lat,lon, A=lat,lon, ZOOM, IGN=cuelga, HEAD=1: con el viaje del último commit, CADA=ms, ANCHO, ALTO; GPU=1 TURNOS_GPU=5: con la placa, que es la velocidad de verdad)
// Lo bajado queda en survey/cache/interfaz/red: dos corridas reciben lo mismo, a la misma velocidad. Todas las fotos comparten el caño.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
const E = process.env,
  [dir, mbps = 2, carga = 14] = process.argv.slice(2),
  red = "survey/cache/interfaz/red",
  duerme = (ms) => new Promise((ok) => setTimeout(ok, ms));
fs.mkdirSync(dir, { recursive: true });
fs.mkdirSync(red, { recursive: true });
const b = await chromium.launch(process.env.GPU ? { channel: "chromium", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] } : { args: ["--enable-unsafe-swiftshader"] }),
  p = await b.newPage({ viewport: { width: +(E.ANCHO || 1280), height: +(E.ALTO || 720) } });
if (E.HEAD)
  await p.context().route(/src\/viajes\/swoop[^/]*\.js/, (r) =>
    r.fulfill({ contentType: "text/javascript", body: execFileSync("git", ["show", "HEAD:src/viajes/" + /(swoop[^/?]*\.js)/.exec(r.request().url())[1]], { encoding: "utf8" }).replace(/"three"/g, '"/node_modules/three/build/three.module.js"') }),
  );
let libre = 0,
  bytes = 0;
await p.context().route(/ign\.gob\.ar|maps\.eox/, async (r) => {
  const u = r.request().url(),
    f = `${red}/${createHash("sha1").update(u).digest("hex")}.jpg`;
  if (E.IGN === "cuelga" && /ign\.gob/.test(u)) return void (await duerme(60000));
  try {
    if (!fs.existsSync(f)) {
      const q = await fetch(u);
      if (!q.ok || !/image/.test(q.headers.get("content-type"))) throw 0;
      fs.writeFileSync(f, Buffer.from(await q.arrayBuffer()));
    }
    const body = fs.readFileSync(f),
      ahora = Date.now();
    libre = Math.max(libre, ahora) + (body.length * 8) / (mbps * 1000);
    bytes += body.length;
    await duerme(libre - ahora + 120);
    await r.fulfill({ status: 200, body, contentType: "image/jpeg", headers: { "access-control-allow-origin": "*" } });
  } catch {
    await r.abort().catch(() => {});
  }
});
p.on("pageerror", (e) => console.log("ERROR", e.message));
p.on("console", (m) => m.type() === "error" && !/net::/.test(m.text()) && console.log(m.text().slice(0, 200)));
await p.goto(`http://localhost:${E.PUERTO || 5197}/survey/viaje-lento.html?de=${E.DE || "-34.6048,-58.3813"}&a=${E.A || "-31.419,-64.187"}&carga=${carga}${E.ZOOM ? "&zoom=" + E.ZOOM : ""}`);
await p.waitForFunction(() => globalThis.__t0);
const serie = [];
for (let k = 0; k < 200; k++) {
  const t = await p.evaluate(() => (performance.now() - __t0) / 1000),
    n = String(Math.round(t * 10)).padStart(3, "0");
  await p.screenshot({ path: `${dir}/${n}.jpg`, type: "jpeg", quality: 80 });
  const w = p.workers().find((w) => /swoop/.test(w.url())),
    v = w && (await Promise.race([w.evaluate(() => self.__nitidez || null).catch(() => null), duerme(800)]));
  if (v) serie.push(`${t.toFixed(1)}s z${v.z.toFixed(1)} ${v.x.toFixed(1)}x`);
  const fin = await p.evaluate(() => globalThis.__llega && __llega.t0 + __llega.out + 0.3 < (performance.timeOrigin + performance.now()) / 1000);
  if (fin || t > +carga + 14) break;
  await duerme(+(E.CADA || 350));
}
console.log(serie.join(" · "));
console.log((bytes / 1e6).toFixed(1) + " MB");
await b.close();
