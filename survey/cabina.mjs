// La cámara de adentro en el juego de verdad: una hoja con un cuadro por toma, un solo navegador.
//   GPU=1 TURNOS_GPU=4 [CALIDAD=alta] [LUGAR=lat,lon] [COL=3] node survey/cabina.mjs salida.jpg gol:15 p208:21.5 uno:15:lluvia:120 …
// Cada toma: auto:hora[:clima[:giro de la cabeza en grados[:segundos andando[:afuera]]]]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import sharp from "sharp";
const E = process.env, [salida, ...tomas] = process.argv.slice(2), W = +(E.W || 1280), H = +(E.H || 720), COL = +(E.COL || 2), ESC = +(E.ESC || 0.75),
  [lat, lon] = (E.LUGAR || "-34.603709,-58.381627").split(","), errores = new Set();
const b = await chromium.launch({ args: E.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : [] });
try {
  const p = await b.newPage({ viewport: { width: W, height: H } });
  p.on("pageerror", (e) => errores.add("ERR " + e.stack.slice(0, 500)));
  p.on("console", (m) => (m.type() === "error" || /Shader Error|INVALID/.test(m.text())) && errores.add(m.text().slice(0, 700)));
  const t0 = Date.now();
  await p.goto(`http://localhost:${E.PUERTO || 5197}/?lat=${lat}&lon=${lon}&hora=${tomas[0].split(":")[1] || 15}&calidad=${E.CALIDAD || "alta"}${E.MAS || ""}`);
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && !document.body.classList.contains("flying"), undefined, { timeout: 280000 });
  console.log("listo", Date.now() - t0);
  await p.waitForTimeout(5000);
  await p.evaluate(() => { for (const id of ["hud", "notice"]) { const e = document.getElementById(id); if (e) e.style.visibility = "hidden"; } });
  const cuadros = [];
  for (const t of tomas) {
    const [auto, hora = 15, clima = "", giro = 0, anda = 0, afuera = ""] = t.split(":");
    await p.evaluate(async ([a, h, c]) => {
      await __elegir(a, { gol: 0xffae06, p208: 0xb3272d, r12: 0x6f8fa8, uno: 0xe9ebec, corolla: 0x2b2f36, hilux: 0xd9dadb, p504: 0x1f3a63, furgon: 0xe9ebec }[a]);
      __setHour(+h);
      __lluvia(c === "lluvia");
    }, [auto, hora, clima]);
    await p.waitForTimeout(1500);
    if (!afuera) for (let k = 0; k < 5; k++) { if (await p.evaluate(() => !!__post.final.uniforms.cercaD.value)) break; await p.click("#camera"); await p.waitForTimeout(900); }
    if (+anda) { await p.keyboard.down("KeyW"); await p.waitForTimeout(1000 * anda); }
    if (+giro) await p.evaluate((g) => { const o = __coche.userData.ojos; __coche.userData.ojos0 ??= o; __coche.userData.ojos = (c, x, dt) => __coche.userData.ojos0(c, (g * Math.PI) / 180, 9); }, +giro);
    else await p.evaluate(() => { if (__coche.userData.ojos0) __coche.userData.ojos = __coche.userData.ojos0; });
    await p.waitForTimeout(clima ? 3500 : 1200);
    cuadros.push(await p.screenshot({ type: "jpeg", quality: 92 }));
    if (+anda) await p.keyboard.up("KeyW");
  }
  const w = Math.round(W * ESC), h = Math.round(H * ESC);
  await sharp({ create: { width: w * COL, height: h * Math.ceil(cuadros.length / COL), channels: 3, background: "#000" } })
    .composite(await Promise.all(cuadros.map(async (c, i) => ({ input: await sharp(c).resize(w, h).toBuffer(), left: (i % COL) * w, top: Math.floor(i / COL) * h }))))
    .jpeg({ quality: 90 }).toFile(salida);
} catch (e) { console.log("FALLA", e.message.slice(0, 500)); }
console.log([...errores].join("\n") || "sin errores");
await b.close();
process.exit();
