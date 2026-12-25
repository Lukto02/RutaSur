import * as T from "three";
import { chapaVieja } from "../barrios/oxido.js";
import { closest } from "../fisica/physics.js";
import { zonedInstances } from "../graficos/instancing.js";
import { cabezalLejos, posteLejos } from "./lejos.js";
import { figura } from "./pintura-calle.js";
import { cabezal, CAJA, PASO, pescante, poste } from "./semaforo.js";

// Semáforos, PARE, CEDA EL PASO y sendas peatonales donde OpenStreetMap los tiene marcados
// (osm-details.js). Se maneja por la derecha: cada cartel o semáforo va en la vereda derecha de
// quien llega y mira hacia él. En las calles de mano única, sólo del lado por donde llegan autos.

/**
 * Ciclo de los semáforos: 36 s, cada eje (grupo 0 y 1) con 15 s de verde, 3 de amarillo y 18 de
 * rojo, desfasados la mitad. offset corre el ciclo de cada esquina. 0 verde, 1 amarillo, 2 rojo.
 */
export const CYCLE = 36;
export function signalState(t, offset, group) {
  const p = (((t + offset + group * (CYCLE / 2)) % CYCLE) + CYCLE) % CYCLE;
  return p < 15 ? 0 : p < 18 ? 1 : 2;
}
// Se puede llegar a (ex, ez) andando el tramo s hacia ese extremo.
export function allowed(s, toEnd) {
  return toEnd ? s.oneway !== -1 : s.oneway !== 1;
}

let shared;
function materials() {
  if (shared) return shared;
  const canvas = (w, h, draw) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"));
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  // Frente del semáforo: tres luces apagadas; la prendida va encima (lit).
  const lights = canvas(64, 192, (g) => {
    [
      ["#3a1310", 32],
      ["#3a3010", 96],
      ["#10331f", 160],
    ].forEach(([c, y]) => {
      g.fillStyle = "#050505";
      g.beginPath();
      g.arc(32, y, 25, 0, 2 * Math.PI);
      g.fill();
      g.fillStyle = c;
      g.beginPath();
      g.arc(32, y, 21, 0, 2 * Math.PI);
      g.fill();
    });
  });
  const octagon = (g, r, cx, cy) => {
    g.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = Math.PI / 8 + (k * Math.PI) / 4;
      g.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
    }
    g.closePath();
  };
  const stop = canvas(128, 128, (g) => {
    g.fillStyle = "#fff";
    octagon(g, 63, 64, 64);
    g.fill();
    g.fillStyle = "#c8161d";
    octagon(g, 57, 64, 64);
    g.fill();
    g.fillStyle = "#fff";
    g.font = "bold 40px Arial";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("PARE", 64, 66);
  });
  const tri = (g, m) => {
    g.beginPath();
    g.moveTo(2 + m * 1.7, 8 + m);
    g.lineTo(126 - m * 1.7, 8 + m);
    g.lineTo(64, 120 - m * 2);
    g.closePath();
  };
  const yieldSign = canvas(128, 128, (g) => {
    g.fillStyle = "#c8161d";
    tri(g, 0);
    g.fill();
    g.fillStyle = "#fff";
    tri(g, 13);
    g.fill();
  });
  // Siluetas para el dorso: blanco sobre negro (alphaMap lee el canal verde).
  const silhouette = (shape) =>
    canvas(128, 128, (g) => {
      g.fillStyle = "#000";
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = "#fff";
      shape(g);
      g.fill();
    });
  const sign = (map) => new T.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.5 });
  const disc = canvas(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 4, 32, 32, 22);
    r.addColorStop(0, "#fff");
    r.addColorStop(0.55, "#eee");
    r.addColorStop(1, "#999");
    g.fillStyle = r;
    g.beginPath();
    g.arc(32, 32, 21, 0, 2 * Math.PI);
    g.fill();
  });
  const lamp = (color) =>
    new T.MeshBasicMaterial({ color, map: disc, alphaTest: 0.5, toneMapped: false });
  shared = {
    lit: [lamp(0x5dffa0), lamp(0xffc23a), lamp(0xff3b2b)],
    metal: new T.MeshLambertMaterial({ color: 0x676c70, map: chapaVieja() }),
    caja: new T.MeshLambertMaterial({ vertexColors: true }),
    lights: new T.MeshLambertMaterial({ map: lights, alphaTest: 0.5 }), // sólo las lentes: la caja es amarilla (semaforo.js)
    stop: sign(stop),
    yield: sign(yieldSign),
    // Dorso gris de chapa con la misma silueta.
    backStop: new T.MeshLambertMaterial({
      color: 0x9a9da0,
      alphaMap: silhouette((g) => octagon(g, 63, 64, 64)),
      alphaTest: 0.5,
    }),
    backYield: new T.MeshLambertMaterial({
      color: 0x9a9da0,
      alphaMap: silhouette((g) => tri(g, 0)),
      alphaTest: 0.5,
    }),
  };
  return shared;
}

