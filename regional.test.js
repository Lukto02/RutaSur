import { test } from "node:test";
import assert from "node:assert/strict";
import { regional, mixAt, enCABA, houseStyle, houseLook, planes, ESTILOS, mixColor, chaletRoof, lookFor, paintKind, tintFor, MEDIO } from "./regional.js";

const CIUDADES = {
  palermo: [-34.5885, -58.4245, "capital"],
  caballito: [-34.6185, -58.44, "capital"],
  moron: [-34.65, -58.62, "conurbano"],
  mardelplata: [-38.0, -57.55, "costa"],
  mendoza: [-32.8895, -68.844, "cuyo"],
  salta: [-24.788, -65.411, "noa"],
  tucuman: [-26.83, -65.205, "noa"],
  tilcara: [-23.577, -65.396, "quebrada"],
  corrientes: [-27.468, -58.834, "nea"],
  posadas: [-27.368, -55.896, "misiones"],
  comodoro: [-45.865, -67.481, "patagonia"],
  bariloche: [-41.1335, -71.305, "andino"],
  areco: [-34.246, -59.472, "pampeano"],
  rosario: [-32.947, -60.639, "rosario"],
  cordoba: [-31.417, -64.188, "cordoba"],
  santafe: [-31.635, -60.7, "litoral"],
};

test("cada ciudad tiene su estilo principal", () => {
  for (const [name, [lat, lon, style]] of Object.entries(CIUDADES)) assert.equal(regional(lat, lon).main, style, name);
});

test("las mezclas suman 1 y sólo nombran estilos que existen", () => {
  for (let lat = -55; lat <= -22; lat += 0.73)
    for (let lon = -73; lon <= -54; lon += 0.61) {
      const mix = mixAt(lat, lon);
      const sum = mix.reduce((s, [, w]) => s + w, 0);
      assert.ok(Math.abs(sum - 1) < 1e-9, `${lat} ${lon}: ${sum}`);
      for (const [k] of mix) assert.ok(ESTILOS[k], k);
    }
});

test("transición suave: sin saltos grandes entre puntos a 100 m", () => {
  // Una línea que sale de la Capital por Rivadavia y otra que sale de Mar del Plata hacia el campo.
  for (const [la0, lo0, dla, dlo] of [
    [-34.63, -58.45, -0.0003, -0.0009],
    [-38.0, -57.55, 0.0006, -0.0006],
  ]) {
    let prev = null;
    for (let k = 0; k < 400; k++) {
      const m = Object.fromEntries(mixAt(la0 + dla * k, lo0 + dlo * k));
      if (prev) {
        const keys = new Set([...Object.keys(m), ...Object.keys(prev)]);
        let jump = 0;
        for (const key of keys) jump = Math.max(jump, Math.abs((m[key] || 0) - (prev[key] || 0)));
        assert.ok(jump < 0.12, `salto ${jump} en ${k}`);
      }
      prev = m;
    }
  }
});

test("Capital: chapas negras adentro, azules en el conurbano", () => {
  assert.ok(enCABA(-34.5885, -58.4245));
  assert.ok(enCABA(-34.6037, -58.3816));
  assert.ok(!enCABA(-34.65, -58.62)); // Morón
  assert.ok(!enCABA(-34.52, -58.49)); // Olivos
  assert.equal(regional(-34.6185, -58.44).chapa, "caba");
  assert.equal(regional(-34.65, -58.62).chapa, "azul");
});

test("Salta tiene cordón alto y Resistencia esculturas; Morón ninguna de las dos", () => {
  const salta = regional(-24.788, -65.411).calle;
  const moron = regional(-34.65, -58.62).calle;
  assert.ok(salta.cordon > 0.24, `${salta.cordon}`);
  assert.ok(salta.cordon <= 0.28);
  assert.ok(moron.cordon < 0.17);
  assert.ok(regional(-27.451, -58.987).calle.esculturas > 0.3);
  assert.equal(moron.esculturas, 0);
});

test("la vereda cae en la rama de vereda del shader de calles", () => {
  // roadMat: vereda si r > 0.2 y r < b × 1.4 (lineal).
  const lin = (c) => Math.pow(c / 255, 2.2);
  for (const [lat, lon] of Object.values(CIUDADES)) {
    const v = regional(lat, lon).calle.vereda;
    const r = lin((v >> 16) & 255),
      b = lin(v & 255);
    assert.ok(r > 0.2 && r < b * 1.4, v.toString(16));
  }
});

