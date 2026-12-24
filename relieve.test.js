import test from "node:test";
import assert from "node:assert/strict";
import { drawnHeight, Relief, membrane, rasterize, isotonicDown } from "./relieve.js";

// Terreno sintético con ruido de DEM (±1,5 m cada ~30 m) sobre una ladera del 4 % y un
// pozo/loma de árboles. Determinista.
function noisy(slope = 0.04) {
  const hash = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const cell = 30;
  return (x, z) => {
    const u = x / cell,
      v = z / cell,
      a = Math.floor(u),
      b = Math.floor(v),
      f = u - a,
      g = v - b;
    const n = (i, j) => (hash(i, j) - 0.5) * 3;
    const noise =
      (n(a, b) * (1 - f) + n(a + 1, b) * f) * (1 - g) +
      (n(a, b + 1) * (1 - f) + n(a + 1, b + 1) * f) * g;
    return 100 + slope * z + noise;
  };
}
const box = { X: 0, Z: 0, S: 2000 };
// Ruta recta de este a oeste por el medio de la tesela, en tramos de 60 m.
function route(cls = "trunk", w = 14, z = 1000, x0 = 0, x1 = 2000) {
  const roads = [];
  for (let x = x0; x < x1; x += 60) {
    const r = [x, z, Math.min(x1, x + 60), z, w, cls];
    roads.push(r);
  }
  return roads;
}
function profile(relief, z, from = 200, to = 1800, step = 1) {
  const out = [];
  for (let x = from; x <= to; x += step) out.push(relief.at(x, z));
  return out;
}

test("membrana: respeta una pendiente pareja y saca el ruido", () => {
  const nodes = [],
    edges = [];
  for (let k = 0; k < 200; k++)
    nodes.push({ b: 0.05 * k * 10 + (k % 2 ? 1 : -1), w: 1 });
  for (let k = 1; k < 200; k++) edges.push([k - 1, k, 9]);
  const h = membrane(nodes, edges, 400);
  for (let k = 20; k < 180; k++)
    assert.ok(Math.abs(h[k] - 0.05 * k * 10) < 0.25, `nodo ${k}: ${h[k]}`);
});

test("rasante: sin escalones ni rampas absurdas a lo largo de la ruta", () => {
  const base = noisy();
  const raw = new Relief(base, box);
  const relief = new Relief(base, box);
  relief.setRoads(route());
  const before = profile(raw, 1000),
    after = profile(relief, 1000);
  const worst = (p) => {
    let jump = 0,
      grade = 0,
      bend = 0;
    for (let k = 1; k < p.length; k++)
      jump = Math.max(jump, Math.abs(p[k] - p[k - 1]));
    for (let k = 10; k < p.length; k += 10)
      grade = Math.max(grade, Math.abs(p[k] - p[k - 10]) / 10);
    for (let k = 20; k < p.length; k += 10)
      bend = Math.max(bend, Math.abs(p[k] - 2 * p[k - 10] + p[k - 20]) / 10);
    return { jump, grade, bend };
  };
  const a = worst(before),
    b = worst(after);
  // Antes: el ruido del DEM da pendientes de varios % cada 30 m; después la ruta es llana y suave.
  assert.ok(
    a.grade > 0.05,
    "el terreno de prueba tiene que ser ruidoso: " + a.grade,
  );
  assert.ok(b.grade < 0.02, "pendiente máxima sobre la ruta: " + b.grade);
  assert.ok(b.bend < 0.004, "cambio de pendiente cada 10 m: " + b.bend);
  assert.ok(b.jump < 0.05, "salto entre puntos a 1 m: " + b.jump);
});

