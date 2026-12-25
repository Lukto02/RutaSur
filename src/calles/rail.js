import * as T from "three";
import { closest } from "../fisica/physics.js";
import { zonedInstances } from "../graficos/instancing.js";

// Vías del ferrocarril (clase rail del mapa base) y pasos a nivel de OSM (railway=level_crossing):
// balasto, durmientes de quebracho y rieles de trocha ancha (1,676 m, la de la mayoría de las líneas
// del país), y en los cruces la Cruz de San Andrés y, si OSM lo dice, el gabinete de la barrera (el brazo, las luces y el tren: paso-nivel.js).

export const GAUGE = 1.676;

let shared;
function materials() {
  if (shared) return shared;
  // Cruz de San Andrés: dos chapas blancas con borde rojo en X.
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.translate(64, 64);
  for (const a of [Math.PI / 4, -Math.PI / 4]) {
    g.save();
    g.rotate(a);
    g.fillStyle = "#c8161d";
    g.fillRect(-62, -12, 124, 24);
    g.fillStyle = "#f4f4ef";
    g.fillRect(-58, -8, 116, 16);
    g.restore();
  }
  const cross = new T.CanvasTexture(c);
  cross.colorSpace = T.SRGBColorSpace;
  // Demarcación pintada antes del paso a nivel (Juan Manuel Estrada en Escobar, foto s1): una X
  // larga a lo ancho del carril con una F a la izquierda y una C a la derecha. Arriba de la textura
  // es hacia las vías.
  const d = document.createElement("canvas");
  d.width = 128;
  d.height = 256;
  const k = d.getContext("2d");
  k.strokeStyle = k.fillStyle = "#fff";
  k.lineWidth = 12;
  k.beginPath();
  k.moveTo(8, 8);
  k.lineTo(120, 248);
  k.moveTo(120, 8);
  k.lineTo(8, 248);
  k.stroke();
  k.font = "bold 46px sans-serif";
  k.textAlign = "center";
  k.textBaseline = "middle";
  for (const [ch, x] of [
    ["F", 24],
    ["C", 104],
  ]) {
    // Letras estiradas a lo largo, como se pintan para que se lean desde el auto.
    k.save();
    k.translate(x, 128);
    k.scale(0.9, 2.2);
    k.fillText(ch, 0, 0);
    k.restore();
  }
  const paint = new T.CanvasTexture(d);
  paint.colorSpace = T.SRGBColorSpace;
  shared = {
    paint: new T.MeshLambertMaterial({
      map: paint,
      color: 0xd9d6cc,
      alphaTest: 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    stop: new T.MeshLambertMaterial({ color: 0xd9d6cc, polygonOffset: true, polygonOffsetFactor: -2 }),
    ballast: 0x7d746a,
    slab: 0x8f8b83,
    sleeper: new T.MeshLambertMaterial({ color: 0x4e3d30 }),
    rail: new T.MeshLambertMaterial({ color: 0x8a8580 }),
    cross: new T.MeshLambertMaterial({ map: cross, alphaTest: 0.5, side: T.DoubleSide }),
    post: new T.MeshLambertMaterial({ color: 0xe8e8e2 }),
    box: new T.MeshLambertMaterial({ color: 0x40464a }),
  };
  return shared;
}

const at = (x, y, z, angle, sx = 1, sy = 1, sz = 1, tilt = 0) =>
  new T.Matrix4()
    .makeRotationY(angle)
    .multiply(new T.Matrix4().makeRotationX(tilt))
    .scale(new T.Vector3(sx, sy, sz))
    .setPosition(x, y, z);
// Repartidas por zonas de 512 m (instancing.js): las vías de una tesela del centro son decenas de
// miles de durmientes. `far`: los durmientes (24 cm) no se dibujan a más de 300 m (en zonas de
// 192 m, para que el corte quede cerca de esa distancia).
function instances(group, geometry, material, list, shadow = true, far) {
  zonedInstances(group, geometry, material, list, { shadow, receive: true, far, cell: far ? 192 : 512 });
}

// Metros desde el borde de la calzada en que la vía va embutida: cordón, vereda o banquina.
const ANDEN = 3.1;
const aLaVia = (x, z, [ax, az], [bx, bz]) => {
  const dx = bx - ax,
    dz = bz - az,
    t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(ax + dx * t - x, az + dz * t - z);
};
/** Si la calle más cercana al punto lleva cordón y vereda. */
function conVereda(roads, x, z, vereda) {
  let d = ANDEN + 1,
    r = null;
  for (const q of roads) {
    if (q.bridge || x < q[6] - 9 || x > q[7] + 9 || z < q[8] - 9 || z > q[9] + 9) continue;
    const c = closest(x, z, q).d - q[4] / 2;
    if (c < d) (d = c), (r = q);
  }
  return !!r && !!vereda(r);
}

/**
 * lines: vías [[[x, z], ...], ...] en metros del mundo. crossings / barriers: pasos a nivel.
 * vereda(calle): si lleva cordón y vereda (las vías se arman antes que las calles: `curb` todavía no está).
 * batch: el lote del suelo (la losa del paso). balasto: el de las piedras, con el material de los caminos de tierra; sin él van al del suelo. onRoad(x, z, pad): si el punto pisa una calle.
 */
export function railways(o) {
  const pasos = railwaySteps(o);
  for (;;) {
    const r = pasos.next();
    if (r.done) return r.value;
  }
}
/** Lo mismo en pasos (`stepped`, world.js): en el Obelisco, con las vías de Retiro, era una tarea de 339 ms al llegar una tesela. */
export function* railwaySteps({ lines, crossings, barriers, roads, height, group, batch, balasto = null, onRoad, inside, vereda = (r) => r.curb }) {
  const m = materials();
  const sleepers = [],
    rails = [];
  let length = 0;
  for (const path of lines)
    for (let k = 1; k < path.length; k++) {
      const [x0, z0] = path[k - 1],
        [x1, z1] = path[k];
      const L = Math.hypot(x1 - x0, z1 - z0);
      if (L < 0.2) continue;
      const dx = (x1 - x0) / L,
        dz = (z1 - z0) / L,
        angle = Math.atan2(dx, dz);
      // Tramos de hasta 6 m para seguir el terreno.
      const n = Math.ceil(L / 6),
        cortes = [0];
      // Cerca de una calle, de a 1,5 m: el tramo de 6 m que empezaba en el balasto cruzaba media calzada levantado.
      for (let s = 0; s < n; s++) {
        yield;
        const t = ((s + 0.5) * L) / n,
          k = onRoad(x0 + dx * t, z0 + dz * t, 4) ? 4 : 1;
        for (let q = 1; q <= k; q++) cortes.push(((s + q / k) * L) / n);
      }
      // 0: calzada; 1: vereda, cordón o banquina; 2: vía abierta. El corte cae justo donde cambia: con el tramo entero, los durmientes y
      // el riel levantado llegaban hasta el asfalto por encima de la vereda y del cordón (Don Bosco, Escobar).
      const zona = (t) => {
        const x = x0 + dx * t,
          z = z0 + dz * t;
        return onRoad(x, z, 0) ? 0 : onRoad(x, z, ANDEN) ? 1 : 2;
      };
      for (let s = cortes.length - 2; s >= 0; s--) {
        yield;
        const za = zona(cortes[s] + 1e-3);
        if (za === zona(cortes[s + 1] - 1e-3)) continue;
        let a = cortes[s],
          e = cortes[s + 1];
        for (let k = 0; k < 6; k++) {
          const c = (a + e) / 2;
          if (zona(c) === za) a = c;
          else e = c;
        }
        cortes.splice(s + 1, 0, e);
      }
      for (let s = 0; s + 1 < cortes.length; s++) {
        yield;
        const a = cortes[s],
          e = cortes[s + 1],
          mx = x0 + dx * (a + e) / 2,
          mz = z0 + dz * (a + e) / 2;
        if (!inside(mx, mz) || e - a < 0.01) continue;
        length += e - a;
        const lugar = zona((a + e) / 2),
          // Cuánto sube el piso de la vía: la losa del paso tapa la vereda (15 cm); en el campo, sin cordón, va casi al ras.
          alto = lugar === 1 ? (conVereda(roads, mx, mz, vereda) ? 0.17 : 0.06) : 0.1,
          p = (t, o) => {
            const x = x0 + dx * t - dz * o,
              z = z0 + dz * t + dx * o;
            return [x, height(x, z) + alto, z];
          };
        // La piedra se desparrama medio metro más allá de los durmientes y el pasto se mete entre ella: metros al eje en uv.y, como un cruce de ripio
        // (tierraMat: medio ancho 1,7 y tipo 2 en uv.x). La losa del paso sí es un borde de hormigón.
        if (lugar === 2 && balasto)
          for (const [o0, o1] of [[-2.2, 0], [0, 2.2]]) {
            const [A, B, C, D] = [p(a, o0), p(e, o0), p(e, o1), p(a, o1)],
              v0 = 400 + Math.abs(o0),
              v1 = 400 + Math.abs(o1);
            balasto.tri(A, B, C, m.ballast, [21.7, v0, 21.7, v0, 21.7, v1]);
            balasto.tri(A, C, D, m.ballast, [21.7, v0, 21.7, v1, 21.7, v1]);
          }
        else if (lugar) batch.quad(p(a, -1.7), p(e, -1.7), p(e, 1.7), p(a, 1.7), lugar === 1 ? m.slab : m.ballast);
        // Centro del riel (14 cm de alto) sobre el terreno: asoma 2 cm en la calzada y 1,5 en la losa. Sobresalían 18, como vigas atravesadas.
        const sube = lugar === 0 ? -0.05 : lugar === 1 ? alto - 0.055 : 0.19;
        for (const o of [-GAUGE / 2, GAUGE / 2]) {
          const ha = height(x0 + dx * a - dz * o, z0 + dz * a + dx * o),
            he = height(x0 + dx * e - dz * o, z0 + dz * e + dx * o);
          // Inclinado con el terreno: horizontales, los tramos de una bajada quedaban como escalones.
          rails.push(at(mx - dz * o, (ha + he) / 2 + sube, mz + dx * o, angle, 0.07, 0.14, Math.hypot(e - a, he - ha) + 0.02, -Math.atan2(he - ha, e - a)));
        }
        if (lugar === 2)
          for (let t = a + 0.3; t < e; t += 0.6) {
            const x = x0 + dx * t,
              z = z0 + dz * t;
            sleepers.push(at(x, height(x, z) + 0.12, z, angle, 2.6, 0.12, 0.24));
          }
      }
    }
  yield;
  instances(group, new T.BoxGeometry(1, 1, 1), m.sleeper, sleepers, false, 300);
  yield;
  instances(group, new T.BoxGeometry(1, 1, 1), m.rail, rails, false);

  // Pasos a nivel: en cada calle que cruza, la Cruz de San Andrés a la derecha de quien llega,
  // 4 m antes de las vías, y la barrera si OSM la tiene.
  const posts = [],
    crosses = [],
    boxes = [],
    pasos = [], // lo que se mueve: paso-nivel.js
    marks = [],
    stops = [];
  let count = 0;
  // Un paso con varias vías tiene un nodo por vía: se pone una sola señal por calle cada 25 m.
  const done = [];
  for (const [list, barrier] of [
    [crossings, false],
    [barriers, true],
  ])
    for (const [px, pz] of list || []) {
      yield;
      if (!inside(px, pz)) continue;
      // Casi la mitad de los cruces de OSM son de ramales en desuso o levantados, que el mapa base no trae: quedaban la cruz, la X y la
      // línea de detención en una calle sin vías.
      if (!lines.some((v) => v.some((b, k) => k && aLaVia(px, pz, v[k - 1], b) < 10))) continue;
      let best = null;
      for (const r of roads) {
        if (r.bridge || px < r[6] - 8 || px > r[7] + 8 || pz < r[8] - 8 || pz > r[9] + 8) continue;
        const q = closest(px, pz, r);
        if (q.d < 8 && (!best || q.d < best.q.d)) best = { r, q };
      }
      if (!best) continue;
      const { r, q } = best;
      const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
      if (done.some((d) => d.name === (r.name || r) && Math.hypot(d.x - q.x, d.z - q.z) < 25)) continue;
      done.push({ name: r.name || r, x: q.x, z: q.z });
      count++;
      const paso = { x: q.x, z: q.z, barrera: barrier, brazos: [] };
      pasos.push(paso);
      for (const dir of [1, -1]) {
        if ((dir === 1 && r.oneway === -1) || (dir === -1 && r.oneway === 1)) continue;
        const dx = ((r[2] - r[0]) / L) * dir,
          dz = ((r[3] - r[1]) / L) * dir,
          side = r[4] / 2 + 0.9;
        let x = q.x - dx * 4.5 - dz * side,
          z = q.z - dz * 4.5 + dx * side;
        // En avenidas de dos manos, a la derecha puede estar la colectora: se corre hacia afuera hasta salir del asfalto.
        for (let k = 0; k < 8 && onRoad(x, z, 0.3); k++) (x -= dz), (z += dx);
        const y = height(x, z),
          face = Math.atan2(-dx, -dz);
        // En el carril de quien llega: la X con F y C de 6 m que termina a 9 m de las vías y la línea
        // de detención a 5 m. No en caminos de tierra.
        if (r[5] !== "track" && !r.dirt && r[4] >= 4.5) {
          const c = r.oneway ? 0 : r[4] / 4,
            lane = (r.oneway ? r[4] : r[4] / 2) - 0.5;
          for (const [back, list, sy] of [
            [12, marks, 6],
            [5, stops, 0.4],
          ]) {
            const lx = q.x - dx * back - dz * c,
              lz = q.z - dz * back + dx * c;
            list.push(at(lx, height(lx, lz) + 0.045, lz, face, lane, sy, 1, -Math.PI / 2));
          }
        }
        posts.push(at(x, y + 1.5, z, 0, 0.055, 3, 0.055));
        crosses.push(at(x - dx * 0.06, y + 2.75, z - dz * 0.06, face, 1.2, 1.2, 1));
        // Gabinete al pie, del lado de la vereda. El brazo tapa la mano de quien llega; en una de mano única, la calle entera.
        if (barrier) boxes.push(at(x + dx * 0.6, y + 0.55, z + dz * 0.6, face, 0.5, 1.1, 0.4));
        const medio = (r.oneway ? 0 : r[4] / 4), mano = r.oneway ? r[4] / 2 : r[4] / 4;
        paso.brazos.push({
          x: x + dx * 0.6 + dz * 0.3, z: z + dz * 0.6 - dx * 0.3, y, cara: face, px: x, pz: z, lx: dz, lz: -dx, len: Math.min(11, Math.hypot(x - q.x + dx * 4.5, z - q.z + dz * 4.5) + (r.oneway ? r[4] / 2 : 0) - 0.5),
          // Lo que ve el tránsito: una traba atravesada en la línea (city.js, estorbos).
          estorbo: { x: q.x - dx * 4 - dz * medio, z: q.z - dz * 4 + dx * medio, h: face + Math.PI / 2, half: Math.max(0.6, mano - 0.35), wid: 0.2, vx: 0, vz: 0 },
        });
      }
    }
  instances(group, new T.CylinderGeometry(1, 1, 1, 6), m.post, posts);
  instances(group, new T.PlaneGeometry(1, 1), m.cross, crosses);
  instances(group, new T.BoxGeometry(1, 1, 1), m.box, boxes);
  instances(group, new T.PlaneGeometry(1, 1), m.paint, marks, false);
  instances(group, new T.PlaneGeometry(1, 1), m.stop, stops, false);
  return { railMeters: Math.round(length), crossings: count, pasos };
}
/** Si alguna vía [[x, z], ...] pasa a menos de `pad` m del segmento p-q (puntos [x, y, z], el fondo del frente de un lote). */
export function pasaTren(vias, p, q, pad) {
  const L = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1,
    ux = (q[0] - p[0]) / L,
    uz = (q[2] - p[2]) / L;
  for (const v of vias)
    for (let k = 1; k < v.length; k++) {
      // La vía en los ejes del lote: s a lo largo, o hacia el fondo. Se recorta a la banda |o| < pad.
      const c = [v[k - 1], v[k]].map(([x, z]) => [(x - p[0]) * ux + (z - p[2]) * uz, (z - p[2]) * ux - (x - p[0]) * uz]);
      let [[s0, o0], [s1, o1]] = c;
      if (Math.min(o0, o1) > pad || Math.max(o0, o1) < -pad || Math.min(s0, s1) > L + pad || Math.max(s0, s1) < -pad) continue;
      if (o0 !== o1) {
        const en = (o) => s0 + ((s1 - s0) * (o - o0)) / (o1 - o0),
          cl = (o) => (o > pad ? en(pad) : o < -pad ? en(-pad) : null);
        [s0, s1] = [cl(o0) ?? s0, cl(o1) ?? s1];
      }
      if (Math.min(s0, s1) < L + 1.6 && Math.max(s0, s1) > -1.6) return true;
    }
  return false;
}
