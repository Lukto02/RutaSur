import { test } from "node:test";
import assert from "node:assert/strict";
import { pisosReales, enrasar, gradeRoads, rise, deckAt, compatible, withNeighbors, bankAt, deckBase } from "./rasante.js";

// Tramo [x, z, u, v, ancho, clase] con propiedades.
const road = (x, z, u, v, cls = "motorway", props = {}) => Object.assign([x, z, u, v, 12, cls], props);
// Recorre una cadena de tramos cada 0,5 m y devuelve [altura, pendiente máxima, salto máximo].
function walk(chain) {
  let last = null,
    steep = 0,
    jump = 0,
    top = 0;
  for (const r of chain) {
    const L = r.lengthM;
    for (let t = 0; t <= L; t += 0.5) {
      const h = rise(r, t);
      top = Math.max(top, h);
      if (last != null) {
        jump = Math.max(jump, Math.abs(h - last.h));
        if (t > 0) steep = Math.max(steep, Math.abs(h - last.h) / 0.5);
      }
      last = { h };
    }
  }
  return { top, steep, jump };
}

test("Una rama corta que sale de un puente no levanta la autopista", () => {
  // Autopista de oeste a este a nivel; la calle que la cruza va en puente (norte-sur) y una rama de 60 m
  // baja de la punta del puente a la autopista.
  const motorway = [road(-300, 0, -40, 0), road(-40, 0, 300, 0)];
  const cross = [road(0, -20, 0, 20, "primary", { bridge: 1 }), road(0, 20, 0, 200, "primary"), road(0, -200, 0, -20, "primary")];
  const ramp = [road(0, 20, -40, 0, "motorway", { ramp: true, oneway: 1 })];
  gradeRoads([...motorway, ...cross, ...ramp]);
  for (const r of motorway) for (let t = 0; t <= r.lengthM; t += 5) assert.equal(rise(r, t), 0);
  // La rama baja de la altura del puente a la de la autopista, empinada pero sin escalón.
  const { steep, jump } = walk(ramp);
  // 6,2 m en 45 m: la pendiente que da el mapa, sin escalones (antes la autopista hacía la joroba).
  assert.ok(steep <= 6.2 / ramp[0].lengthM + 0.01, "pendiente " + steep);
  assert.ok(jump < 0.08);
  assert.ok(Math.abs(rise(ramp[0], 0) - rise(cross[0], cross[0].lengthM)) < 1e-9);
});

test("Rulo elevado: la rama sube al puente con pendiente suave y sin saltos", () => {
  // Rulo de 270° de radio 40 m, partido en tramos de 15°, que arranca en la autopista y termina en un
  // puente de la calle que cruza por arriba.
  const pts = [];
  for (let k = 0; k <= 18; k++) {
    const a = (k / 18) * 1.5 * Math.PI;
    pts.push([60 + 40 * Math.cos(a), 40 + 40 * Math.sin(a)]);
  }
  const loop = [];
  for (let k = 1; k < pts.length; k++) loop.push(road(...pts[k - 1], ...pts[k], "motorway", { ramp: true }));
  const end = pts.at(-1);
  const bridge = road(end[0], end[1], end[0] - 60, end[1], "primary", { bridge: 1 });
  const main = [road(-400, pts[0][1], pts[0][0], pts[0][1]), road(pts[0][0], pts[0][1], 400, pts[0][1])];
  gradeRoads([...loop, bridge, ...main]);
  const { steep, jump, top } = walk(loop);
  assert.ok(top > 5.5, "alto " + top);
  assert.ok(steep < 0.085, "pendiente " + steep);
  assert.ok(jump < 0.05);
  for (const r of main) assert.equal(rise(r, r.lengthM / 2), 0);
});

test("Dos puentes a 150 m por la misma calle: sin bajar en V entre los dos", () => {
  const parts = [road(-400, 0, -90, 0), road(-90, 0, -60, 0, "motorway", { bridge: 1 }), road(-60, 0, 0, 0), road(0, 0, 60, 0), road(60, 0, 90, 0, "motorway", { bridge: 1 }), road(90, 0, 400, 0)];
  gradeRoads(parts);
  for (const r of parts.slice(2, 4)) for (let t = 0; t <= r.lengthM; t += 5) assert.ok(rise(r, t) > 6, "baja a " + rise(r, t));
  assert.equal(rise(parts[0], 0), 0);
});