test("sección: calzada a nivel de costado, terraplén con talud y cuneta en la ruta rural", () => {
  // Ladera del 8 % de costado en 500 m (40 m de desnivel): una loma, no una montaña (de 65 m para arriba, montana.test.js).
  const base = (x, z) => 50 + 0.08 * Math.min(1250, Math.max(750, z));
  const relief = new Relief(base, box);
  relief.setRoads(route("primary", 12));
  const x = 1000;
  // A nivel de costado sobre la calzada (sin bombeo, BOMBEO = 0).
  const left = relief.at(x, 1000 - 5.9),
    right = relief.at(x, 1000 + 5.9),
    mid = relief.at(x, 1000);
  assert.ok(Math.abs(left - right) < 0.02, `de costado: ${left} ${right}`);
  // Terraplén: la calzada queda por encima del terreno (0,8 m de la clase) en el centro.
  assert.ok(mid - base(x, 1000) > 0.6, "terraplén: " + (mid - base(x, 1000)));
  // Del lado de abajo (z menor) hay relleno con talud y cuneta más abajo que el terreno.
  let lowest = Infinity;
  for (let d = 8; d < 30; d += 0.25)
    lowest = Math.min(lowest, relief.at(x, 1000 - d) - base(x, 1000 - d));
  assert.ok(lowest < -0.3, "cuneta del lado bajo: " + lowest);
  // Lejos de la ruta, el terreno vuelve a ser el dato.
  assert.ok(Math.abs(relief.at(x, 1000 - 60) - base(x, 1000 - 60)) < 1e-6);
  assert.ok(Math.abs(relief.at(x, 1000 + 60) - base(x, 1000 + 60)) < 1e-6);
});

test("sección: continuidad a través del borde de la calzada y del radio de influencia", () => {
  const base = noisy(0.1);
  const relief = new Relief(base, box);
  relief.setRoads(route("trunk", 14));
  let worst = 0;
  for (let x = 300; x < 1700; x += 37)
    for (let d = -60; d < 60; d += 0.05) {
      const a = relief.at(x, 1000 + d),
        b = relief.at(x, 1000 + d + 0.05);
      worst = Math.max(worst, Math.abs(b - a));
    }
  // A 5 cm de distancia no puede haber escalones (el talud más empinado es 1:1 → 5 cm).
  assert.ok(worst < 0.08, "salto máximo a 5 cm: " + worst);
});

test("borde de la tesela: la rasante vuelve al DEM promediado (la vecina coincide)", () => {
  const base = noisy();
  const relief = new Relief(base, box);
  relief.setRoads(route("trunk", 14, 1000, -30, 2030));
  for (const x of [0, 2000]) {
    const h = relief.at(x, 1000),
      want = relief.ref(x, 1000) + 1; // más el terraplén de la clase (1 m en zona rural)
    assert.ok(Math.abs(h - want) < 0.15, `borde ${x}: ${h} vs ${want}`);
  }
});

test("sierra: la rasante no pasa la pendiente máxima de la clase", () => {
  // Ladera del 16 % con ruido de ±1,5 m; la calle sube derecho por la ladera 600 m.
  const base = noisy(0.16);
  const relief = new Relief(base, box);
  const roads = [];
  for (let z = 400; z < 1000; z += 30) roads.push([1000, z, 1000, z + 30, 9, "tertiary"]);
  relief.setRoads(roads);
  let worst = 0;
  for (let z = 420; z <= 970; z += 1) worst = Math.max(worst, Math.abs(relief.at(1000, z + 10) - relief.at(1000, z)) / 10);
  assert.ok(worst < 0.125, "pendiente: " + worst);
});

test("zona urbana: sin terraplén ni cuneta", () => {
  const base = (x, z) => 30;
  const relief = new Relief(base, box);
  relief.setUrban([
    [
      [0, 0],
      [2000, 0],
      [2000, 2000],
      [0, 2000],
    ],
  ]);
  relief.setRoads(route("primary", 12));
  assert.ok(Math.abs(relief.at(1000, 1000) - 30) < 0.01);
  // Sólo la caída de la banquina urbana (30 cm al 4 %): ni terraplén ni cuneta.
  for (let d = 6; d < 30; d += 0.5)
    assert.ok(Math.abs(relief.at(1000, 1000 + d) - 30) < 0.03, "d " + d);
});