test("determinista y con la proporción de la mezcla", () => {
  const borde = regional(-34.73, -58.62); // conurbano con un poco de Capital, o al revés
  assert.deepEqual(regional(-34.73, -58.62), borde);
  const reg = regional(-38.0, -57.55);
  const count = {};
  for (let s = 0; s < 4000; s++) {
    const st = houseStyle(reg, s * 7919 + 13);
    count[st] = (count[st] || 0) + 1;
    assert.equal(houseStyle(reg, s * 7919 + 13), st);
  }
  assert.ok(count.costa > 3900);
  // Las casas de Mar del Plata: la mayoría con piedra (toda o en zócalo y esquinas), casi todas
  // chalets con techo inclinado.
  let piedra = 0,
    inclinado = 0,
    chalet = 0;
  for (let s = 0; s < 2000; s++) {
    const look = houseLook("costa", s * 104729 + 7, { floors: 1, area: 120 });
    if (look.material === "piedra" || look.material === "mixta") piedra++;
    if (look.pitched) inclinado++;
    if (look.chalet) (chalet++, assert.ok(look.pitched));
  }
  assert.ok(piedra > 1150 && piedra < 1650, `${piedra}`);
  assert.ok(inclinado > 1600, `${inclinado}`);
  assert.ok(chalet > 1450 && chalet < 1750, `${chalet}`);
  // Un chalet grande o un edificio no.
  assert.ok(!houseLook("costa", 5, { floors: 1, area: 400 }).chalet);
  // Los edificios no cambian de material.
  assert.equal(houseLook("costa", 5, { floors: 8, area: 500 }).material, null);
});

test("sin franja de pasto junto al cordón en el centro de Salta", () => {
  assert.equal(regional(-24.79, -65.409).calle.pasto, false);
  assert.equal(regional(-38.0, -57.55).calle.pasto, true);
  assert.equal(regional(-34.35, -58.79).calle.pasto, true); // Escobar
});

test("color medido de piedra o ladrillo: la franja de ese material teñida", () => {
  assert.equal(paintKind([168, 84, 62]), "ladrillo");
  assert.equal(paintKind([190, 170, 135]), "piedra");
  assert.equal(paintKind([238, 234, 226]), null); // revoque blanco
  assert.equal(paintKind([120, 140, 170]), null); // pintada de celeste
  const casa = (paint) => ({ vertices: [[0, 0], [10, 0], [10, 12], [0, 12]], h: 3.5, paint });
  const mdp = regional(-38.0, -57.55);
  for (let s = 1; s < 40; s++) {
    const piedra = lookFor(mdp, s, casa([190, 170, 135]));
    assert.equal(piedra.material, "piedra");
    assert.equal(piedra.frontStrip, 1);
    assert.equal(lookFor(mdp, s, casa([168, 84, 62])).material, "ladrillo");
    assert.equal(lookFor(mdp, s, casa([238, 234, 226])).material, null);
  }
  // Un color medido cualquiera no rompe ninguna región (antes, italianizante con color medido tiraba).
  for (const [la, lo] of Object.values(CIUDADES))
    for (let s = 1; s < 60; s++)
      for (const p of [[223, 182, 153], [120, 140, 170], [168, 84, 62], [190, 170, 135]]) lookFor(regional(la, lo), s * 7919, casa(p));
  // En Salta no hay piedra Mar del Plata: un beige medido es revoque o colonial pintado de ese color.
  const salta = regional(-24.79, -65.409);
  for (let s = 1; s < 40; s++) {
    const m = lookFor(salta, s, casa([190, 170, 135])).material;
    assert.ok(m === null || m === "colonial", m);
  }
  // El tinte da el color medido sobre la franja (a medias) y no pasa de blanco.
  const t = tintFor([168, 84, 62], MEDIO.ladrillo);
  assert.ok(t <= 0xffffff && t >> 16 > 0xc0);
});

test("chalet: lo medido manda (una losa gris sigue siendo losa)", () => {
  assert.ok(chaletRoof(undefined));
  assert.ok(chaletRoof([-1, -1, -1, 0, 0]));
  assert.ok(chaletRoof([0.4, 0.4, 0.4, 1, 1])); // medido a dos aguas
  assert.ok(chaletRoof([0.55, 0.3, 0.25, 1, 0])); // medido plano pero rojo de teja
  assert.ok(!chaletRoof([0.6, 0.6, 0.58, 1, 0])); // losa gris
  // En la cordillera la chapa oscura medida plana va inclinada; la bóveda medida se respeta.
  assert.ok(chaletRoof([0.3, 0.3, 0.32, 1, 0], "andino"));
  assert.ok(!chaletRoof([0.3, 0.3, 0.32, 1, 0], "costa"));
  assert.ok(!chaletRoof([0.3, 0.3, 0.32, 1, 4], "andino"));
});

test("mezcla de colores en lineal", () => {
  assert.equal(mixColor([[0xffffff, 1]]), 0xffffff);
  assert.equal(mixColor([[0x000000, 1], [0xffffff, 1]]), 0xbcbcbc);
});

