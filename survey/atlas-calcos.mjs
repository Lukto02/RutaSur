// El atlas de grafitis.js como imagen, para mirarlo sin abrir el juego: node survey/atlas-calcos.mjs salida.jpg [puerto]
import { chromium } from "playwright";
const [salida, puerto = 5197] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 2048, height: 2048 } });
p.on("pageerror", (e) => console.error(e.message));
await p.route("**/vacia-calcos", (r) => r.fulfill({ contentType: "text/html", body: "<body style='margin:0;background:#9a8f80'></body>" }));
await p.goto(`http://localhost:${puerto}/vacia-calcos`);
await p.evaluate(async () => {
  const m = await import("/src/barrios/grafitis.js");
  document.body.append(m.materialCalcos().map.image);
});
await p.screenshot({ path: salida, type: "jpeg", quality: 85 });
await b.close();
