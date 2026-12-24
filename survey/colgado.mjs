// Dónde se queda un lugar que no carga: pausa el programa y muestra la pila. node survey/colgado.mjs lat,lon [segundos=30]
import { chromium } from "playwright";
const [lat, lon] = process.argv[2].split(","), b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 240, height: 140 } }), c = await p.context().newCDPSession(p);
const falta = new Set(); p.on("request", (r) => falta.add(r.url())); for (const e of ["requestfinished", "requestfailed"]) p.on(e, (r) => falta.delete(r.url()));
await c.send("Debugger.enable");
p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&policia=0&trafico=0`, { waitUntil: "commit" }).catch(() => {});
await new Promise((r) => setTimeout(r, 1000 * (process.argv[3] || 30)));
for (let i = 0; i < 4; i++) {
  const pila = await Promise.race([new Promise((r) => { c.once("Debugger.paused", r); c.send("Debugger.pause").catch(() => {}); }), new Promise((r) => setTimeout(() => r(null), 3000))]);
  console.log(pila ? pila.callFrames.slice(0, 9).map((f) => `${f.functionName || "?"} ${f.url.split("/").pop().split("?")[0]}:${f.location.lineNumber + 1}`).join(" < ") : "sin nada corriendo (espera algo)");
  await c.send("Debugger.resume").catch(() => {});
  await new Promise((r) => setTimeout(r, 900));
}
console.log("pedidos sin terminar:", [...falta].slice(0, 8).map((u) => u.slice(0, 130)).join("\n   "));
await b.close(); process.exit();