test("planes de vivienda: casas iguales en fila comparten semilla", () => {
  const casa = (x, z, w, d) => ({
    h: 3,
    vertices: [
      [x, z],
      [x + w, z],
      [x + w, z + d],
      [x, z + d],
    ],
  });
  const houses = [];
  for (let k = 0; k < 12; k++) houses.push(casa(k * 10, 0, 6, 9 + (k % 3) * 0.1));
  houses.push(casa(0, 40, 12, 14), casa(30, 40, 8, 20), casa(60, 40, 20, 10));
  assert.equal(planes(houses), 12);
  const plan = houses[0].plan;
  assert.ok(plan > 0);
  for (let k = 0; k < 12; k++) assert.equal(houses[k].plan, plan);
  for (let k = 12; k < 15; k++) assert.equal(houses[k].plan, undefined);
  // Pocas casas iguales no son un plan.
  const pocas = [];
  for (let k = 0; k < 5; k++) pocas.push(casa(k * 10, 0, 6, 9));
  assert.equal(planes(pocas), 0);
});

test("techos de teja: terracota apagada, la chapa roja de la Patagonia no", async () => {
  const T = await import("three");
  const { isTeja, tejaColor } = await import("./regional-piezas.js");
  const hsv = (c) => {
    const s = c.clone().convertLinearToSRGB(),
      mx = Math.max(s.r, s.g, s.b),
      mn = Math.min(s.r, s.g, s.b);
    return { s, sat: (mx - mn) / mx };
  };
  // Lo que el sombreador (tejado) reconoce como teja.
  const marca = (c) => {
    const { s, sat } = hsv(c);
    return s.r > 0.16 && s.r > s.g * 1.25 && s.r > s.b * 1.45 && sat <= 0.64;
  };
  // El naranja vivo de la foto (Los Troncos) y los colores de teja de los estilos.
  for (const hex of [0xf2703a, 0xd9622e, 0xa4492f, 0x9c4128, 0x7a3424, 0xb0532f, 0x5b3a2e, 0xad5435])
    for (const seed of [0, 7, 123, 4567]) {
      const c = new T.Color(hex);
      assert.ok(isTeja(c, "costa"), hex.toString(16));
      const t = tejaColor(c, seed);
      assert.ok(marca(t), `${hex.toString(16)} → ${t.getHexString(T.SRGBColorSpace)}`);
      assert.ok(hsv(t).s.r < 0.72, "apagada");
    }
  // Grises y chapa no son teja; la chapa roja de la Patagonia y Bariloche no la marca el sombreador.
  for (const hex of [0x8e9295, 0x675f58, 0x6e766c, 0xbac1c3]) assert.ok(!isTeja(new T.Color(hex), "costa"));
  assert.ok(!isTeja(new T.Color(0x9c3a2e), "patagonia"));
  assert.ok(!marca(new T.Color(0x9c3a2e)) && !marca(new T.Color(0x6b2f26)));
});

test("zaguán de la chorizo y molduras del frente de losa", async () => {
  const { regionalPieces, moldurasCerca } = await import("./regional-piezas.js");
  const caras = [];
  const chunk = { add: (p, col) => caras.push([p, col]) };
  const w = { a: 0, b: 0, c: 10, d: 0, len: 10, ox: 0, oz: 1, y: 0, h: 6.8, floors: 2, top: 6.8, pitch: 0, color: 0xd8cbb4, seed: 5, storefront: false, mirror: false };
  // Chorizo de revoque: zaguán (y la casa avisa a frontage.js), sin molduras.
  const chorizo = { frontStrip: 2 };
  regionalPieces(chunk, [], () => false, { frontStrip: 2, material: null }, { ...w, house: chorizo }, {});
  assert.ok(chorizo.zaguan && caras.length > 40 && caras.length < 90, String(caras.length));
  // Todo sobre la pared o hacia afuera (oz = 1), dentro del frente y del alto del piso.
  for (const [p] of caras)
    for (const [x, yy, z] of p) assert.ok(z >= -1e-9 && z < 0.3 && x > -0.5 && x < 10.5 && yy >= -1e-9 && yy <= 3.5, `${x} ${yy} ${z}`);
  // Colonial (Tucumán, Salta) y casa con techo inclinado: sin zaguán.
  for (const [look, extra] of [[{ material: "colonial" }, {}], [{ material: null }, { pitch: 1 }]]) {
    const casa = { frontStrip: 2 };
    regionalPieces(chunk, [], () => false, look, { ...w, ...extra, house: casa }, {});
    assert.ok(!casa.zaguan);
  }
  // Frente italianizante de dos pisos con molduras: cornisa, imposta y los marcos de arriba de cerca.
  caras.length = 0;
  const losa = { frontStrip: 1 };
  regionalPieces(chunk, [], () => false, { frontStrip: 1, material: "italiano", molduras: true }, { ...w, house: losa }, {});
  assert.ok(!losa.zaguan && losa.molduras?.length === 1 && caras.length >= 15);
  const cerca = [];
  moldurasCerca((p, col) => cerca.push(p), losa.molduras[0]);
  assert.equal(cerca.length, 3 * 8);
  for (const p of cerca) for (const [, yy] of p) assert.ok(yy > 3.4 && yy < 6.8);
});