test("zona urbana: la calle de tierra de barrio lleva zanja a los costados, la asfaltada no", () => {
  const urban = [
    [
      [0, 0],
      [2000, 0],
      [2000, 2000],
      [0, 2000],
    ],
  ];
  const dirt = new Relief(() => 30, box);
  dirt.setUrban(urban);
  dirt.setRoads(route("minor", 7).map((r) => Object.assign(r, { dirt: true })));
  // Calzada a nivel; la zanja (2,2 m de ancho, 0,6 de hondo) desde 0,3 m del borde: el fondo, a
  // 3,5 + 0,3 + 1,1 = 4,9 m del eje, y de vuelta al terreno pasados 6,1 m.
  assert.ok(Math.abs(dirt.at(1000, 1000) - 30) < 0.01);
  for (const s of [-1, 1]) {
    assert.ok(dirt.at(1000, 1000 + s * 4.9) < 29.5, "fondo " + dirt.at(1000, 1000 + s * 4.9));
    assert.ok(Math.abs(dirt.at(1000, 1000 + s * 7) - 30) < 0.05, "afuera " + dirt.at(1000, 1000 + s * 7));
  }
  const paved = new Relief(() => 30, box);
  paved.setUrban(urban);
  paved.setRoads(route("minor", 7));
  assert.ok(Math.abs(paved.at(1000, 1004.9) - 30) < 0.03);
  // Una huella de tierra (track) tampoco.
  const track = new Relief(() => 30, box);
  track.setUrban(urban);
  track.setRoads(route("track", 4).map((r) => Object.assign(r, { dirt: true })));
  assert.ok(Math.abs(track.at(1000, 1003.5) - 30) < 0.03);
});

test("ladera urbana: la calle de tierra no lleva la zanja de llanura (queda como la asfaltada)", () => {
  // Cerro de 12 % de costado (Melipal en Bariloche, reg6-melipal-b: zanja más desmonte = trinchera en cuña).
  const urban = [
    [
      [0, 0],
      [2000, 0],
      [2000, 2000],
      [0, 2000],
    ],
  ];
  const hill = (x, z) => 30 + 0.12 * (z - 1000);
  const dirt = new Relief(hill, box);
  dirt.setUrban(urban);
  dirt.setRoads(route("minor", 7).map((r) => Object.assign(r, { dirt: true })));
  const paved = new Relief(hill, box);
  paved.setUrban(urban);
  paved.setRoads(route("minor", 7));
  for (const o of [-7, -4.9, -4, 4, 4.9, 7])
    assert.ok(Math.abs(dirt.at(1000, 1000 + o) - paved.at(1000, 1000 + o)) < 0.02, `a ${o} m: ${dirt.at(1000, 1000 + o)} contra ${paved.at(1000, 1000 + o)}`);
  // En una pendiente suave (1 %) la zanja sigue.
  const gentle = new Relief((x, z) => 30 + 0.01 * (z - 1000), box);
  gentle.setUrban(urban);
  gentle.setRoads(route("minor", 7).map((r) => Object.assign(r, { dirt: true })));
  assert.ok(gentle.at(1000, 1004.9) < gentle.at(1000, 1000) - 0.3);
});

test("cruce a nivel: las dos calles a la misma altura en el nudo", () => {
  const base = noisy(0.03);
  const relief = new Relief(base, box);
  const roads = [
    ...route("primary", 12),
    ...route("secondary", 10).map(([x, z, u, v, w, c]) => [z, x, v, u, w, c]),
  ];
  relief.setRoads(roads);
  // El nudo (1020, 1000) está en las dos: el perfil de cada una pasa a la misma altura.
  const a = relief.at(1020, 1000),
    alongA = relief.at(1020.5, 1000),
    alongB = relief.at(1020, 1000.5);
  assert.ok(
    Math.abs(alongA - a) < 0.03 && Math.abs(alongB - a) < 0.03,
    `${a} ${alongA} ${alongB}`,
  );
});

