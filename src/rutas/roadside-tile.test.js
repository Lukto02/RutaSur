// roadside.js entero sobre una tesela inventada: una ruta nacional derecha que entra a un pueblo,
// con un peaje, mojones mapeados, un camino de tierra que cruza y un silo. Se mira que lo que choca
// no caiga sobre la calzada y que aparezca lo que tiene que aparecer. (El canvas de los textos es de
// mentira: en node no hay document.)
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { closest } from "../fisica/physics.js";

const fakeCtx = new Proxy(
  {},
  {
    get: (target, key) => (key in target ? target[key] : key === "measureText" ? (t) => ({ width: String(t).length * 10 }) : () => {}),
    set: (target, key, v) => ((target[key] = v), true),
  },
);
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => fakeCtx }) };
const { roadside, roadsideSteps } = await import("./roadside.js");

const W = 14; // ancho de la calzada
function tile(height = () => 0, drawn, armar = roadside) {
  const roads = [];
  const add = (x, z, u, v, w, kind, props = {}) => {
    const r = Object.assign([x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)], { oneway: 0, ...props });
    roads.push(r);
  };
  // La ruta: de x = 0 a 2040 por z = 1000, en tramos de 60 m.
  for (let x = 0; x < 2040; x += 60) add(x, 1000, x + 60, 1000, W, "trunk");
  // Un camino de tierra que la cruza en x = 420 (de un lado y del otro).
  add(420, 1000, 420, 1300, 4, "track", { dirt: true });
  add(420, 700, 420, 1000, 4, "track", { dirt: true });
  const segments = new Map();
  for (const r of roads)
    for (let a = Math.floor((r[6] - 12) / 32); a <= Math.floor((r[7] + 12) / 32); a++)
      for (let b = Math.floor((r[8] - 12) / 32); b <= Math.floor((r[9] + 12) / 32); b++) {
        const k = a + "," + b;
        if (!segments.has(k)) segments.set(k, []);
        segments.get(k).push(r);
      }
  const overlaps = (x, z, pad) =>
    (segments.get(Math.floor(x / 32) + "," + Math.floor(z / 32)) || []).find((r) => closest(x, z, r).d < r[4] / 2 + pad);
  // El pueblo: casas de x = 1500 en adelante, a los dos lados.
  const houses = [];
  for (let x = 1500; x < 2040; x += 18)
    for (const z of [960, 940, 920, 1040, 1060, 1080, 900, 1100])
      houses.push({ x, z, vertices: [[x - 4, z - 4], [x + 4, z - 4], [x + 4, z + 4], [x - 4, z + 4]] });
  const layers = {
    transportation_name: [[{ ref: "RN8", name: "Ruta 8" }, [[[0, 1000], [2040, 1000]]], 2]],
    place: [[{ name: "Pueblo Prueba", class: "town" }, [[[1800, 1000]]], 1]],
  };
  const each = (name, fn) => {
    for (const [p, r, type] of layers[name] || []) fn(p, r, type);
  };
  const group = new T.Group();
  const out = armar({
    roads,
    segments,
    overlaps,
    height,
    drawn,
    group,
    inside: (x, z) => x >= 0 && x < 2048 && z >= 0 && z < 2048,
    each,
    median: () => 0,
    sites: [],
    roundabouts: [],
    houses,
    seed: 7,
    center: [1024, 1024],
    toWorld: () => [1e7, 1e7],
    data: {
      tolls: [{ x: 700, z: 1001, name: "Peaje Prueba" }],
      marks: [
        { x: 200, z: 1009, km: 110 },
        { x: 700, z: 991, km: 110.5 },
      ],
      far: [],
      speeds: [],
      silos: [{ x: 600, z: 1400, r: 5 }],
      cemeteries: [],
      shops: [],
      monuments: [],
      places: [],
    },
  });
  return { out, roads, group };
}