test("Quiebre de pendiente redondeado al pie y arriba de la rampa", () => {
  const parts = [road(-400, 0, -30, 0, "primary"), road(-30, 0, 30, 0, "primary", { bridge: 1 }), road(30, 0, 400, 0, "primary")];
  gradeRoads(parts);
  // Pendiente cada metro: no cambia más de 1 % de un metro al siguiente (antes: 7,2 % de golpe).
  let last = null,
    worst = 0;
  const y = (x) => deckAt(parts.find(([a, , b]) => x >= a && x <= b), x, 0);
  for (let x = -300; x <= 300; x++) {
    const g = y(x + 0.5) - y(x - 0.5);
    if (last != null) worst = Math.max(worst, Math.abs(g - last));
    last = g;
  }
  assert.ok(worst < 0.01, "cambio de pendiente " + worst);
  assert.ok(compatible(parts[1], deckAt(parts[1], 0, 0), 6.2, 0));
});

test("Dos teselas vecinas dan la misma rasante en la franja que comparten, en cualquier orden", () => {
  // Autopista oeste-este con dos puentes a 170 m (900-930 y 1100-1130): entre ellos va derecha a 6,2 m
  // (sin V). Tesela A: x de 0 a 1000; B: de 1000 a 2000; cada una trae 31 m de la otra. Antes A veía su
  // puente y B el suyo, y cada una tomaba de semilla la otra graduada sola: en el borde no coincidían.
  const xs = [0, 400, 880, 900, 930, 990, 1005, 1020, 1100, 1130, 1500, 2000];
  const world = [];
  for (let k = 1; k < xs.length; k++)
    world.push(road(xs[k - 1], 0, xs[k], 0, "motorway", { bridge: (xs[k - 1] === 900 || xs[k - 1] === 1100) | 0 }));
  // Lo que trae una tesela de [lo, hi): cada tramo recortado a [lo − 31, hi + 31]; `eps` corre las
  // coordenadas como las de la vecina, que salen de otra cuenta (no son iguales al último bit), y la punta
  // cortada queda 0,3 m al costado de la línea (la tesela la redondea a su unidad de ~0,5 m).
  const view = (lo, hi, eps = 0) => {
    const out = [];
    for (const r of world) {
      const a = Math.max(r[0], lo - 31),
        b = Math.min(r[2], hi + 31);
      if (b <= a) continue;
      out.push(
        road(a + (a === r[0] ? eps : 0), a === r[0] ? 0 : 0.3, b + (b === r[2] ? eps : 0), b === r[2] ? 0 : -0.3, "motorway", {
          bridge: r.bridge,
        }),
      );
    }
    return out;
  };
  const grade = (lo, hi, otherLo, otherHi, reverse) => {
    const own = view(lo, hi),
      others = view(otherLo, otherHi, 1e-9);
    if (reverse) others.reverse();
    const all = withNeighbors(own, others, (x) => x === lo - 31 || x === hi + 31);
    // Nada repetido: lo de la vecina que ya está en lo propio no se suma.
    assert.equal(all.length, own.length + others.filter((r) => r[2] <= lo - 31 || r[0] >= hi + 31).length + 1);
    gradeRoads(all);
    return own;
  };
  const at = (list, x) => {
    const r = list.find((r) => x >= r[0] && x <= r[2]);
    return deckAt(r, x, r[1] + ((r[3] - r[1]) * (x - r[0])) / (r[2] - r[0]));
  };
  for (const reverse of [false, true]) {
    const A = grade(0, 1000, 1000, 2000, reverse),
      B = grade(1000, 2000, 0, 1000, !reverse);
    for (const x of [970, 980, 995, 1000, 1010, 1025, 1030]) {
      assert.ok(Math.abs(at(A, x) - at(B, x)) < 0.01, `x ${x}: A ${at(A, x)} B ${at(B, x)}`);
      assert.ok(Math.abs(at(A, x) - 6.2) < 0.05);
    }
  }
});