test("arroyo: cauce bajo el terreno, agua que baja y alcantarilla bajo la ruta", () => {
  const base = noisy(0.01);
  const relief = new Relief(base, box);
  relief.setWaterways([
    {
      cls: "stream",
      pts: [
        [1000, 100],
        [1000, 1900],
      ],
    },
  ]);
  relief.setRoads(route("trunk", 14));
  const s = relief.streams[0];
  for (let k = 1; k < s.water.length; k++)
    assert.ok(s.water[k] <= s.water[k - 1] + 1e-6);
  // Cauce: en el eje el terreno está por lo menos 1 m (agua + hondo) bajo el dato.
  assert.ok(base(1000, 500) - relief.at(1000, 500) > 1.0);
  // Sobre la ruta manda la calzada (el arroyo pasa por abajo).
  const r = relief.at(1000, 1000);
  assert.ok(
    Math.abs(r - relief.at(1003, 1000)) < 0.1,
    "ruta sobre el arroyo: " + r,
  );
  // Cintas de agua: ninguna sobre la calzada.
  const cintas = relief.cintas();
  assert.equal(cintas.length, 2);
  for (const run of cintas) for (const sec of run) for (const [x, , z] of sec) assert.ok(!(Math.abs(z - 1000) < 5 && Math.abs(x - 1000) < 3));
});

test("lago: espejo plano, fondo bajo el nivel", () => {
  const base = (x, z) => 200 + 0.02 * x;
  const relief = new Relief(base, box);
  const ring = [
    [500, 500],
    [900, 500],
    [900, 900],
    [500, 900],
  ];
  relief.setLakes([{ rings: [ring], cls: "lake" }]);
  const level = relief.agua.nivel(700, 700);
  assert.ok(level > 209 && level < 214, "nivel " + level);
  assert.ok(relief.at(700, 700) < level - 2, "fondo: " + relief.at(700, 700));
  assert.ok(relief.at(1200, 700) === base(1200, 700));
});

test("rasterize: cuadrado y agujero (par-impar)", () => {
  const m = rasterize(
    [
      [
        [0, 0],
        [40, 0],
        [40, 40],
        [0, 40],
      ],
      [
        [10, 10],
        [30, 10],
        [30, 30],
        [10, 30],
      ],
    ],
    0,
    0,
    10,
    10,
    4,
  );
  assert.equal(m[0], 1);
  assert.equal(m[5 * 10 + 5], 0);
  assert.equal(m[1 * 10 + 1], 1);
});

test("malla: el terreno no tapa la calzada y no hay grietas entre celdas", () => {
  const base = noisy(0.06);
  const relief = new Relief(base, box);
  // Ruta en diagonal (corta las celdas en cualquier ángulo) y una calle.
  const roads = [];
  for (let k = 0; k < 30; k++) {
    const a = 100 + k * 60,
      b = a + 60;
    roads.push([a, 200 + a * 0.7, b, 200 + b * 0.7, 14, "trunk"]);
  }
  roads.push(...route("minor", 7, 700));
  relief.setRoads(roads);
  const t0 = performance.now();
  const m = relief.mesh({ n: 128, tol: 0.1, offset: 0 });
  const ms = performance.now() - t0;
  // Altura de la malla en (x, z): se busca el triángulo que lo contiene.
  const P = m.position,
    I = m.index;
  const cells = new Map();
  for (let t = 0; t < I.length; t += 3) {
    const xs = [I[t], I[t + 1], I[t + 2]].map((v) => P[3 * v]),
      zs = [I[t], I[t + 1], I[t + 2]].map((v) => P[3 * v + 2]);
    if (
      Math.max(...xs) - Math.min(...xs) < 1e-6 &&
      Math.max(...zs) - Math.min(...zs) < 1e-6
    )
      continue;
    for (
      let a = Math.floor(Math.min(...xs) / 16);
      a <= Math.floor(Math.max(...xs) / 16);
      a++
    )
      for (
        let b = Math.floor(Math.min(...zs) / 16);
        b <= Math.floor(Math.max(...zs) / 16);
        b++
      ) {
        const k = a + "," + b;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(t);
      }
  }
  const meshY = (x, z) => {
    let best = -Infinity;
    for (const t of cells.get(Math.floor(x / 16) + "," + Math.floor(z / 16)) ||
      []) {
      const [a, b, c] = [I[t], I[t + 1], I[t + 2]];
      const ax = P[3 * a],
        az = P[3 * a + 2],
        bx = P[3 * b],
        bz = P[3 * b + 2],
        cx = P[3 * c],
        cz = P[3 * c + 2];
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(d) < 1e-9) continue;
      const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d,
        l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d,
        l3 = 1 - l1 - l2;
      if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
      best = Math.max(
        best,
        l1 * P[3 * a + 1] + l2 * P[3 * b + 1] + l3 * P[3 * c + 1],
      );
    }
    return best;
  };
  let above = 0,
    holes = 0,
    n = 0;
  for (let k = 0; k < 4000; k++) {
    const t = (k * 0.6180339) % 1,
      a = 100 + t * 1700,
      o = ((k * 0.414) % 1) * 12 - 6;
    const x = a - (o * 0.7) / Math.hypot(1, 0.7),
      z = 200 + a * 0.7 + o / Math.hypot(1, 0.7);
    if (x < 1 || z < 1 || x > 1999 || z > 1999) continue;
    const y = meshY(x, z);
    if (y === -Infinity) holes++;
    else if (y > relief.at(x, z) + 0.12) above++;
    n++;
  }
  assert.equal(holes, 0, "puntos sin malla (grietas)");
  assert.ok(
    above / n < 0.002,
    `terreno por encima de la calzada: ${above} de ${n}`,
  );
  assert.ok(m.stats.tris < 220000, "triángulos: " + m.stats.tris);
  console.log(
    `malla: ${m.stats.tris} triángulos, ${m.stats.refined} celdas subdivididas, ${ms.toFixed(0)} ms`,
  );
});

