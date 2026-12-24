import test from "node:test";
import assert from "node:assert/strict";
import { ALTO, LADO, PLANO, glifo, Calcos } from "./grafitis.js";
import { Geo } from "./villa.js";
import { vanosDeBalcon } from "./cuadra.js";
import * as Z from "./calle-piezas.js";
import { azar } from "./conurbano.js";

const M = Z.marco(10, 5, 20, [1, 0], [0, 1]);
const cajaDe = (p) => {
  const b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9];
  for (let k = 0; k < p.length; k += 3) for (let q = 0; q < 3; q++) (b[q * 2] = Math.min(b[q * 2], p[k + q])), (b[q * 2 + 1] = Math.max(b[q * 2 + 1], p[k + q]));
  return b;
};

test("todo entra en el atlas y las letras de los carteles tienen lugar", () => {
  assert.ok(PLANO.alto <= ALTO);
  for (const g of Object.values(PLANO)) if (Array.isArray(g)) for (const r of g) assert.ok(r.x + r.w <= LADO && r.y + r.h <= ALTO);
  for (const c of "GOMERIAÑ24%") assert.ok(glifo(c), c);
});
test("los vanos de balcón quedan adentro del frente", () => {
  for (let s = 1; s < 400; s += 7) for (const len of [4, 9, 23]) for (const [a, b] of vanosDeBalcon(len, s * 7919).spans) assert.ok(a >= 0 && b <= len && b > a);
});
test("cada pieza apoya en su piso, no se va de su lugar y es determinista", () => {
  const piezas = {
    verduleria: [(g, k, r) => Z.verduleria(g, k, M, 0, 0.05, r), 1.3, 1.3, 1.4],
    puesto: [(g, k, r) => Z.puesto(g, k, M, r), 1.5, 1.3, 2.7],
    subte: [(g, k) => Z.bocaDeSubte(g, k, M, "D", "Plaza Italia"), 3.5, 1.6, 3.1],
    corralon: [(g, k, r) => Z.corralon(g, M, 0, 0.55, r), 2.4, 1.4, 2.6],
    andamio: [(g, k, r) => Z.andamio(g, k, M, 8, 12, r), 8.1, 1.1, 13.1],
    valla: [(g, k) => Z.valla(g, k, M, 0, 0), 0.9, 0.4, 1.1],
  };
  for (const [n, [f, ancho, fondo, alto]] of Object.entries(piezas)) {
    const arma = () => { const g = new Geo(), k = new Calcos(); f(g, k, azar(3, 4, 5)); return g.xyz; };
    const a = arma(), [x0, x1, y0, y1, z0, z1] = cajaDe(a);
    assert.deepEqual(a, arma(), n);
    assert.ok(a.every(Number.isFinite), n);
    assert.ok(y0 > 4.9 && y0 < 5.35 && y1 < 5 + alto, `${n} alto ${y0} ${y1}`);
    assert.ok(x0 > 10 - ancho && x1 < 10 + ancho && z0 > 20 - fondo && z1 < 20 + fondo, `${n} ${[x0, x1, z0, z1]}`);
  }
});
test("el sombreador de la calle conserva las anclas que usa materialPisos (veredas.js)", async () => {
  const { readFileSync } = await import("node:fs"),
    s = readFileSync(new URL("../mapa/world.js", import.meta.url), "utf8");
  assert.ok(/^ if\(roadUV\.y>150\.\)\{/m.test(s) && s.includes("worldXZ=position.xz;"));
});
test("en Muy baja no hay nada, en Baja menos y de Media para arriba todo", async () => {
  const { PERFILES, ajustes, dibujo } = await import("../graficos/graficos.js"),
    { nivelDibujo } = await import("./calle-viva.js"),
    antes = { ...dibujo };
  const nivel = Object.fromEntries(Object.entries(PERFILES).map(([k, v]) => (Object.assign(dibujo, ajustes(v).detalle, { limite: ajustes(v).limite }), [k, nivelDibujo()])));
  Object.assign(dibujo, antes);
  assert.deepEqual(nivel, { muybaja: 0, baja: 1, media: 2, alta: 2, ultra: 2 });
});
test("encuentra la vereda aunque la cuadra esté rellenada medio metro (Quilmes)", async () => {
  const { mesa } = await import("./calle-viva.js"),
    { Ground } = await import("../fisica/ground.js");
  for (const sube of [0.12, 0.47, 0.9]) {
    const ground = new Ground();
    ground.add([0, sube, 0], [0, sube, 10], [10, sube, 0]);
    const m = mesa({ tile: { ground }, height: () => 0, casas: null }, { k: "0,0", x: 64, z: 64 });
    assert.ok(Math.abs(m.acera(2, 2) - sube) < 1e-5, `a ${sube} m`);
    assert.equal(m.acera(40, 40), null);
  }
});