test("Peralte en un rulo: afuera más alto, 8 % como mucho, y plano donde empalma", () => {
  // Rulo de radio 50 m (270° en 18 tramos) de mano única, a 6 m de alto, que arranca y termina en nudos de
  // tres tramos.
  const R = 50,
    n = 18,
    pts = [];
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * 1.5 * Math.PI;
    pts.push([R * Math.cos(a), R * Math.sin(a)]);
  }
  const roads = [];
  for (let k = 1; k <= n; k++) roads.push(road(...pts[k - 1], ...pts[k], "motorway", { ramp: true, oneway: 1 }));
  // Empalmes: otra calle en cada punta.
  roads.push(road(...pts[0], pts[0][0] + 30, pts[0][1], "motorway", { oneway: 1 }));
  roads.push(road(...pts[0], pts[0][0], pts[0][1] - 30, "motorway", { oneway: 1 }));
  roads.push(road(...pts[n], pts[n][0] + 30, pts[n][1], "motorway", { oneway: 1 }));
  roads.push(road(...pts[n], pts[n][0], pts[n][1] + 30, "motorway", { oneway: 1 }));
  gradeRoads(roads, () => 6);
  const mid = roads[8],
    [x, z, u, v] = mid,
    L = Math.hypot(u - x, v - z),
    cx = (x + u) / 2,
    cz = (z + v) / 2;
  // Afuera (lejos del centro del rulo) más alto que adentro, ~8 % sobre 6 m.
  const out = deckAt(mid, cx * 1.06, cz * 1.06),
    inn = deckAt(mid, cx * 0.94, cz * 0.94);
  const off = Math.hypot(cx, cz) * 0.12;
  assert.ok(out > inn, `afuera ${out} adentro ${inn}`);
  assert.ok(Math.abs((out - inn) / off - 0.08) < 0.005, `${(out - inn) / off}`);
  // En las puntas (nudos de tres) plano.
  assert.ok(Math.abs(bankAt(roads[0], 0, 5)) < 1e-9);
  assert.ok(Math.abs(bankAt(roads[n - 1], Math.hypot(roads[n - 1][2] - roads[n - 1][0], roads[n - 1][3] - roads[n - 1][1]), 5)) < 1e-9);
  // Sin peralte las calles de doble mano.
  const two = [road(0, 0, 50, 0, "primary"), road(50, 0, 80, 40, "primary")];
  gradeRoads(two, () => 6);
  assert.equal(bankAt(two[0], 50, 5), 0);
  // A nivel, sin peralte (el borde de adentro quedaría bajo la cama del relieve).
  const flat = roads.map((r) => Object.assign([...r], { ramp: r.ramp, oneway: 1 }));
  gradeRoads(flat);
  assert.equal(bankAt(flat[8], 10, 5), 0);
  assert.ok(L > 0);
});

test("la rama que termina en el medio de otro puente sin vértice común queda al ras", () => {
  const puente = road(-50, 0, 50, 0, "trunk", { bridge: 1, start: 6, end: 6, lengthM: 100, base: [10, 14] }),
    rama = road(30, -14, -10, -2, "motorway", { bridge: 1, ramp: true, start: 6, end: 6, lengthM: 42, base: [13, 5] });
  // En x = -10 la base del puente va por 11,6 (el suelo de abajo, desmontado, por 5).
  assert.ok(Math.abs(deckBase(rama, -10, -2, 6, [puente, rama]) - 11.6) < 1e-6);
  assert.equal(deckBase(rama, 30, -14, 6, [puente, rama]), null, "la otra punta está afuera de la calzada");
  // Uno que cruza de través, o a otro nivel, no se pega.
  const cruza = road(0, -40, 0, 1, "trunk", { bridge: 1, start: 6, end: 6, lengthM: 41, base: [0, 0] });
  assert.equal(deckBase(cruza, 0, 1, 6, [puente]), null);
  assert.equal(deckBase({ ...rama, bridge: 2 }, -10, -2, 6, [puente]), null);
});

test("Bifurcación en la subida a un puente: mientras comparten el asfalto van a la misma altura", () => {
  const main = [road(-300, 0, 0, 0, "trunk"), road(0, 0, 60, 0, "trunk"), road(60, 0, 130, 0, "trunk"), road(130, 0, 200, 0, "trunk", { bridge: 1 }), road(200, 0, 500, 0, "trunk")];
  // Se abre 14 m en 100: los bordes se tocan hasta los ~85 m.
  const rama = [road(0, 0, 100, 14, "trunk", { ramp: true }), road(100, 14, 250, 60, "trunk", { ramp: true })];
  gradeRoads([...main, ...rama]);
  let peor = 0;
  for (let x = 0; x <= 125; x += 2) {
    const m = main.find((r) => x >= r[0] && x <= r[2]),
      a = rama[x <= 100 ? 0 : 1],
      t = ((x - a[0]) / (a[2] - a[0])) * a.lengthM,
      z = a[1] + ((a[3] - a[1]) * t) / a.lengthM;
    if (z - (m[4] + a[4]) / 2 < 0.2) peor = Math.max(peor, Math.abs(rise(m, x - m[0]) - rise(a, t)));
  }
  assert.ok(peor < 0.15, "escalón " + peor);
  const { steep, jump } = walk(rama);
  assert.ok(steep < 0.1, "pendiente " + steep);
  assert.ok(jump < 0.08, "salto " + jump);
});