test("máscara urbana: 1 adentro, 0 lejos y transición pareja de unos 20 m", () => {
  const relief = new Relief(() => 0, box);
  relief.setUrban(
    [
      [
        [0, 0],
        [1000, 0],
        [1000, 2000],
        [0, 2000],
      ],
    ],
    [
      [
        [1500, 1000],
        [1510, 1000],
        [1510, 1010],
        [1500, 1010],
      ],
    ],
  );
  assert.ok(relief.urban(500, 1000) > 0.99);
  assert.ok(relief.urban(1300, 500) < 0.01);
  let prev = 1;
  for (let x = 960; x < 1040; x += 1) {
    const u = relief.urban(x, 1000);
    assert.ok(u <= prev + 1e-6 && prev - u < 0.08, `x ${x}: ${u}`);
    prev = u;
  }
  // Un edificio suelto: urbano hasta ~40 m alrededor.
  assert.ok(relief.urban(1530, 1005) > 0.9);
  assert.ok(relief.urban(1600, 1005) < 0.01);
});

test("regresión isotónica: nunca sube y conserva lo que ya bajaba", () => {
  const out = isotonicDown([5, 4, 4.5, 3, 3.2, 3.1, 1]);
  for (let k = 1; k < out.length; k++) assert.ok(out[k] <= out[k - 1]);
  assert.equal(out[0], 5);
  assert.equal(out[6], 1);
  assert.ok(Math.abs(out[1] - 4.25) < 1e-9 && Math.abs(out[2] - 4.25) < 1e-9);
});

