// node --test linea.test.js
import test from "node:test";
import assert from "node:assert/strict";
import { aPie, anchos, cerrarFrentes, deCorrido, lineaDe, parcelar, superficie } from "./linea.js";
import { armarLote } from "./lotes.js";

// Una manzana de 100 m con sus cuatro calles de 8 m y casas a 5 m de la vereda, con huecos.
const M = 100,
  W = 8;
const calles = [[-60, 0, 0, 0], [0, 0, M, 0], [M, 0, M + 60, 0], [0, M, M, M], [0, 0, 0, M], [M, 0, M, M]].map((q) => [...q, W, "minor"]);
const distancia = (x, z, [a, b, c, d]) => {
  const L2 = (c - a) ** 2 + (d - b) ** 2,
    t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / L2));
  return Math.hypot(x - a - t * (c - a), z - b - t * (d - b));
};
const calle = (x, z, pad = 0, ignorar) => calles.find((r) => r !== ignorar && distancia(x, z, r) < r[4] / 2 + pad);
const caja = (x0, z0, x1, z1, h = 6) => ({ vertices: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], x: (x0 + x1) / 2, z: (z0 + z1) / 2, h, coverage: 0.5 });
const manzana = () => {
  const out = [];
  for (let x = 10; x < 88; x += 13) if (x !== 49) out.push(caja(x, 9.5, x + 11, 26, 6 + (x % 3) * 3), caja(x, 74, x + 11, 91, 6));
  for (let z = 30; z < 66; z += 13) out.push(caja(9.5, z, 26, z + 11, 9), caja(74, z, 91, z + 11, 6));
  out.push(caja(35, 40, 62, 60, 5));
  // Las manzanas de enfrente, para que la zona cuente como densa.
  for (let k = -40; k < 140; k += 30) out.push(caja(k, -60, k + 29, -20), caja(k, 120, k + 29, 160), caja(-60, k, -20, k + 29), caja(120, k, 160, k + 29));
  return out;
};
const correr = (casas, o = {}) => {
  const g = cerrarFrentes(casas, calles, { calle, capital: true, ...o });
  let r;
  do r = g.next();
  while (!r.done);
  return r.value;
};

test("anchos: suman el largo y van de 8 a 25 m en un frente normal", () => {
  for (const [largo, pisos] of [[40, 1], [70, 3], [100, 8], [33, 6]])
    for (let s = 0; s < 40; s++) {
      const w = anchos(largo, s * 977, pisos);
      assert.ok(Math.abs(w.reduce((a, b) => a + b, 0) - largo) < 1e-6);
      assert.ok(w.every((q) => q > 6 && q < 25), w.join(" "));
    }
});

test("un edificio de 70 m sin dato se parte con alturas distintas; el que tiene altura en OSM, no", () => {
  const h = { ...caja(10, 7, 80, 25, 18), area: 70 * 18 };
  const p = parcelar(h, (x, z) => calle(x, z, 1));
  assert.ok(p.length >= 4);
  assert.ok(new Set(p.map((q) => q.h)).size > 1);
  assert.ok(Math.abs(p.reduce((s, q) => s + q.area, 0) - 70 * 18) < 1);
  assert.equal(parcelar({ ...h, tagged: true }, (x, z) => calle(x, z, 1)).length, 1);
});

