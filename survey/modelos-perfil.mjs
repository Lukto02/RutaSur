// Los livianos de costado y de atrás con el material del juego, para ver ruedas, piso y altura (sin mapa: 5 s).
//   PUERTO=5197 node survey/modelos-perfil.mjs salida.jpg [ka,furgon,uno,gol,...]
import { chromium } from "playwright";
const [out, names = "gol,p208,corolla,r12,hilux,uno,ka,furgon,p504"] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await b.newPage({ viewport: { width: 1500, height: 900 } });
  p.on("pageerror", (e) => console.error("ERR", e.message));
  await p.goto(`http://localhost:${process.env.PUERTO || 5194}/survey/vitrina/perfil.html?m=${names}`);
  await p.waitForFunction(() => document.title === "listo", undefined, { timeout: 60000 });
  console.log(await p.evaluate(() => globalThis.__medidas));
  await p.screenshot({ path: out, type: "jpeg", quality: 90 });
} finally { await b.close(); }