test("drawnHeight: la altura de los triángulos que se dibujan, no la del terreno", () => {
  // Lomas de 3 m con una calle que las cruza: celdas gruesas y subdivididas.
  const land = (x, z) => 3 * Math.sin(x / 19) * Math.cos(z / 27),
    relief = new Relief(land, box);
  relief.setRoads([Object.assign([300, 900, 1500, 1000, 8, "secondary", 300, 1500, 900, 1000], { oneway: 0 })]);
  const m = relief.mesh(),
    y = drawnHeight(m, box),
    P = m.position;
  assert.ok(m.stats.refined > 20, "celdas subdivididas " + m.stats.refined);
  let worst = 0,
    apart = 0,
    seen = 0;
  for (let t = 0; t < m.index.length; t += 3) {
    const q = [m.index[t], m.index[t + 1], m.index[t + 2]],
      c = [0, 1, 2].map((k) => (P[3 * q[0] + k] + P[3 * q[1] + k] + P[3 * q[2] + k]) / 3);
    // El faldón del borde es vertical.
    if (Math.abs((P[3 * q[1]] - P[3 * q[0]]) * (P[3 * q[2] + 2] - P[3 * q[0] + 2]) - (P[3 * q[2]] - P[3 * q[0]]) * (P[3 * q[1] + 2] - P[3 * q[0] + 2])) < 1e-3) continue;
    worst = Math.max(worst, Math.abs(y(c[0], c[2]) - c[1]));
    apart = Math.max(apart, Math.abs(relief.at(c[0], c[2]) - 0.16 - c[1]));
    seen++;
  }
  assert.ok(seen > 30000);
  assert.ok(worst < 1e-3, "error " + worst);
  assert.ok(apart > 0.05, "la malla se aparta del terreno " + apart);
});

test("máscara urbana: de 0 a 1 también en los bordes (Carlos Paz se quedaba sin suelo)", () => {
  const box = { X: 0, Z: 0, S: 1000 };
  for (const [a, b] of [[-200, 60], [900, 1300]]) {
    const r = new Relief(() => 0, box);
    r.setUrban([[[a, a], [b, a], [b, b], [a, b], [a, a]]]);
    const { data, nx } = r.urbanMask;
    let low = Infinity, top = -Infinity;
    for (const v of data) (low = Math.min(low, v)), (top = Math.max(top, v));
    assert.ok(low >= -1e-6 && top <= 1 + 1e-6, `${low} a ${top}`);
    // La esquina que está adentro del anillo vale 1, no cae hacia el borde de la grilla.
    assert.ok(data[a < 0 ? 0 : nx * nx - 1] > 0.99);
  }
});
test("recordar alturas no cambia ninguna", () => {
  const base = (x, z) => 20 + 6 * Math.sin(x / 90) + 4 * Math.cos(z / 70),
    r = new Relief(base, { X: 0, Z: 0, S: 1000 }),
    pts = Array.from({ length: 4000 }, (_, n) => [(n * 37.31) % 1000, (n * 91.77) % 1000]),
    antes = pts.map(([x, z]) => r.at(x, z));
  r.fijar();
  for (let vuelta = 0; vuelta < 2; vuelta++) pts.forEach(([x, z], n) => assert.equal(r.at(x, z), antes[n]));
  r.fijar(false);
  assert.equal(r.memo, null);
});

test("dos calzadas pegadas a distinta altura: el talud va entre las dos, no adentro del carril", () => {
  const calle = (z0, dir) => Object.assign([dir > 0 ? 0 : 400, z0, dir > 0 ? 400 : 0, z0, 7, "minor"], { oneway: 1, name: "Costanera", lengthM: 400 });
  const rel = new Relief((x, z) => 40 + Math.max(0, Math.min(20, (z - 480) * 0.22)));
  // El mismo sentido, como una avenida y su colectora: las dos manos de una misma calle ya van a nivel (atarManos).
  rel.setRoads([calle(500, 1), calle(507, 1)]);
  const y = (z) => rel.at(200, z),
    salto = y(507) - y(500);
  assert.ok(salto > 0.8, "desnivel " + salto);
  for (const [eje, lado] of [[500, 1], [507, -1]]) for (const o of [0, 1, 2, 2.5]) assert.ok(Math.abs(y(eje + lado * o) - y(eje)) < 0.12, `a ${o} m del eje ${eje}: ${(y(eje + lado * o) - y(eje)).toFixed(2)}`);
});