// Instancias de una geometría en las matrices dadas, repartidas por zonas si son muchas
// (instancing.js: así se recortan por cámara, sombra y distancia).
function instances(group, geometry, material, list, shadow = true) {
  zonedInstances(group, geometry, material, list, { shadow });
}

const STREETS = new Set([
  "trunk",
  "primary",
  "secondary",
  "tertiary",
  "minor",
  "service",
]);

// Dónde va un poste que toca en (x, z), con (nx, nz) hacia afuera de su calle. A la derecha de una calzada puede haber
// otra (la 9 de Julio al lado de Cerrito): el poste quedaba en el medio de esa mano, a 3 m del cordón. Se corre hacia
// afuera hasta salir, 6 m como mucho; si no, null: sin poste (el semáforo sigue para el tránsito).
// owns(x, z): si cae en esta tesela. Los detalles de OSM llegan a dos teselas (100 m de margen) y las calles de la
// vecina sólo hasta 31 m: la otra lo ponía por su cuenta sin conocer la calzada de al lado (Carlos Pellegrini) y los
// demás salían dos veces.
export function poleSpot(x, z, nx, nz, blocked, owns = () => true) {
  for (let k = 0; k <= 6; k++) {
    const q = [x + nx * k, z + nz * k];
    if (!blocked(...q)) return owns(...q) ? q : null;
  }
  return null;
}

/**
 * details: { signals, stops, yields, crossings, detenciones?, flechas? } en metros del mundo. roads: tramos del juego.
 * lines: el lote de pintura de la tesela (las sendas van ahí). Devuelve cuántos puso de cada uno.
 */
