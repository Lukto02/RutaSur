import test from "node:test";
import assert from "node:assert/strict";
import * as cob from "./cobertura.js";
const { worldcoverItem, itemsFor, mergeClasses, sampleClass, histogram, coverUrl } = cob;

test("WorldCover: nombre de la tesela de 3° × 3°", () => {
  // Escobar: −34,35, −58,79 → S36W060 (de −36 a −33 y de −60 a −57).
  assert.equal(worldcoverItem(-34.35, -58.79), "ESA_WorldCover_10m_2021_v200_S36W060");
  assert.equal(worldcoverItem(-24.19, -65.3), "ESA_WorldCover_10m_2021_v200_S27W066");
  assert.equal(worldcoverItem(-33, -57), "ESA_WorldCover_10m_2021_v200_S33W057");
});

test("una tesela z14 lejos del borde pide un ítem; sobre el meridiano −57, dos", () => {
  const tile = (lat, lon) => {
    const n = 2 ** 14,
      x = Math.floor(((lon + 180) / 360) * n),
      r = (lat * Math.PI) / 180,
      y = Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n);
    return [x, y];
  };
  assert.equal(itemsFor(...tile(-34.35, -58.79)).length, 1);
  const [x, y] = tile(-34.35, -57.0001);
  // La tesela que contiene el meridiano −57 lo cruza: lado oeste en W060, lado este en W057.
  const items = itemsFor(x, y);
  assert.ok(items.includes("ESA_WorldCover_10m_2021_v200_S36W060") && items.includes("ESA_WorldCover_10m_2021_v200_S36W057"), items.join());
  assert.ok(coverUrl(14, x, y, items[0]).includes("collection=esa-worldcover"));
});

test("clases: gana el primer ítem con dato y se muestrea el píxel correcto", () => {
  const n = 4,
    a = new Uint8ClampedArray(n * n * 4),
    b = new Uint8ClampedArray(n * n * 4);
  // a: mitad oeste con pasto (30), mitad este sin dato; b: todo cultivo (40).
  for (let p = 0; p < n * n; p++) {
    if (p % n < 2) a.set([30, 30, 30, 255], 4 * p);
    b.set([40, 40, 40, 255], 4 * p);
  }
  const c = mergeClasses([a, b], n);
  assert.equal(sampleClass(c, n, 0, 0, 100, 10, 10), 30);
  assert.equal(sampleClass(c, n, 0, 0, 100, 90, 10), 40);
  assert.equal(sampleClass(c, n, 0, 0, 100, 500, 500), 40); // afuera: el borde
  assert.deepEqual(histogram(c), { pasto: 0.5, cultivo: 0.5 });
});

const dice = (status, cuerpo = "", cabezas = {}) => new Response(status === 204 ? null : cuerpo, { status, headers: cabezas }),
  monte = async () => new Uint8ClampedArray(512 * 512 * 4).fill(255).map((v, k) => (k % 4 ? v : 10));
test("una falla del servidor no es lo mismo que no tener dato", async () => {
  const con = (...r) => cob.loadCover(4940, 10299, { traer: async () => (r.length > 1 ? r.shift() : r[0]).clone(), lee: monte });
  assert.equal((await con(dice(200))).classes[0], 10);
  assert.equal(await con(dice(404)), null, "el mar no tiene recorte");
  assert.equal(await con(dice(424, '{"error":{"message":"Tile(x=1, y=2, z=14) is outside bounds"}}')), null);
  // Callada, la RP 65 quedaba sin bosque para siempre.
  for (const s of [429, 500, 503, 424]) await assert.rejects(con(dice(s, "no")), (e) => e.estado === s, String(s));
  await assert.rejects(con(dice(429, "", { "retry-after": "30" })), (e) => e.espera === 30000);
});
test("si falla la mitad de una tesela que cruza dos recortes, se pide de nuevo entera", async () => {
  const [i, j] = [5597, 10299], items = itemsFor(i, j).length;
  let k = 0;
  if (items < 2) assert.fail("la tesela elegida no cruza el borde: " + items);
  await assert.rejects(cob.loadCover(i, j, { traer: async () => dice(k++ ? 503 : 200), lee: monte }));
});
test("Retry-After, en segundos o como fecha", () => {
  assert.equal(cob.pideEsperar("7"), 7000);
  assert.equal(cob.pideEsperar(new Date(50000).toUTCString(), 20000), 30000);
  assert.equal(cob.pideEsperar(null) + cob.pideEsperar("mañana"), 0);
});
test("la cobertura insiste cada vez más espaciado, le hace caso al servidor y para si la tesela se suelta", async () => {
  let reloj = 1e12;
  const ahora = () => reloj, dormir = async (ms) => void (reloj += ms), falla = (estado, espera = 0) => Object.assign(Error(estado), { estado, espera });
  const con = async (fallas, vivo, i = 0) => {
    const t0 = reloj, a = [];
    const r = await cob.pideCover(i, 0, { ahora, dormir, vivo, baja: async () => { a.push(Math.round((reloj - t0) / 1000)); if (fallas.length) throw fallas.shift(); return "dato"; } });
    return [r, a];
  };
  assert.deepEqual(await con([falla(503), falla(500), falla(503)]), ["dato", [0, 4, 12, 28]]);
  assert.deepEqual(await con([falla(429, 45000)]), ["dato", [0, 45]], "espera lo que pide");
  // El freno es de todas: otra tesela no pide mientras dure.
  const t = reloj;
  let primera = true;
  await cob.pideCover(0, 0, { ahora, dormir: async (ms) => { if (primera) { primera = false; const [, a] = await con([]); assert.ok(a[0] >= 25, "pidió a los " + a[0]); } reloj += ms; }, baja: async () => { if (reloj === t) throw falla(429, 30000); return 1; } });
  let a0 = 0;
  const [r, a] = await con(Array.from({ length: 50 }, () => falla(503)), () => a0++ < 60, 1);
  assert.equal(r, null);
  assert.ok(a.length < 12, a.length + " pedidos");
});
