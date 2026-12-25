// ¿Se llega a todo con las flechas? En cada pantalla del menú prueba las cuatro desde cada cosa enfocable y dice qué queda afuera.
// Sin placa: el juego no dibuja.   node survey/ui-cursor.mjs [lat,lon]      (PUERTO, ANCHO, ALTO; TALLER=1 hace de cuenta que se está en uno)
import { chromium } from "playwright";
const E = process.env,
  [q = "-34.3496,-58.7932"] = process.argv.slice(2),
  [lat, lon] = q.split(",");
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }),
  p = await b.newPage({ viewport: { width: +(E.ANCHO || 1280), height: +(E.ALTO || 720) } });
p.on("pageerror", (e) => console.log("ERROR", e.message));
await p.addInitScript(() => {
  let r;
  Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } });
});
await p.goto(`http://localhost:${E.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14&vuelo=0`, { waitUntil: "commit" });
await p.waitForFunction(() => globalThis.__world && !document.body.matches(".cargando,.flying") && document.querySelector("#coords")?.textContent, undefined, { timeout: 200000 });
let mal = 0;
for (const t of (E.PANTALLAS || "pausa,mapa,viajes,rally,picadas,garaje,taller,ajustes,controles,creditos").split(",")) {
  await p.evaluate((t) => __menu.open(t), t);
  await p.waitForTimeout(1500);
  if (t === "taller" && E.TALLER) await p.evaluate(() => ((document.querySelector("#shop").disabled = false), (document.querySelector("#shopFar").hidden = true)));
  const r = await p.evaluate(async () => {
    const s = document.querySelector("#menu > section:not([hidden])"),
      sel = 'button, a[href], input, select, summary, [tabindex="0"]',
      sirve = (n) => n.tabIndex >= 0 && !n.disabled && !n.closest("fieldset:disabled, .nativo, .leaflet-container") && n.getClientRects().length > 0,
      tecla = (code) => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent("keydown", { code, key: code, bubbles: true, cancelable: true })),
      nombre = (n) => (n.getAttribute("aria-label") || n.textContent || n.id).trim().slice(0, 30),
      out = [],
      todas = s.grupos ? [...s.querySelectorAll(".tira button")].map((b) => b.textContent) : [""];
    for (const g of todas) {
      if (g) s.grupos.ir(g);
      const l = [...s.querySelectorAll(sel)].filter(sirve);
      if (!l.length) {
        out.push([g, 0, []]);
        continue;
      }
      let ini = document.activeElement;
      if (!l.includes(ini) || g) ini = l.find((n) => n.closest(".cuerpo")) || l[0];
      const vistos = new Set([ini]),
        cola = [ini];
      while (cola.length) {
        const n = cola.pop();
        for (const c of ["ArrowUp", "ArrowDown", ...(n.paso ? [] : ["ArrowLeft", "ArrowRight"])]) {
          n.focus({ preventScroll: true });
          n.scrollIntoView({ block: "nearest" });
          tecla(c);
          const a = document.activeElement;
          if (l.includes(a) && !vistos.has(a)) vistos.add(a), cola.push(a);
        }
      }
      const falta = l.filter((n) => !vistos.has(n)).map(nombre);
      out.push([g, l.length, falta]);
    }
    return out;
  });
  for (const [g, n, falta] of r) {
    mal += falta.length;
    console.log(`${t}${g ? " · " + g : ""}: ${n}${falta.length ? " · NO SE LLEGA A " + falta.join(" | ") : ""}`);
  }
}
console.log(mal ? `faltan ${mal}` : "se llega a todo");
await b.close();
