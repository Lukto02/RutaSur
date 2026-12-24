// ¿Arranca el juego desde la dirección de la red (sin https)? Sin dibujar:  node survey/lan.mjs http://192.168.1.17:5200
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }),
  p = await b.newPage({ viewport: { width: 320, height: 200 } }),
  fallas = [];
p.on("pageerror", (e) => fallas.push("ERROR " + e.message.slice(0, 160)));
p.on("requestfailed", (r) => fallas.push("PEDIDO " + r.url().slice(0, 110) + " " + r.failure()?.errorText));
const t = Date.now();
await p.goto(process.argv[2] + "/?lat=-34.6037&lon=-58.3816&calidad=baja", { waitUntil: "commit" });
const ok = await p.waitForFunction(() => document.querySelector("#coords")?.textContent, undefined, { timeout: 60000 }).catch(() => 0);
console.log(ok ? "arranca" : "NO arranca", Math.round((Date.now() - t) / 1000) + " s ·", await p.evaluate(() => "https: " + isSecureContext + " · " + document.querySelector("#coords")?.textContent));
console.log([...new Set(fallas)].slice(0, 10).join("\n") || "sin errores");
await b.close();