test("enrasar: la rama sigue a la avenida aunque una esquina la corte en dos", () => {
  const calle = (x, z, u, v, w, kind, start, end) => Object.assign([x, z, u, v, w, kind], { start, end, lengthM: Math.hypot(u - x, v - z), oneway: 1 });
  const arma = (corte) => {
    // La avenida sube al norte desde el nudo; la rama se abre 10° y baja. A los 9 m sale una transversal.
    const av = corte ? [calle(0, 0, 0, -9, 8, "secondary", 3.9, 4.5), calle(0, -9, 0, -60, 14, "secondary", 4.5, 6.2), calle(0, -9, 40, -9, 6, "secondary", 4.5, 1.5)] : [calle(0, 0, 0, -9, 14, "secondary", 3.9, 4.5), calle(0, -9, 0, -60, 14, "secondary", 4.5, 6.2)],
      rama = calle(0, 0, -5.2, -29.5, 7, "minor", 3.9, 1.7),
      baja = calle(-5.2, -29.5, -40, -75, 7, "minor", 1.7, 0);
    enrasar([...av, rama, baja]);
    return Math.max(...[4, 8, 12, 16].map((t) => Math.abs(deckAt(rama, (-5.2 * t) / 29.95, (-29.5 * t) / 29.95) - (t < 8.9 ? 3.9 + (0.6 * t) / 9 : 4.5 + (1.7 * (t - 9)) / 51))));
  };
  assert.ok(arma(false) < 0.35, "sin esquina " + arma(false));
  assert.ok(arma(true) < 0.35, "con esquina " + arma(true));
});

test("enrasar: dos calles que se cruzan sin nudo quedan a la misma altura; un paso a distinto nivel no se toca", () => {
  const calle = (x, z, u, v, w, kind, start, end) => Object.assign([x, z, u, v, w, kind], { start, end, lengthM: Math.hypot(u - x, v - z), oneway: 1 });
  const salto = (alto) => {
    const a = calle(-100, 0, 60, 0, 7.6, "primary", 0, alto),
      b = calle(0, 60, 0, -40, 7, "minor", 0, 0.3);
    enrasar([a, b]);
    return Math.abs(deckAt(a, 0, 0) - deckAt(b, 0, 0));
  };
  assert.ok(salto(2.6) < 0.06, "cruce a nivel " + salto(2.6));
  assert.ok(salto(9) > 4, "paso a distinto nivel " + salto(9));
});

test("layer dice el orden, no la altura: un puente sube los pisos de lo que cruza", () => {
  const pisos = (...l) => (pisosReales(l), l.map((r) => r.bridge));
  const solo = road(-60, 0, 60, 0, "primary", { bridge: 3 });
  assert.deepEqual(pisos(solo), [1], "sobre el río");
  const abajo = road(0, -60, 0, 60, "primary", { bridge: 2 }), arriba = road(-60, 0, 60, 0, "primary", { bridge: 3 });
  assert.deepEqual(pisos(abajo, arriba), [1, 2], "uno sobre otro");
  // Pasa sobre la subida de otro puente, 40 m antes de que empiece.
  const sube = road(0, 40, 0, -60, "primary"), puente = road(0, 40, 0, 120, "primary", { bridge: 1 }), cruza = road(-60, 0, 60, 0, "primary", { bridge: 2 });
  assert.equal(pisos(sube, puente, cruza)[2], 2, "sobre una subida");
});