test("ruta con pueblo, peaje y camino de tierra: lo que tiene que estar está", () => {
  const { out, group } = tile();
  const s = out.stats;
  if (process.env.VER) console.log(JSON.stringify(s));
  assert.equal(s.peajes, 1);
  assert.equal(s.silos, 1);
  assert.ok(s.mojones >= 1, "mojones " + s.mojones);
  assert.ok(s.postes > 200, "postes " + s.postes);
  assert.ok(s.tranqueras >= 1, "tranqueras " + s.tranqueras);
  // Entrada al pueblo en un sentido y salida en el otro: carteles y columnas de luz.
  assert.ok(s.carteles >= 6, "carteles " + s.carteles);
  assert.ok(s.columnas >= 5, "columnas " + s.columnas);
  assert.ok(group.children.length > 0);
});

test("nada de lo que choca cae sobre la calzada (salvo las isletas del peaje)", () => {
  const { out, roads } = tile();
  const list = [];
  out.obstacles(1024, 1024, 1500, list);
  assert.ok(list.length > 100);
  for (const [ax, az, bx, bz, r] of list) {
    // Las isletas del peaje van entre carriles a propósito.
    if (Math.hypot((ax + bx) / 2 - 700, (az + bz) / 2 - 1000) < 20) continue;
    for (const [px, pz] of [
      [ax, az],
      [bx, bz],
      [(ax + bx) / 2, (az + bz) / 2],
    ])
      for (const road of roads) {
        const d = closest(px, pz, road).d;
        assert.ok(d >= road[4] / 2 + r - 1e-6, `obstáculo en (${px.toFixed(1)}, ${pz.toFixed(1)}) r ${r} a ${d.toFixed(2)} m del eje de ${road[5]}`);
      }
  }
});

test("el alambrado no pasa por el pueblo y los mojones quedan al costado", () => {
  const { group } = tile();
  // Postes del alambrado: la malla instanciada de color quebracho.
  const posts = group.children[0].children.filter((m) => m.isInstancedMesh && m.material.color?.getHex() === 0x4b3627);
  assert.ok(posts.length);
  const p = new T.Vector3();
  for (const mesh of posts)
    for (let k = 0; k < mesh.count; k++) {
      const m = new T.Matrix4();
      mesh.getMatrixAt(k, m);
      p.setFromMatrixPosition(m);
      assert.ok(p.x < 1500, "poste en el pueblo en x " + p.x);
      assert.ok(Math.abs(p.z - 1000) > W / 2 + 2, "poste sobre la ruta");
    }
});

// Banquinas, talud y cuneta: el material "verge" (el único con polygonOffsetUnits -2).
// Los vértices de la banquina; con `skirt`, los del faldón (uv.y = -1), que a propósito se mete bajo el suelo.
const vergeOf = (group, skirt = false) => {
  const out = [];
  group.traverse((m) => {
    if (!m.isMesh || m.material.polygonOffsetUnits !== -2) return;
    const { position: P, uv } = m.geometry.attributes,
      ids = [...Array(P.count).keys()].filter((k) => uv.getY(k) < 0 === skirt);
    out.push({ count: ids.length, getX: (k) => P.getX(ids[k]), getY: (k) => P.getY(ids[k]), getZ: (k) => P.getZ(ids[k]) });
  });
  return out;
};

test("la banquina sigue el relieve: en una loma no se despega ni se entierra", () => {
  // Lomas cortas a lo largo y un quiebre (el talud) a 9 m del eje, en el medio de la banquina.
  const hill = (x, z) => 2 * Math.sin(x / 10) + 0.25 * Math.max(0, Math.abs(z - 1000) - 9);
  let worst = 0,
    n = 0;
  for (const P of vergeOf(tile(hill).group))
    for (let k = 0; k < P.count; k += 3) {
      const c = [0, 0, 0];
      for (let j = 0; j < 3; j++) (c[0] += P.getX(k + j) / 3), (c[1] += P.getY(k + j) / 3), (c[2] += P.getZ(k + j) / 3);
      // Van de 2 cm por debajo (contra el asfalto) a 1,5 por encima de la altura de la tesela.
      const d = c[1] - hill(c[0], c[2]);
      worst = Math.max(worst, d - 0.015, -0.02 - d);
      n++;
    }
  assert.ok(n > 500, "triángulos " + n);
  assert.ok(worst < 0.05, `se despega ${(worst * 100).toFixed(1)} cm`);
});