// Mar del Plata, Lamadrid y Peralta Ramos: la bajada seguía hasta el eje de la avenida y en el cordón quedaba 1 m en 1 m.
test("calle en barranca: llega a nivel al borde de la avenida y hace meseta en la esquina, sin escalón", () => {
  const rel = new Relief((x) => 40 + 0.16 * Math.max(-150, Math.min(150, x - 1000)), box);
  rel.setUrban([[[0, 0], [2000, 0], [2000, 2000], [0, 2000], [0, 0]]]);
  rel.setRoads([
    ...[600, 700, 800, 900, 1000, 1100, 1200, 1300].map((x) => Object.assign([x, 1000, x + 100, 1000, 7, "minor"], { name: "Bajada" })),
    Object.assign([1000, 700, 1000, 1000, 15, "primary"], { name: "Avenida" }),
    Object.assign([1000, 1000, 1000, 1300, 15, "primary"], { name: "Avenida" }),
    Object.assign([1100, 700, 1100, 1000, 7, "minor"], { name: "Igual" }),
    Object.assign([1100, 1000, 1100, 1300, 7, "minor"], { name: "Igual" }),
  ]);
  assert.ok(rel.stats.llegadas > 0);
  let peor = 0;
  for (const z of [998, 1000, 1002]) for (let x = 860; x < 1140; x += 0.5) peor = Math.max(peor, Math.abs(rel.at(x + 1, z) - rel.at(x, z)));
  assert.ok(peor < 0.3, "salto de " + peor.toFixed(2) + " m en 1 m");
  assert.ok(Math.abs(rel.at(1006, 1000) - rel.at(1000, 1000)) < 0.15, "la avenida no está a nivel en su borde");
});

test("vado: el camino de tierra baja al arroyo y el agua lo cruza; la ruta asfaltada pasa por arriba", () => {
  const arma = (tierra) => {
    const relief = new Relief(noisy(0.01), box);
    relief.setWaterways([{ cls: "stream", pts: [[1000, 100], [1000, 1900]] }]);
    relief.setRoads(route(tierra ? "track" : "trunk", tierra ? 5 : 14).map((r) => Object.assign(r, { dirt: tierra })));
    return relief;
  };
  const v = arma(true);
  assert.equal(v.vados.length, 1);
  const q = v.vados[0],
    hondo = q.agua - 0.12 - v.at(q.x, q.z);
  assert.ok(hondo > 0.05 && hondo < 0.45, "agua sobre el camino: " + hondo);
  // Se puede pasar: ninguna rampa de más del 20 %.
  for (let x = 950; x < 1050; x += 2) assert.ok(Math.abs(v.at(x + 2, 1000) - v.at(x, 1000)) < 0.4, "rampa en " + x);
  // La cinta de agua no se corta en el camino.
  const pasa = (r) => r.cintas().some((run) => run.some((s, k) => k && (run[k - 1][1][2] - 1000) * (s[1][2] - 1000) <= 0));
  assert.ok(pasa(v));
  const r = arma(false);
  assert.equal(r.vados.length, 0);
  assert.ok(!pasa(r));
});

test("las dos manos con cantero angosto van a la misma altura; con cantero ancho o mucho desnivel, cada una por la suya", () => {
  // Barranca de costado: el terreno baja `dif` metros entre una mano y la otra, y sube 3 % a lo largo.
  const salto = (sep, dif) => {
    const suelo = (x, z) => 20 + 0.03 * x + (dif / sep) * Math.max(-20, Math.min(20, z - 1000)),
      ida = route("primary", 7.6, 1000 - sep / 2),
      vuelta = route("primary", 7.6, 1000 + sep / 2).map((r) => Object.assign([r[2], r[3], r[0], r[1], r[4], r[5]], {}));
    for (const r of [...ida, ...vuelta]) r.oneway = 1;
    const relief = new Relief(suelo, box);
    relief.setRoads([...ida, ...vuelta]);
    let d = 0;
    for (let x = 400; x < 1600; x += 7) d = Math.max(d, Math.abs(relief.at(x, 1000 - sep / 2) - relief.at(x, 1000 + sep / 2)));
    return d;
  };
  assert.ok(salto(11, 1.9) < 0.3, "costanera de Rosario " + salto(11, 1.9));
  assert.ok(salto(24, 1.9) > 1.2, "cantero ancho " + salto(24, 1.9));
  assert.ok(salto(11, 5) > 3, "dos niveles " + salto(11, 5));
});
