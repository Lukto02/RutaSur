// El reflejo del cielo en el agua no puede depender de hasta dónde ve la cámara: con 2,8 km el rayo chocaba con el fondo y copiaba las nubes, y
// con 10 km se quedaba sin pasos y el lago las perdía (RP 65). Se sigue el rayo del sombreador, en JS, sobre un lago con un cerro a 5 km.
import test from "node:test";
import assert from "node:assert/strict";
import { REFLEJO_AGUA_GLSL } from "./agua-reflejo.js";

const num = (re) => { const m = re.exec(REFLEJO_AGUA_GLSL); assert.ok(m, String(re)); return m.slice(1).map(Number); };
const [pasos] = num(/for\(int i=0;i<(\d+);i\+\+\)/), [t0, porZ] = num(/float t=([\d.]+)\+z\*([\d.]+)/), [crece] = num(/t\*=([\d.]+);/), [grueso, minimo] = num(/d<t\*([\d.]+)\+([\d.]+)\)/),
  infinito = /dio\.x<0\.&&!fuera\)\{ vec3 L=P\+R\*1e5;[^]*?AG_LEJOS\(q\)>-\(P\+R\*antes\)\.z\) dio=q;/.test(REFLEJO_AGUA_GLSL);
const OJO = 4, TAN = Math.tan((30 * Math.PI) / 180), ASPECTO = 16 / 9;
/** Qué refleja el agua a z metros, mirando `rumbo` (tangente) de costado: "cielo", "cerro" o "nada". */
function refleja(z, lado, far) {
  const lejos = (q) => (q[1] > 0 && q[1] < 0.06 ? Math.min(5000, far) : q[1] <= 0 ? OJO / Math.max(-q[1], 1e-6) : far), // cerro de 0 a 3,4 grados
    P = [z * lado, -OJO, -z], n = Math.hypot(...P), R = [P[0] / n, -P[1] / n, P[2] / n];
  const uv = (Q) => [Q[0] / -Q[2], Q[1] / -Q[2]], afuera = (q) => Math.abs(q[0]) > TAN * ASPECTO || Math.abs(q[1]) > TAN,
    en = (t) => P.map((v, i) => v + R[i] * t), que = (q) => (lejos(q) >= far * 0.999 && q[1] > 0 ? "cielo" : q[1] > 0 ? "cerro" : "nada");
  let t = t0 + z * porZ, antes = 0;
  for (let i = 0; i < pasos; i++) {
    const Q = en(t), q = uv(Q);
    if (Q[2] > -0.1 || afuera(q)) return "nada";
    const d = -Q[2] - lejos(q);
    if (d > 0 && d < t * grueso + minimo) return que(q);
    antes = t;
    t *= crece;
  }
  const q = uv(en(1e5));
  return infinito && !afuera(q) && lejos(q) > -en(antes)[2] ? que(q) : "nada";
}
test("el lago refleja el cielo cerca y lejos, con cualquier alcance de la cámara", () => {
  for (const far of [2800, 10200, 40000]) for (const z of [12, 20, 40, 60]) assert.equal(refleja(z, 0.2, far), "cielo", `agua a ${z} m con la cámara a ${far}`);
});
test("y el cerro del otro lado, sin un corte entre lo que alcanza el rayo y lo que no", () => {
  for (const z of [80, 150, 400, 1200]) assert.equal(refleja(z, 0.2, 10200), "cerro", `agua a ${z} m`);
});