test("el frente queda cerrado sobre la línea, sin pisar la calle, y da siempre lo mismo", () => {
  const a = correr(manzana()),
    b = correr(manzana()),
    linea = W / 2 + lineaDe(true);
  assert.deepEqual(a, b);
  assert.ok(a.casas.some((h) => h.relleno));
  for (const h of a.casas) {
    assert.ok(Math.abs(superficie(h.vertices)) > 1);
    for (const [x, z] of h.vertices) assert.ok(Number.isFinite(x + z) && !calle(x, z, 1), `pisa la calle ${x},${z}`);
  }
  for (const l of a.lotes) for (const [x, z] of l.p) assert.ok(!calle(x, z, 1));
  // A 30 cm adentro de la línea del frente sur siempre hay algo: casa o lote.
  const todo = [...a.casas.map((h) => h.vertices), ...a.lotes.map((l) => l.p)];
  const adentro = (v, x, z) => {
    let c = false;
    for (let i = 0, j = v.length - 1; i < v.length; j = i++) if (v[i][1] > z !== v[j][1] > z && x < ((v[j][0] - v[i][0]) * (z - v[i][1])) / (v[j][1] - v[i][1]) + v[i][0]) c = !c;
    return c;
  };
  let abiertos = 0;
  for (let x = 14.2; x < 86; x += 0.5) if (!todo.some((v) => adentro(v, x, linea + 0.3))) abiertos++;
  assert.ok(abiertos <= 2, `${abiertos} puntos abiertos`);
  assert.ok(a.casas.filter((h) => h.ochava).length >= 1);
});

test("una plaza no se cierra y una escuela va con reja", () => {
  const plaza = correr([], { uso: () => "libre" });
  assert.equal(plaza.casas.length + plaza.lotes.length, 0);
  const media = manzana().filter((h) => h.z > 30 || h.z < 0);
  const escuela = correr(media, { uso: (x, z) => (z < 40 ? "predio" : null) });
  assert.ok(escuela.lotes.some((l) => l.tipo === "reja"));
  assert.ok(!escuela.casas.some((h) => h.relleno && h.z > 0 && h.z < 30));
});

test("cada lote se arma sin NaN y choca en su frente", () => {
  for (const tipo of ["tapia", "playon", "obra", "reja"])
    for (let seed = 1; seed < 60; seed++) {
      const l = { tipo, p: [[0, 0], [14, 0], [14, 15], [0, 15]], n: [0, -1], seed: seed * 7919 };
      let n = 0;
      const ver = (p) => {
        n++;
        assert.equal(p.length, 4);
        for (const v of p) assert.ok(v.every(Number.isFinite));
        for (const v of p) assert.ok(v[2] > -0.35, "sobresale a la vereda");
      };
      const q = armarLote(l, (x) => x * 0.05, { liso: ver, pared: ver, tapiaDeLadrillo: 1 });
      assert.ok(n > 3 && q.choques.length);
      for (const a of q.autos) assert.ok(a.P.every(Number.isFinite));
    }
});

test("ninguna pared nueva queda en la vereda ni cruza la boca de una peatonal", () => {
  // Una peatonal que sale de la calle de abajo a mitad de cuadra, por un hueco entre dos casas.
  const peatonal = aPie([{ v: [[55, 0], [55, M]], medio: 3 }]),
    todas = (x, z, pad, no) => calle(x, z, pad, no) || peatonal(x, z, pad),
    casas = manzana().filter((h) => Math.abs(h.x - 55) > 14 || h.z < 0 || h.z > M),
    antes = new Set(casas.flatMap((h) => h.vertices.map((p) => p.join())));
  const probar = (r) => {
    let mal = 0;
    for (const v of [...r.casas.map((h) => h.vertices), ...r.lotes.map((l) => l.p)])
      v.forEach(([a, b], k) => {
        const [c, d] = v[(k + 1) % v.length],
          m = Math.ceil(Math.hypot(c - a, d - b));
        if (antes.has(a + "," + b) && antes.has(c + "," + d)) return;
        for (let i = 0; i <= m; i++) if (todas(a + ((c - a) * i) / m, b + ((d - b) * i) / m, 2.35)) return mal++;
      });
    return mal;
  };
  assert.ok(probar(correr(casas)) > 0, "sin decirle de la peatonal, la tapa");
  assert.equal(probar(correr(casas, { calle: todas })), 0);
});

