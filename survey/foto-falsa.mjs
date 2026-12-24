// ¿Una calle asfaltada pasa a tierra si en la foto aérea se ve marrón? Sin placa y sin el IGN: se arma una foto de la tesela con las
// calles grises, las de tierra confirmadas (OSM) marrones y la calle pedida también marrón, y se la da al juego como si fuera la del IGN.
//   PUERTO=5197 node survey/foto-falsa.mjs lat,lon "Nombre"
import { chromium } from "playwright";
const [pos, nombre] = process.argv.slice(2),
  [lat, lon] = pos.split(","),
  puerto = process.env.PUERTO || 5197;
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const abre = async (foto) => {
  const p = await b.newPage({ viewport: { width: 240, height: 140 } });
  let pedidos = 0;
  await p.context().unrouteAll();
  await p.context().route(/imagenes\.ign\.gob\.ar/, (r) => {
    pedidos++;
    return foto ? r.fulfill({ status: 200, contentType: "image/jpeg", headers: { "access-control-allow-origin": "*" }, body: foto }) : r.fulfill({ status: 503, body: "" });
  });
  await p.addInitScript(() => {
    let r;
    Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } });
  });
  await p.goto(`http://localhost:${puerto}/?lat=${lat}&lon=${lon}&calidad=alta&hora=14&policia=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__car && globalThis.__world?.tile(__car.x, __car.z)?.roads, undefined, { timeout: 60000 });
  return [p, () => pedidos];
};
const [p1] = await abre(null);
const b64 = await p1.evaluate((nombre) => {
  const t = __world.tile(__car.x, __car.z), S = __world.size, N = 2048, c = document.createElement("canvas"), g = c.getContext("2d"), re = new RegExp(nombre, "i");
  c.width = c.height = N;
  g.fillStyle = "rgb(88,104,70)";
  g.fillRect(0, 0, N, N);
  g.lineCap = "round";
  const pinta = (l, color) => { g.strokeStyle = color; for (const r of l) { g.lineWidth = ((r[4] + 2) / S) * N; g.beginPath(); g.moveTo(((r[0] - t.X) / S) * N, ((r[1] - t.Z) / S) * N); g.lineTo(((r[2] - t.X) / S) * N, ((r[3] - t.Z) / S) * N); g.stroke(); } };
  pinta(t.roads, "rgb(112,112,112)");
  pinta(t.roads.filter((r) => r.surface === "unpaved" || re.test(r.name || "")), "rgb(150,118,82)");
  return c.toDataURL("image/jpeg", 0.95).split(",")[1];
}, nombre);
await p1.close();
const [p2, pedidos] = await abre(Buffer.from(b64, "base64"));
const llego = await p2.waitForFunction((n) => { const re = new RegExp(n, "i"); return __world.tile(__car.x, __car.z).roads.some((r) => re.test(r.name || "") && r.color); }, nombre, { timeout: 45000 }).catch(() => 0);
await p2.waitForTimeout(1500);
console.log(puerto, llego ? "foto medida" : "la foto NO se midió (pedidos: " + pedidos() + ")", await p2.evaluate((n) => {
  const re = new RegExp(n, "i"), R = __world.tile(__car.x, __car.z).roads, l = R.filter((r) => re.test(r.name || "")), ex = (s) => R.filter((r) => r.surface === s && r.color).length;
  return `${n}: ${l.filter((r) => r.dirt).length} de ${l.length} tramos de TIERRA · color ${(l.find((r) => r.color)?.color || []).join("/")} · ejemplos en la tesela: ${ex("unpaved")} de tierra, ${ex("paved")} asfaltados`;
}, nombre));
await b.close();
