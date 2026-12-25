import test from "node:test";
import assert from "node:assert/strict";

// Un lienzo de mentira que sólo recuerda los rectángulos, para ver qué parte de cada atlas queda marcada como vidrio.
const marcas = [];
class Lapiz {
  constructor(canvas) {
    this.canvas = canvas;
    this.k = 1;
    this.ops = [];
  }
  scale(k) {
    this.k *= k;
  }
  fillRect(...r) {
    this.ops.push([1, ...r.map((v) => v * this.k)]);
  }
  clearRect(...r) {
    this.ops.push([0, ...r.map((v) => v * this.k)]);
  }
  drawImage(capa) {
    if (this.globalCompositeOperation !== "destination-out") return;
    const { width: w, height: h } = capa,
      m = new Uint8Array(w * h);
    for (const [v, x, y, a, b] of capa.getContext().ops)
      for (let j = Math.max(0, Math.round(y)); j < Math.min(h, Math.round(y + b)); j++) m.fill(v, j * w + Math.max(0, Math.round(x)), j * w + Math.max(0, Math.min(w, Math.round(x + a))));
    marcas.push({ w, h, m, alfa: this.globalAlpha });
  }
  getImageData() {
    return { data: [] };
  }
}
for (const n of ["save", "restore", "beginPath", "rect", "clip", "moveTo", "lineTo", "quadraticCurveTo", "closePath", "fill", "stroke", "ellipse", "arc", "fillText", "strokeText", "putImageData", "setTransform", "translate", "rotate", "strokeRect", "bezierCurveTo"]) Lapiz.prototype[n] = () => {};
for (const n of ["createLinearGradient", "createRadialGradient"]) Lapiz.prototype[n] = () => ({ addColorStop() {} });
Lapiz.prototype.measureText = () => ({ width: 10 });
globalThis.document = {
  createElement: () => {
    const c = { width: 300, height: 150, addEventListener() {}, removeEventListener() {} }, g = new Lapiz(c);
    c.getContext = () => g;
    return c;
  },
  createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }),
};
await import("./suburb.js");
const { weathered } = await import("./walls.js");
const { FRANJAS, CORRIDA, MODERNA, PERSIANAS, AULAS, ROTULOS } = await import("./fachadas.js");
const { CARTELES } = await import("./cuadra.js");
const T = await import("three");

// Parte con vidrio de un pedazo del atlas, en píxeles de 1024 de ancho.
const parte = ({ w, m }, x0, y0, x1, y1) => {
  let n = 0;
  for (let y = y0 / 2; y < y1 / 2; y++) for (let x = x0 / 2; x < x1 / 2; x++) n += m[y * w + x];
  return n / (((x1 - x0) * (y1 - y0)) / 4);
};
const casas = marcas.find((q) => q.h === 128 * FRANJAS),
  locales = marcas.find((q) => q.h === 1024),
  franja = (i, a = 0, b = 256, x0 = 0, x1 = 1024) => parte(casas, x0, i * 256 + a, x1, i * 256 + b);

test("ningún cartel cuenta como vidrio, sea del color que sea", () => {
  assert.equal(franja(CARTELES), 0, "FARMACIA, PELUQUERÍA, LIBRERÍA…");
  assert.equal(franja(ROTULOS), 0, "COMISARÍA, METALÚRGICA, MAYORISTA…");
  for (const i of [10, 11, 15]) assert.equal(franja(i, 8, 66), 0, "el cartel pintado de la franja " + i);
  for (let i = 0; i < 5; i++) assert.equal(parte(locales, 0, i * 256, 1024, i * 256 + 60), 0, "local grande " + i);
});

test("las persianas y los portones, tampoco", () => {
  assert.equal(franja(7), 0, "portones de galpón");
  assert.equal(franja(11, 72, 250, 24, 488), 0, "persiana del local cerrado");
  assert.equal(franja(CORRIDA, 180, 256), 0, "antepecho");
});

test("las ventanas siguen siendo vidrio: cortinas de día y luz de noche", () => {
  for (const [i, min] of [[6, 0.15], [12, 0.2], [13, 0.6], [CORRIDA, 0.2], [MODERNA, 0.25], [PERSIANAS, 0.1], [AULAS, 0.2], [10, 0.25], [15, 0.4]]) assert.ok(franja(i) > min, `franja ${i}: ${franja(i).toFixed(2)}`);
  for (let i = 0; i < 6; i++) assert.ok(franja(i) > 0.02, "frente de casa " + i);
});

test("el sombreador lee la marca y no el color cuando el atlas la trae", () => {
  const arma = (vidrio) => {
    const map = new T.Texture();
    if (vidrio) map.userData.vidrio = true;
    const m = weathered(new T.MeshLambertMaterial({ map, vertexColors: true }), { brick: true, strips: 30 }),
      s = { uniforms: {}, vertexShader: T.ShaderLib.lambert.vertexShader, fragmentShader: T.ShaderLib.lambert.fragmentShader };
    m.onBeforeCompile(s);
    return [s.fragmentShader, m.customProgramCacheKey()];
  };
  const [con, k1] = arma(true), [sin, k2] = arma(false);
  assert.ok(con.includes(`#define WALL_VIDRIO ${marcas[0].alfa.toFixed(2)}`) && !sin.includes("#define WALL_VIDRIO"));
  assert.notEqual(k1, k2);
  // El color crudo sólo decide en la rama sin marca.
  assert.equal(con.split("wallRaw.r * 1.12").length, 2);
  assert.ok(/#else\s*float wallGlass = step\(wallRaw\.r/.test(con));
  for (const v of ["float vid = wallGlass", "wallVert * wallGlass * step(diffuseColor", "max(glass, wallVert * wallGlass"]) assert.ok(con.includes(v), v);
});