test("la ochava de un edificio de esquina no queda detrás de una tapia", () => {
  const casas = manzana().filter((h) => !(h.x < 28 && h.z > 0 && h.z < 45));
  casas.push({ ...caja(6.8, 6.8, 30, 40, 7), vertices: [[14, 6.8], [30, 6.8], [30, 40], [6.8, 40], [6.8, 14]] });
  const r = correr(casas);
  // Sobre la diagonal, entre la esquina y la ochava, no hay nada nuevo.
  for (const v of [...r.lotes.map((l) => l.p), ...r.casas.filter((h) => h.relleno).map((h) => h.vertices)]) assert.ok(!v.some(([x, z]) => x > 0 && z > 0 && x + z < 20), JSON.stringify(v));
});

// Cuatro manzanas sobre una avenida: tres llenas y sobre la línea, y una (la tercera) con las casas hundidas y huecos. Partida en los cruces, como la
// deja nudos.js, o de corrido, como venía antes.
const avenida = (partida, vacia = false) => {
  const largo = 4 * M,
    eje = partida ? [0, 1, 2, 3].map((k) => [k * M, 0, (k + 1) * M, 0]) : [[0, 0, largo, 0]],
    otras = [0, 1, 2, 3, 4].flatMap((k) => [[k * M, 0, k * M, 90], [k * M, -90, k * M, 0]]),
    vias = [...eje, ...otras].map((q) => [...q, W, "minor"]),
    casas = [];
  for (let k = 0; k < 4; k++)
    for (let x = k * M + 8; x < k * M + 84; x += 14) if (k !== 2 || (!vacia && x < k * M + 60)) casas.push(caja(x, k === 2 ? 9.5 : 7, x + (k === 2 ? 11 : 13.8), 28));
  for (let x = 8; x < largo; x += 30) casas.push(caja(x, 34, x + 29, 90), caja(x, -90, x + 29, -30));
  const g = cerrarFrentes(casas, vias, { calle: (x, z, pad = 0, ig) => vias.find((r) => r !== ig && distancia(x, z, r) < r[4] / 2 + pad) });
  let r;
  do r = g.next();
  while (!r.done);
  // Metros con una pared a menos de 5,2 m del cordón, por cuadra.
  return [0, 1, 2, 3].map((k) => {
    let m = 0;
    for (let x = k * M + 8; x < (k + 1) * M - 8; x++)
      if (r.value.casas.some(({ vertices: v }) => v.some(([a, b], i) => { const [c, d] = v[(i + 1) % v.length]; return x >= Math.min(a, c) && x < Math.max(a, c) && Math.max(b, d) < W / 2 + 5.2 && Math.min(b, d) > 0; }))) m++;
    return m;
  });
};

test("una cuadra céntrica no pierde su frente porque la calle venga partida en los cruces", () => {
  const corrida = avenida(false),
    partida = avenida(true);
  assert.ok(corrida[2] > 60, `de corrido se cierra: ${corrida}`);
  partida.forEach((m, k) => assert.ok(m >= corrida[k] - 12, `cuadra ${k}: ${m} m partida, ${corrida[k]} m de corrido`));
});

test("a la cuadra casi toda sobre la línea se le pide menos construido alrededor (Trelew); a la de jardín, no", () => {
  const f = (z) => fila(z, 3.5).map(([a, b, c, d, h], k) => [a, b, k === 3 ? c - 6 : c, b + 8, h]);
  assert.ok(cuadra(f(6.8), { resto: 3.5, hasta: 100 }) > 90, "se tapa el hueco de 6 m");
  assert.equal(cuadra(f(11), { resto: 3.5, hasta: 100 }), 0);
});

test("la plaza de enfrente no cuenta como terreno vacío (Colón, Mar del Plata); la cancha del mismo lado, sí", () => {
  const f = fila(6.8, 3.5).map(([a, b, c, d, h], k) => [a, b, k === 3 ? c - 6 : c, b + 8, h]),
    con = (uso) => cuadra(f, { o: { uso }, resto: 3.5, hasta: 70 });
  assert.ok(con((x, z) => (z < -6 ? "libre" : null)) > 90);
  assert.ok(con((x, z) => (z > 50 ? "libre" : null)) < 80);
  assert.ok(con(() => null) < 80);
});