export function streetFurniture(...o) {
  const pasos = furnitureSteps(...o);
  for (;;) {
    const r = pasos.next();
    if (r.done) return r.value;
  }
}
/** Lo mismo en pasos (`stepped`, world.js): en el Obelisco era una tarea de 227 ms al llegar una tesela. */
export function* furnitureSteps(details, roads, height, group, lines, surface, blocked = () => false, owns = () => true) {
  const usable = roads.filter((r) => STREETS.has(r[5]) && !r.bridge && !r.dirt);
  const near = (x, z, r) =>
    usable.filter(
      (s) => x > s[6] - r && x < s[7] + r && z > s[8] - r && z < s[9] + r,
    );
  // Cuántos tramos llegan a cada punto (para saber dónde hay una esquina).
  const ends = new Map();
  const key = (x, z) => Math.round(x / 1.5) + "," + Math.round(z / 1.5);
  for (const s of usable)
    for (const k of [key(s[0], s[1]), key(s[2], s[3])])
      ends.set(k, (ends.get(k) || 0) + 1);
  const degree = (x, z) => ends.get(key(x, z)) || 0;

  const poles = [],
    columnas = [],
    brazos = [],
    heads = [],
    fronts = [],
    signs = { stop: [], yield: [] },
    backs = { stop: [], yield: [] },
    placed = [];
  const aside = (x, z, nx, nz) => poleSpot(x, z, nx, nz, blocked, owns);
  const free = (x, z, r) => !placed.some(([a, b]) => Math.hypot(a - x, b - z) < r);
  const at = (x, y, z, angle, sx = 1, sy = 1, sz = 1) =>
    new T.Matrix4()
      .makeRotationY(angle)
      .scale(new T.Vector3(sx, sy, sz))
      .setPosition(x, y, z);
  // Poste en (x, z) que mira hacia (fx, fz).
  function pole(x, z, h) {
    poles.push(at(x, height(x, z) + h / 2 - 0.2, z, 0, 1, h + 0.4, 1));
  }

  // Semáforos: uno por cada calle que llega a la esquina, a la derecha y antes del cruce. Cada
  // esquina tiene dos ejes (grupo 0 y 1) que se turnan; signals queda para el tráfico.
  let lights = 0;
  const signals = [],
    lamps = [];
  for (const [px, pz] of details.signals) {
    yield;
    const approaches = [];
    for (const s of near(px, pz, 16)) {
      const L = Math.hypot(s[2] - s[0], s[3] - s[1]);
      if (L < 4) continue;
      for (const [ex, ez, ox, oz, toEnd] of [
        [s[2], s[3], s[0], s[1], true],
        [s[0], s[1], s[2], s[3], false],
      ])
        if (Math.hypot(ex - px, ez - pz) < 14 && allowed(s, toEnd))
          approaches.push({ ex, ez, dx: (ex - ox) / L, dz: (ez - oz) / L, w: s[4], road: s });
    }
    if (!approaches.length) continue;
    const [first] = approaches;
    const node = {
      x: px,
      z: pz,
      offset: (Math.abs(Math.round(px * 7.31 + pz * 3.17)) % 360) / 10,
      approaches,
    };
    signals.push(node);
    for (const a of approaches) {
      a.group = Math.abs(a.dx * first.dx + a.dz * first.dz) > 0.7 ? 0 : 1;
      const crossing = approaches.filter(
        (b) => Math.abs(a.dx * b.dx + a.dz * b.dz) < 0.7,
      );
      a.back = Math.max(3, ...crossing.map((b) => b.w / 2 + 2));
    }
    for (const a of approaches.slice(0, 6)) {
      const side = a.w / 2 + 0.8;
      const spot = aside(a.ex - a.dx * a.back - a.dz * side, a.ez - a.dz * a.back + a.dx * side, -a.dz, a.dx);
      if (!spot) continue;
      const [x, z] = spot;
      if (!free(x, z, 3.5)) continue;
      placed.push([x, z]);
      const piso = height(x, z),
        face = Math.atan2(-a.dx, -a.dz),
        cabeza = (hx, y, hz) => {
          heads.push(at(hx, y, hz, face, ...CAJA));
          // Las luces, apenas por delante de la caja; las prendidas, un poco más adelante.
          fronts.push(at(hx - a.dx * 0.135, y, hz - a.dz * 0.135, face, 0.26, 0.82, 1));
          const lit = [0, 1, 2].map((k) => at(hx - a.dx * 0.142, y + (1 - k) * PASO, hz - a.dz * 0.142, face, 0.23, 0.23, 1));
          // Orden de lit: verde abajo, amarillo, rojo arriba.
          lamps.push({ node, group: a.group, lit: [lit[2], lit[1], lit[0]], state: -1 });
        };
      cabeza(x, piso + 2.55, z);
      // En la avenida, además, otro colgado del pescante sobre la calzada (semaforo.js).
      const brazo = pescante(a.w, !!a.road.oneway),
        alto = brazo ? 5.75 : 2.3;
      columnas.push(at(x, piso + alto / 2 - 0.1, z, 0, 1, alto + 0.2, 1));
      if (brazo) {
        brazos.push(at(x + (a.dz * brazo) / 2, piso + 5.68, z - (a.dx * brazo) / 2, face, brazo, 0.08, 0.08));
        cabeza(x + a.dz * (brazo - 0.2), piso + 5.15, z - a.dx * (brazo - 0.2));
      }
      lights++;
    }
  }

  // PARE y CEDA EL PASO: el nodo suele estar unos metros antes de la esquina, sobre la calle
  // que tiene que frenar. Se mira hacia la esquina más cercana del tramo.
  const counts = { stop: 0, yield: 0 };
  for (const [kind, list] of [
    ["stop", details.stops],
    ["yield", details.yields],
  ])
    for (const [px, pz] of list) {
      yield;
      let best;
      for (const s of near(px, pz, 12)) {
        const q = closest(px, pz, s);
        if (q.d < 12 && (!best || q.d < best.q.d)) best = { s, q };
      }
      if (!best) continue;
      const { s, q } = best;
      const L = Math.hypot(s[2] - s[0], s[3] - s[1]);
      // Extremo hacia el que se va: la esquina (más de dos tramos) más cercana.
      const toB = Math.hypot(s[2] - q.x, s[3] - q.z),
        toA = Math.hypot(s[0] - q.x, s[1] - q.z);
      const cornerA = degree(s[0], s[1]) > 2,
        cornerB = degree(s[2], s[3]) > 2;
      // Mano única: el cartel mira a los que vienen por la mano.
      const forward =
        s.oneway === 1
          ? true
          : s.oneway === -1
            ? false
            : cornerB && (!cornerA || toB <= toA)
              ? true
              : cornerA
                ? false
                : toB <= toA;
      const dx = ((s[2] - s[0]) / L) * (forward ? 1 : -1),
        dz = ((s[3] - s[1]) / L) * (forward ? 1 : -1);
      const [ex, ez] = forward ? [s[2], s[3]] : [s[0], s[1]];
      const left = Math.hypot(ex - q.x, ez - q.z);
      const back = Math.max(0, 5 - left),
        side = s[4] / 2 + 0.7;
      const spot = aside(q.x - dx * back - dz * side, q.z - dz * back + dx * side, -dz, dx);
      if (!spot) continue;
      const [x, z] = spot;
      if (!free(x, z, 2)) continue;
      placed.push([x, z]);
      pole(x, z, 2.5);
      const y = height(x, z) + 2.2,
        face = Math.atan2(-dx, -dz);
      signs[kind].push(at(x - dx * 0.05, y, z - dz * 0.05, face, 0.75, 0.75, 1));
      backs[kind].push(at(x - dx * 0.04, y, z - dz * 0.04, face + Math.PI, 0.75, 0.75, 1));
      counts[kind]++;
    }

  // Sendas peatonales: franjas de 50 cm paralelas a la calle, de 3 m de largo, apoyadas en la
  // calzada tal como se dibuja (surface: la altura del asfalto en ese punto). Antes cada franja
  // tomaba la altura del terreno y, donde la calle sube (accesos a puentes) o el terreno tiene
  // pendiente de costado, quedaban flotando o enterradas. Dos cruces de OSM muy cerca (uno en la
  // calle y otro en la rama que sale) dibujaban dos sendas superpuestas y torcidas: si una pisa
  // otra ya puesta, no va.
  let zebras = 0;
  const done = [],
    zones = [];
  const inside = (z, x, y, pad) => {
    const ax = x - z.x,
      ay = y - z.z,
      t = ax * z.dx + ay * z.dz,
      o = -ax * z.dz + ay * z.dx;
    return Math.abs(t) < 1.5 + pad && Math.abs(o) < z.half + pad;
  };
  for (const [px, pz] of details.crossings) {
    yield;
    let best;
    for (const s of near(px, pz, 5)) {
      if (s[5] === "service") continue;
      const q = closest(px, pz, s);
      if (q.d < 3 && (!best || q.d < best.q.d)) best = { s, q };
    }
    if (!best) continue;
    const { s, q } = best;
    if (done.some(([a, b]) => Math.hypot(a - q.x, b - q.z) < 4)) continue;
    done.push([q.x, q.z]);
    const L = Math.hypot(s[2] - s[0], s[3] - s[1]),
      dx = (s[2] - s[0]) / L,
      dz = (s[3] - s[1]) / L,
      half = s[4] / 2 - 0.35;
    const p = (t, o) => {
      const x = q.x + dx * t - dz * o,
        z = q.z + dz * t + dx * o;
      return [x, (surface ? surface(s, x, z) : height(x, z)) + 0.045, z];
    };
    const zone = { x: q.x, z: q.z, dx, dz, half };
    const corners = [[-1.5, -half], [1.5, -half], [1.5, half], [-1.5, half], [0, 0]].map(([t, o]) => [
      q.x + dx * t - dz * o,
      q.z + dz * t + dx * o,
    ]);
    if (zones.some((old) => corners.some(([x, z]) => inside(old, x, z, 0.8)))) {
      done.pop();
      continue;
    }
    zones.push(zone);
    for (let o = -half; o + 0.5 <= half + 0.01; o += 1.05)
      lines.quad(p(-1.5, o), p(1.5, o), p(1.5, o + 0.5), p(-1.5, o + 0.5), 0xe9e7dd);
    zebras++;
  }
  // Líneas de detención y flechas de los carriles (pintura-calle.js), sobre la calzada como las sendas.
  const PINTURA = 0xe9e7dd,
    sobre = (q, a, b) => {
      const x = q.x + q.ux * a - q.uz * b,
        z = q.z + q.uz * a + q.ux * b;
      return [x, (surface ? surface(q.seg, x, z) : height(x, z)) + 0.042, z];
    };
  for (const q of details.detenciones || [])
    for (let k = 0, n = Math.max(1, Math.ceil((q.o1 - q.o0) / 4)); k < n; k++) {
      yield;
      const a = q.o0 + ((q.o1 - q.o0) * k) / n,
        b = q.o0 + ((q.o1 - q.o0) * (k + 1)) / n;
      lines.quad(sobre(q, -0.2, a), sobre(q, 0.2, a), sobre(q, 0.2, b), sobre(q, -0.2, b), PINTURA);
    }
  for (const q of details.flechas || []) for (const [a, b, c] of (yield, figura(q.tipos))) lines.tri(sobre(q, a[0] - 5, a[1]), sobre(q, b[0] - 5, b[1]), sobre(q, c[0] - 5, c[1]), PINTURA);

  yield;
  const m = materials();
  instances(group, new T.CylinderGeometry(0.055, 0.065, 1, 6), m.metal, poles);
  yield;
  zonedInstances(group, poste(), m.caja, columnas, { lejos: posteLejos() });
  yield;
  instances(group, new T.BoxGeometry(1, 1, 1), m.metal, brazos);
  zonedInstances(group, cabezal(), m.caja, heads, { lejos: cabezalLejos() });
  yield;
  instances(group, new T.PlaneGeometry(1, 1), m.lights, fronts, false);
  instances(group, new T.PlaneGeometry(1, 1), m.stop, signs.stop);
  instances(group, new T.PlaneGeometry(1, 1), m.yield, signs.yield);
  instances(group, new T.PlaneGeometry(1, 1), m.backStop, backs.stop, false);
  instances(group, new T.PlaneGeometry(1, 1), m.backYield, backs.yield, false);
  // Luces prendidas: una malla por color; la apagada queda con escala cero.
  const zero = new T.Matrix4().makeScale(0, 0, 0);
  const lit = lamps.length
    ? m.lit.map((material) => {
        const mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), material, lamps.length);
        for (let k = 0; k < lamps.length; k++) mesh.setMatrixAt(k, zero);
        mesh.frustumCulled = false;
        group.add(mesh);
        return mesh;
      })
    : [];
  function update(t) {
    let changed = false;
    lamps.forEach((l, k) => {
      const state = signalState(t, l.node.offset, l.group);
      if (state === l.state) return;
      if (l.state >= 0) lit[l.state].setMatrixAt(k, zero);
      lit[state].setMatrixAt(k, l.lit[state]);
      l.state = state;
      changed = true;
    });
    if (changed) for (const mesh of lit) mesh.instanceMatrix.needsUpdate = true;
  }
  return {
    counts: { lights, stops: counts.stop, yields: counts.yield, zebras },
    // Postes de semáforos y carteles, para los choques (World.obstacles).
    posts: placed,
    signals,
    update,
  };
}