test("la bajada en puente de una autopista llega a la calle: la calle no sube", () => {
  // Autopista elevada de oeste a este; una calle la cruza por abajo y la rama baja hasta la calle, marcada como puente entera.
  const arma = (alto) => {
    const auto = [road(-300, 0, 60, 0, "motorway", { bridge: 1, oneway: 1 }), road(60, 0, 300, 0, "motorway", { bridge: 1, oneway: 1 })],
      calle = [road(0, -200, 0, 30, "tertiary"), road(0, 30, 0, 200, "tertiary")],
      rama = road(60, 0, 0, 30, "motorway", { bridge: 1, ramp: true, oneway: 1 });
    const todo = [...auto, ...calle, rama, ...alto];
    gradeRoads(todo, undefined, { rails: [] });
    return { calle: calle[0].end, auto: auto[0].end, rama };
  };
  const r = arma([]);
  assert.ok(r.calle < 0.1 && r.auto > 6, `calle ${r.calle} autopista ${r.auto}`);
  assert.ok(Math.abs(r.rama.end) < 0.1 && r.rama.start > 6);
  // Si la rama cruza otra calle justo antes de llegar, sigue alta como antes.
  assert.ok(arma([road(15, -5, 15, 60, "minor")]).calle > 4);
});
test("enrasar: dos manos que se pisan sobre tierra quedan a la misma altura aunque no compartan nudo", () => {
  const tramo = (x, z, u, v, s, e) => Object.assign([x, z, u, v, 7, "secondary"], { lengthM: Math.hypot(u - x, v - z), start: s, end: e, oneway: 1 });
  const a = tramo(0, 0, 60, 0, 4, 1.5),
    b = tramo(60, 6, 0, 6, 0.3, 2.8);
  enrasar([a, b]);
  for (const t of [15, 30, 45]) assert.ok(Math.abs(rise(a, t) - rise(b, 60 - t)) < 0.2, `${t}: ${rise(a, t)} ${rise(b, 60 - t)}`);
});

test("enrasar: la colectora que baja pegada al puente se suelta de la avenida y llega a nivel a su esquina", () => {
  const calle = (x, z, u, v, w, kind, start, end, mas) => Object.assign([x, z, u, v, w, kind], { start, end, lengthM: Math.hypot(u - x, v - z), oneway: 1, ...mas });
  // La avenida sube de 3 a 6 m y sigue en puente; la colectora sale del mismo nudo, se abre 9 m en 34 y sigue al lado 45 m, medio encimada.
  const armar = (alReves) => {
    const av = [calle(0, 0, 45, 0, 14, "secondary", 3, 6), calle(45, 0, 200, 0, 14, "secondary", 6, 6, { bridge: 1 })],
      col = alReves ? [calle(80, 10, 34, 8.6, 7, "minor", 0, 0.5), calle(34, 8.6, 0, 0, 7, "minor", 0.5, 3)] : [calle(0, 0, 34, 8.6, 7, "minor", 3, 0.5), calle(34, 8.6, 80, 10, 7, "minor", 0.5, 0)],
      sigue = calle(80, 10, 80, 90, 7, "minor", 0, 0);
    enrasar([...av, ...col, sigue]);
    return { col: alReves ? [col[1], col[0]] : col, sigue, y: (r, f) => rise(r, r.lengthM * (alReves ? 1 - f : f)) };
  };
  for (const alReves of [false, true]) {
    const { col, sigue, y } = armar(alReves);
    assert.ok(Math.abs(y(col[0], 0.3) - (3 + (3 * 10.2) / 45)) < 0.4, "mientras comparten el asfalto van juntas " + y(col[0], 0.3));
    assert.ok(y(col[1], 1) < 0.1, "llega a nivel " + y(col[1], 1));
    assert.ok(rise(sigue, 20) < 0.1, "no deja una loma en la calle siguiente " + rise(sigue, 20));
  }
});

test("enrasar: la otra mano de la misma avenida no se suelta aunque vaya medio encimada", () => {
  const calle = (x, z, u, v, start, end, mas) => Object.assign([x, z, u, v, 7, "secondary"], { start, end, lengthM: Math.hypot(u - x, v - z), oneway: 1, ...mas });
  const ida = [calle(0, 0, 45, 0, 3, 5), calle(45, 0, 120, 0, 5, 5)],
    vuelta = [calle(80, 6.5, 20, 6, 1.5, 2.2), calle(20, 6, 0, 0, 2.2, 3)];
  enrasar([...ida, ...vuelta, calle(-60, 0, 0, 0, 0, 3)]);
  for (const x of [30, 45, 60]) {
    const a = rise(x < 45 ? ida[0] : ida[1], x < 45 ? x : x - 45),
      b = rise(vuelta[0], (80 - x) * (vuelta[0].lengthM / 60));
    assert.ok(Math.abs(a - b) < 0.35, x + " m: " + a + " y " + b);
  }
});