test("la cuadra vacía de una avenida llena es un lote: la calle no alcanza para cerrarla", () => {
  const m = avenida(true, true);
  assert.equal(m[2], 0);
  assert.ok(m[0] > 60 && m[1] > 60 && m[3] > 60, `${m}`);
});

test("la calle se arma con los tramos que siguen derecho en un cruce, y nada más", () => {
  const v = (...q) => [...q, W, "minor"],
    a = v(0, 0, 100, 0),
    b = v(200, 0.3, 100, 0), // la siguiente, dibujada al revés: es otra mano, no se junta
    c = v(100, 0, 200, 0),
    d = v(200, 0, 270, 70), // dobla
    n = v(100, 0, 100, 80),
    s = v(100, -80, 100, 0),
    e = v(200, 0, 200, 80),
    f = v(200, -80, 200, 0),
    de = deCorrido([a, b, c, d, n, s, e, f]);
  assert.equal(de.get(c), a);
  assert.equal(de.get(b), b);
  assert.equal(de.get(d), d);

  assert.equal(de.get(n), de.get(s));
  assert.equal(de.size, 8);
  // Sin cruce (dos brazos) no hay nada que juntar: ahí la calle ya cambiaba de tramo antes.
  assert.equal(deCorrido([a, c]).get(c), c);
});

