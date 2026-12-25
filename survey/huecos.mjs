// ¿Se ve cielo por debajo de algún cerro? Dibuja sólo el suelo (el de las teselas, la malla lejana o el relieve por niveles y el agua) sobre
// fondo fucsia, sin los cerros pintados, para doce rumbos, y cuenta por columna los puntos de fondo con suelo encima.
//   GPU=1 TURNOS_GPU=5 node survey/huecos.mjs carpeta "nombre,lat,lon" ...      CALIDAD=alta|ultra|baja; VERSION= copia de ab.mjs congelar;
//   ANDAR=3 además corre la cámara 3 veces, 400 m cada una, sobre lo ya cargado (el borde se mueve con el auto). Sale con 1 si hay huecos.
// Guarda los doce rumbos de cada parada en una hoja (nombre-version-calidad-metros.png), siempre en el mismo lugar: el antes y el ahora se
// comparan casillero a casillero. Y no da número si la medida no vale: el 24/12 la cámara corrida 800 m quedó bajo el agua del lago Traful,
// sin un solo punto de cielo, y salió "5 puntos". Hace falta ver cielo fucsia, que la cámara esté afuera del agua y que haya relieve.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const E = process.env,
  [dir, ...lugares] = process.argv.slice(2),
  COPIAS = path.join(path.dirname(fileURLToPath(import.meta.url)), "cache", "rendimiento", "copias"),
  copia = E.VERSION && readdirSync(COPIAS).filter((f) => f.startsWith(E.VERSION + "--")).sort().at(-1),
  base = copia ? `/survey/cache/rendimiento/copias/${encodeURIComponent(copia)}/index.html` : "/";
mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: E.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
let malos = 0;
for (const l of lugares) {
  const [nombre, lat, lon] = l.split(","),
    ctx = await b.newContext({ viewport: { width: 960, height: 540 } }),
    p = await ctx.newPage(),
    err = new Set();
  p.on("pageerror", (e) => err.add(String(e.stack).split("\n").slice(0, 2).join(" | ")));
  p.on("console", (m) => /Shader Error|ERROR:|CONTEXT_LOST/.test(m.text()) && err.add(m.text().slice(0, 800)));
  try {
    await p.goto(`http://localhost:${E.PUERTO || 5197}${base}?lat=${lat}&lon=${lon}&calidad=${E.CALIDAD || "alta"}&hora=14&mes=12&clima=despejado&policia=0`, { timeout: 90000, waitUntil: "commit" });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && document.querySelector("#coords").textContent, undefined, { timeout: 300000 });
    await p.waitForFunction(() => !__world.pending.size && !__world.gate.pending.size && !__horizon.busy, undefined, { timeout: 90000, polling: 300 }).catch(() => err.add("quedó cargando"));
    await p.waitForTimeout(3000);
    const r = await p.evaluate(async (pasos) => {
      const T = globalThis.__T, R = globalThis.__renderer, W = globalThis.__world, H = globalThis.__horizon, q = globalThis.__car, vieja = globalThis.__camera,
        S = 480, A = 300, rt = new T.WebGLRenderTarget(S, A), cam = new T.PerspectiveCamera(50, S / A, 0.5, vieja.far), px = new Uint8Array(S * A * 4), salida = [];
      const suelo = (o) => o === H.far || !!o.userData.suelo || !!o.parent?.userData.suelo || !!o.geometry?.attributes.orilla || !!o.userData.agua || o.material?.name === "relieve lejano";
      // En una copia vieja el suelo no está marcado: es la malla más grande de la tesela.
      for (const t of W.tiles.values()) {
        let m = null;
        for (const o of t.group.children) if (o.isMesh && !o.isInstancedMesh && !o.userData.agua && (o.geometry.boundingSphere?.radius || 0) > W.size * 0.6 && (!m || o.geometry.attributes.position.count > m.geometry.attributes.position.count)) m = o;
        if (m && !t.group.children.some((o) => o.userData.suelo)) m.userData.suelo = true;
      }
      let peor = null;
      for (let n = 0; n <= pasos; n++) {
        // Un cuadro del juego acomoda qué se ve; acá sólo se corre la cámara.
        const x = q.x + Math.sin(q.h) * 400 * n, z = q.z - Math.cos(q.h) * 400 * n, y = Math.max(W.height(x, z), W.aguaEn?.(x, z)?.nivel ?? -Infinity) + 2.2;
        let malos = 0, mayor = 0, arriba = 0;
        const hoja = document.createElement("canvas"), g = hoja.getContext("2d"), alturas = [], rumbos = [];
        hoja.width = 4 * S; hoja.height = 3 * A; g.font = "bold 16px Arial";
        for (let k = 0; k < 24; k++) alturas.push(W.height(x + Math.sin(k) * (150 + 30 * k), z + Math.cos(k) * (150 + 30 * k)));
        for (let k = 0; k < 12; k++) {
          const a = (k * Math.PI) / 6;
          cam.position.set(x, y, z);
          cam.lookAt(x + Math.sin(a), y + 0.12, z - Math.cos(a));
          cam.updateMatrixWorld();
          const antes = [], fondo = H.scene.background, niebla = H.scene.fog, tm = R.toneMapping, auto = R.shadowMap.autoUpdate, need = R.shadowMap.needsUpdate;
          H.scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && !suelo(o)) antes.push([o, o.layers.mask]), (o.layers.mask = 0); });
          H.scene.background = new T.Color(1, 0, 1);
          H.scene.fog = niebla && new T.FogExp2(niebla.color, 1e-7);
          R.toneMapping = T.NoToneMapping; R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = false;
          R.setRenderTarget(rt);
          R.clear();
          R.render(H.scene, cam);
          R.readRenderTargetPixels(rt, 0, 0, S, A, px);
          R.setRenderTarget(null);
          for (const [o, m] of antes) o.layers.mask = m;
          H.scene.background = fondo; H.scene.fog = niebla; R.toneMapping = tm; R.shadowMap.autoUpdate = auto; R.shadowMap.needsUpdate = need;
          let mal = 0;
          for (let c = 0; c < S; c++) {
            let cielo = 0, max = 0; // de abajo para arriba
            for (let f = 0; f < A; f++) {
              const i = 4 * (f * S + c), es = px[i] > 250 && px[i + 1] < 6 && px[i + 2] > 250;
              if (es) cielo++;
              else { if (cielo > 0) (mal += cielo), (max = Math.max(max, cielo)); cielo = 0; }
            }
            mayor = Math.max(mayor, max);
          }
          malos += mal;
          rumbos.push(mal);
          for (let c = 0; c < S; c++) { const i = 4 * ((A - 1) * S + c); arriba += px[i] > 250 && px[i + 1] < 6 && px[i + 2] > 250; }
          {
            const im = new ImageData(S, A);
            for (let f = 0; f < A; f++) im.data.set(px.subarray(4 * S * (A - 1 - f), 4 * S * (A - f)), 4 * S * f);
            for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
            const cx = (k % 4) * S, cy = Math.floor(k / 4) * A;
            g.putImageData(im, cx, cy);
            g.fillStyle = "#000"; g.fillRect(cx, cy, 190, 22); g.fillStyle = "#fff"; g.fillText(`${k * 30} grados: ${mal}`, cx + 6, cy + 16);
          }
          if (!peor || mal > peor.mal) peor = { mal, rumbo: k * 30, n };
        }
        const cielo = arriba / (12 * S), alto = Math.max(...alturas) - Math.min(...alturas), sin = [...W.tiles.values()].filter((t) => t.relief === false).length;
        const nulo = cielo < 0.15 ? `sólo ${Math.round(100 * cielo)} % de cielo fucsia arriba` : sin ? `${sin} teselas sin relieve` : !H.far ? "sin malla lejana" : alto < 1 ? "el suelo es un plano" : "";
        salida.push({ corrido: 400 * n, malos, mayor, nulo, cielo: Math.round(100 * cielo), alto: Math.round(alto), rumbos, foto: hoja.toDataURL("image/png") });
      }
      rt.dispose();
      return { salida, peor, auto: [Math.round(q.x), Math.round(q.z)], teselas: W.tiles.size, far: cam.far, lod: H.lod.lista, tri: H.far?.geometry.index?.count / 3 };
    }, +(E.ANDAR || 0));
    const { writeFileSync } = await import("node:fs");
    for (const q of r.salida) writeFileSync(`${dir}/${nombre}-${E.VERSION || "ahora"}-${E.CALIDAD || "alta"}-${q.corrido}.png`, Buffer.from(q.foto.split(",")[1], "base64"));
    const nulos = r.salida.filter((q) => q.nulo);
    const grave = r.salida.some((q) => q.mayor > 1); // un punto suelto es la junta entre dos triángulos
    if (grave || nulos.length) malos++;
    console.log(nombre, nulos.length ? "NO VALE" : grave ? "HUECOS" : "bien", r.salida.map((q) => (q.nulo ? `+${q.corrido} m: SIN MEDIDA, ${q.nulo}` : `+${q.corrido} m: ${q.malos} puntos (alto ${q.mayor}; por rumbo ${q.rumbos.join(" ")}; cielo ${q.cielo} %, desnivel ${q.alto} m)`)).join(", "), `peor rumbo ${r.peor.rumbo}`, `auto ${r.auto} teselas ${r.teselas} far ${r.far} lod ${r.lod} tri ${r.tri}`, [...err].join("\n"));
  } catch (e) {
    malos++;
    console.log(nombre, "FALLÓ", e.message.split("\n")[0], [...err].join("\n"));
  }
  await ctx.close();
}
await b.close();
process.exitCode = malos ? 1 : 0;