test("en el llano la banquina no gasta triángulos de más", () => {
  // Dos por paño de 6 m y por franja (banquina, talud y cuneta), de los dos lados.
  const n = vergeOf(tile().group).reduce((a, P) => a + P.count / 3, 0);
  assert.ok(n > 500 && n <= (2040 / 6) * 2 * 3 * 2, "triángulos " + n);
});

test("la banquina queda sobre el suelo dibujado aunque la malla se aparte del terreno", () => {
  // La malla real va 16 cm abajo con hasta 10 cm (o más, lejos) de error: acá, ondas de 30 cm.
  const drawn = (x, z) => -0.16 + 0.3 * Math.sin(x / 9) * Math.min(1, Math.max(0, (Math.abs(z - 1000) - W / 2) / 2));
  let low = Infinity;
  for (const P of vergeOf(tile(() => 0, drawn).group))
    for (let k = 0; k < P.count; k++) low = Math.min(low, P.getY(k) - drawn(P.getX(k), P.getZ(k)));
  assert.ok(low > 0.02, "asoma el suelo: " + low.toFixed(3));
});

test("el borde de afuera de la banquina no queda en el aire: el faldón llega bajo el suelo dibujado", () => {
  const drawn = () => -0.16;
  let hondo = 0,
    alto = 0;
  for (const P of vergeOf(tile(() => 0, drawn).group, true))
    for (let k = 0; k < P.count; k++) P.getY(k) < -0.2 ? hondo++ : P.getY(k) > 0 ? alto++ : assert.fail("a medio camino: " + P.getY(k));
  assert.ok(hondo > 500 && hondo === alto, `${hondo} abajo y ${alto} arriba`);
});
test("se arma en pasos cortos y, hasta el último, en el grupo no hay nada a medio hacer", () => {
  // Trabajo de un paso: cuántas veces pregunta la altura del suelo. De un tirón, todas juntas; repartida, ninguno se lleva mucho.
  let pide = 0, peor = 0, total = 0;
  const alto = (x, z) => (pide++, Math.sin(x / 40) * 3 + Math.sin(z / 9));
  tile(alto, alto, (o) => {
    const pasos = roadsideSteps(o);
    for (;;) {
      pide = 0;
      const r = pasos.next();
      (total += pide), (peor = Math.max(peor, pide));
      if (r.done) return r.value;
      assert.equal(o.group.children.length, 0);
    }
  });
  assert.ok(total > 20000, "la prueba tiene que pesar: " + total);
  assert.ok(peor < total / 20, `un paso hace ${peor} de ${total}`);
});
test("la banquina sabe dónde se corta: se deshace en las puntas y no en el medio", () => {
  const { group } = tile();
  let punta = Infinity;
  const v = [];
  group.traverse((m) => {
    if (!m.isMesh || !m.geometry.attributes.uv || m.isInstancedMesh) return;
    const { position: P, uv } = m.geometry.attributes;
    for (let k = 0; k < P.count; k++) if (uv.getY(k) >= 1 && uv.getY(k) <= 2 && P.getZ(k) > 1007 && P.getZ(k) < 1011) v.push([P.getX(k), uv.getX(k) % 10]);
  });
  // Entre el peaje y el pueblo hay un tramo largo: en sus dos puntas falta cero, y a más de 6 m, el tope.
  const xs = [...new Set(v.map((q) => Math.round(q[0])))].sort((a, b) => a - b).filter((x) => x > 760 && x < 1500);
  assert.ok(xs.length > 20, "sin banquina");
  const falta = (x) => Math.min(...v.filter((q) => Math.abs(q[0] - x) < 1).map((q) => q[1]));
  punta = falta(xs.at(-1));
  assert.ok(punta < 0.01, "en la punta, " + punta);
  const medio = xs[xs.length >> 1];
  assert.ok(falta(medio) > 5.9, "en el medio, " + falta(medio));
});