test("la casa de una esquina en ángulo que corren dos calles no vuelve a quedar encima de la calzada", () => {
  // Trelew, -43.25298, -65.31125, reducido a lo que hace falta: la primera calle la sacaba de la calzada, la segunda la metía en la vereda y se
  // deshacían las dos.
  const vias = [[-200.83,353.54,-152.12,464.45,7,"minor"], [-261.29,512.73,-207.36,488.81,7.6,"tertiary"], [-207.36,488.81,-158.21,599.73,7.6,"tertiary"], [-207.36,488.81,-152.12,464.45,7.6,"tertiary"], [-229.54,439.22,-207.36,488.81,7.6,"tertiary"]],
    plantas = [
      [[-240.85, 494.47], [-249.11, 474.89], [-239.98, 470.98], [-231.71, 490.12]],
      [[-236.5, 479.24], [-225.19, 474.02], [-221.71, 481.42], [-223.02, 486.2], [-231.71, 490.12]],
      [[-193.44, 495.77], [-180.39, 490.12], [-181.69, 487.07], [-174.73, 484.03], [-157.77, 522.74], [-161.69, 524.48], [-145.67, 560.41], [-161.7, 567.5]],
      [[-157.77, 522.74], [-169.95, 494.47], [-145.16, 483.59], [-132.54, 511.43]],
      [[-114.27, 497.51], [-98.18, 490.55], [-95.57, 497.08], [-98.62, 498.38], [-95.57, 505.77], [-92.53, 504.47], [-87.74, 515.34], [-107.75, 524.04], [-112.1, 513.6], [-104.7, 510.12], [-108.18, 502.29], [-111.66, 504.03]],
      [[-191.26, 471.85], [-199.53, 475.76], [-203.88, 474.46], [-208.23, 463.58], [-196.92, 458.8]],
      [[-196.92, 458.8], [-175.6, 448.79], [-169.51, 462.28], [-191.26, 471.85]],
      [[-175.6, 448.79], [-165.8, 444.48], [-160.17, 457.3], [-160.38, 457.93], [-169.51, 462.28]],
      [[-198.66, 429.66], [-192.13, 427.05], [-188.22, 435.75], [-215.19, 447.92], [-219.54, 438.79]],
      [[-192.13, 427.05], [-176.46, 420.21], [-172.63, 428.95], [-188.22, 435.75]],
      [[-163.96, 426.3], [-151.25, 420.52], [-147.77, 428.79], [-151.68, 430.09], [-142.55, 450.1], [-151.73, 454.14]],
      [[-165.8, 444.48], [-186.48, 453.58], [-193, 438.35], [-172.61, 428.98]],
      [[-151.68, 430.09], [-140.81, 425.74], [-132.11, 445.31], [-142.55, 450.1]],
      [[-159.08, 380.07], [-163.43, 370.5], [-143.42, 361.37], [-139.07, 371.81]],
      [[-180, 389.77], [-139.07, 371.81], [-134.72, 380.94], [-176.16, 398.52]],
      [[-172.56, 374.42], [-181.26, 355.28], [-166.03, 348.75], [-157.34, 367.46]],
      [[-184.54, 379.43], [-163.43, 370.5], [-159.08, 380.07], [-180.02, 389.74]],
      [[-189.16, 368.92], [-184.74, 367.02], [-179.95, 377.46], [-184.55, 379.43]],
      [[-190.07, 389.23], [-197.35, 392.68], [-199.96, 386.16], [-214.32, 392.25], [-218.23, 383.55], [-196.74, 374.04]],
      [[-152.46, 398.96], [-148.2, 407.91], [-168.18, 416.7], [-172.16, 407.63]],
      [[-176.47, 420.2], [-198.66, 429.66], [-203.01, 419.65], [-180.92, 410.07]],
      [[-202.14, 410.08], [-204.75, 403.99], [-186.96, 396.31], [-184.36, 402.23]],
      [[-226.58, 420.77], [-242.15, 386.16], [-241.28, 382.24], [-222.58, 373.98], [-214.32, 392.25], [-210.4, 390.94], [-202.23, 409.87]],
      [[-215.19, 447.92], [-193, 438.35], [-188.65, 448.36], [-210.84, 457.93]],
      [[-210.84, 457.93], [-188.65, 448.36], [-186.48, 453.58], [-208.23, 463.58]],
      [[-225.19, 474.02], [-236.5, 479.24], [-239.98, 470.98], [-228.67, 466.19]],
      [[-233.02, 456.62], [-261.73, 468.8], [-266.08, 458.8], [-237.37, 446.18]],
      [[-253.46, 465.32], [-233.02, 456.62], [-228.67, 466.19], [-249.11, 474.89]],
      [[-249.11, 474.89], [-240.85, 494.47], [-253.9, 500.12], [-262.16, 480.55]],
    ],
    calle = (x, z, pad = 0, ig) => vias.find((r) => r !== ig && distancia(x, z, r) < r[4] / 2 + pad),
    medio = (v, k) => v.reduce((s, p) => s + p[k], 0) / v.length,
    casas = plantas.map((vertices) => ({ vertices, x: medio(vertices, 0), z: medio(vertices, 1), h: 6 })),
    esquina = casas.find((h) => Math.hypot(h.x + 166.3, h.z - 454.1) < 4);
  esquina.osm = true;
  const g = cerrarFrentes(casas, vias, { calle });
  let r;
  do r = g.next();
  while (!r.done);
  const v = r.value.casas.find((h) => h.osm).vertices;
  for (let k = 0; k < v.length; k++)
    for (let t = 0; t < 1; t += 0.05) {
      const [a, b] = v[k], [c, d] = v[(k + 1) % v.length];
      assert.ok(!calle(a + (c - a) * t, b + (d - b) * t, 2.35), `pared ${k} a menos de 2,35 m del cordón`);
    }
  assert.ok(r.value.casas.every((h) => !("previas" in h)), "no quedan copias guardadas");
});

// Una calle sola de 100 m con lo que se le ponga del lado de abajo (z > 0) y manzanas alrededor. Devuelve los metros cerrados de ese lado.
const cuadra = (frente, { o = {}, calle: extra = {}, mover = [0, 0], resto = 6, hasta = 160 } = {}) => {
  const [mx, mz] = mover,
    via = Object.assign([mx, mz, M + mx, mz, W, "minor"], extra),
    casas = frente.map(([a, b, c, d, h = 6]) => caja(a + mx, b + mz, c + mx, d + mz, h));
  for (let x = -60; x < hasta; x += 30) casas.push(caja(x + mx, 45 + mz, x + 29 + mx, 95 + mz, resto), caja(x + mx, -90 + mz, x + 29 + mx, -30 + mz, resto));
  const g = cerrarFrentes(casas, [via], { calle: (x, z, pad = 0, ig) => (via !== ig && distancia(x, z, via) < W / 2 + pad ? via : null), ...o });
  let r;
  do r = g.next();
  while (!r.done);
  let m = 0;
  for (let x = 2; x < M - 2; x++)
    if (r.value.casas.some(({ vertices: v }) => v.some(([a, b], i) => { const [c, d] = v[(i + 1) % v.length]; return x + mx >= Math.min(a, c) && x + mx < Math.max(a, c) && Math.max(b, d) - mz < W / 2 + 5.2 && Math.min(b, d) - mz > 0; }))) m++;
  return m;
};
// Edificios de ocho pisos cada 14 m, con la pared a `z` del eje.
const fila = (z, h, hasta = 98) => Array.from({ length: 7 }, (_, k) => [2 + k * 14, z, 15.8 + k * 14, z + 18, h]).filter((q) => q[2] <= hasta);

test("una cuadra de edificios que el satélite dibujó corridos se cierra; una de chalets con jardín, no", () => {
  assert.ok(cuadra(fila(11, 16)) > 70, "edificios de cinco pisos a 7 m del cordón");
  assert.equal(cuadra(fila(11, 4), { resto: 4 }), 0, "casas bajas a 7 m: es el jardín");
});

test("con pocos edificios, pero sobre la línea, se cierra lo que los árboles taparon; un lote vacío queda", () => {
  assert.ok(cuadra([[2, 7, 30, 30, 12]]) > 60, "calle Chile, Mendoza");
  assert.ok(cuadra([[2, 7, 8, 30, 12]]) < 15, "con el 6 % construido es un lote");
});

test("la plaza que empieza a 11 m del cordón es plaza y no se cierra; un colegio a esa distancia, sí", () => {
  const uso = (que) => ({ o: { uso: (x, z) => (z > W / 2 + 11 && z < 60 ? que : null) } });
  assert.equal(cuadra([[2, 7, 40, 14, 12]], uso("libre")) > 40, false);
  assert.ok(cuadra([[2, 7, 40, 14, 12]], uso("predio")) > 60);
});

test("la calle apenas emparejada (lisa) se cierra; la que sube a un puente, no", () => {
  const f = fila(7, 6).filter((_, k) => k !== 3);
  assert.ok(cuadra(f, { calle: { start: 1e-6, end: 1e-6, lisa: true } }) > 80);
  assert.equal(cuadra(f, { calle: { start: 3, end: 1e-6 } }), cuadra(f, { calle: { bridge: true } }));
});

test("la misma cuadra sale igual se cargue donde se cargue, y al lado del borde de la tesela también se cierra", () => {
  const f = fila(9.5, 9).filter((_, k) => k % 3 !== 1),
    a = cuadra(f, { o: { origen: [-200, -200] } });
  for (const m of [[13, 29], [-31, 7], [777, -1234]]) assert.equal(cuadra(f, { mover: m, o: { origen: [m[0] - 200, m[1] - 200] } }), a);
  // La tesela termina en x = 104: lo que hay más allá no se sabe, no es que esté vacío.
  const g = fila(7, 6).filter((_, k) => k % 3 !== 1);
  assert.ok(cuadra(g, { o: { origen: [-200, -200], adentro: (x) => x < 104 }, resto: 6, hasta: 80 }) > 90);
});
