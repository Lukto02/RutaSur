import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { bocaMundo, bocasDe, Effects, KINDS } from "./effects.js";

const azar = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const nuevo = (s = 7) => new Effects(new T.Scene(), azar(s));
const LUZ = [1, 1, 1],
  AT = (e, i) => [0, 1, 2, 3].map((k) => e.geometry.attributes.at.array[4 * i + k]),
  forma = (e, i) => Math.floor(e.geometry.attributes.way.array[4 * i + 3]);

test("la llamarada espera a su estampido y mientras tanto va con el auto", () => {
  const e = nuevo(),
    v = 27.8;
  e.flame(1, 0, 0.3, 0, [0, 1], [0, -v], { azul: 0, espera: 0.05 });
  const lenguas = e.list.filter((o) => o.K === KINDS.lengua);
  assert.ok(lenguas.length >= 2);
  e.update(1 / 60, LUZ);
  assert.equal(e.destello.k, 0, "todavía no se prendió");
  assert.ok(![...Array(e.geometry.instanceCount).keys()].some((i) => forma(e, i) === 5));
  let t = 1 / 60,
    prende = null;
  for (let i = 0; i < 12 && prende === null; i++) ((e.update(1 / 60, LUZ)), (t += 1 / 60), e.destello.k > 0 && (prende = t));
  assert.ok(prende > 0.049 && prende < 0.09, `se prende a los 50 ms: ${prende}`);
  // El auto avanzó v·(t − un cuadro): la llama tiene que estar en la boca, no donde estaba al soltar.
  assert.ok(Math.abs(lenguas[0].z + v * (prende - 1 / 60)) < 0.03, `corrida ${lenguas[0].z}`);
});

test("en el cuadro en que nace, la llamarada está en la boca y no medio metro adelante", () => {
  const e = nuevo();
  e.flame(0.9, 0, 0.3, 0, [0, 1], [0, -27.8], { azul: 0 });
  e.update(1 / 60, LUZ);
  const i = [...Array(e.geometry.instanceCount).keys()].find((k) => forma(e, k) === 5);
  assert.ok(AT(e, i)[2] >= 0 && AT(e, i)[2] < 0.6, `z ${AT(e, i)[2]}`);
});

test("más fuerte, más larga y con más luz; bien quemada alumbra azul y rica, naranja", () => {
  const luz = (f, azul) => {
      let k = 0;
      for (let s = 1; s < 20; s++) {
        const e = nuevo(s);
        e.flame(f, 0, 0.3, 0, [0, 1], [0, 0], { azul });
        e.update(1 / 60, LUZ);
        k += e.list.filter((o) => o.boca).reduce((a, o) => Math.max(a, Math.hypot(...o.boca)), 0);
      }
      return k / 19;
    },
    color = (azul) => {
      const e = nuevo(),
        l = [3, 1, 2].map((intensity) => ({ intensity, position: new T.Vector3(), color: new T.Color() }));
      e.flame(1, 0, 0.3, 0, [0, 1], [0, 0], { azul });
      e.update(1 / 60, LUZ);
      const q = e.alumbra(l, 1);
      assert.equal(q, l[1], "pide prestada la que menos alumbra");
      return q.color;
    };
  assert.ok(luz(1, 0.1) > 2 * luz(0.35, 0.1));
  assert.ok(color(0).r > 4 * color(0).b && color(1).b > 4 * color(1).r);
});

test("la llamarada no alumbra de día ni después de apagarse", () => {
  const e = nuevo(),
    l = [{ intensity: 0.5, position: new T.Vector3(), color: new T.Color() }];
  e.flame(1, 0, 0.3, 0, [0, 1], [0, 0]);
  e.update(1 / 60, LUZ);
  assert.equal(e.alumbra(l, 0), null);
  assert.ok(e.alumbra(l, 1));
  for (let i = 0; i < 20; i++) e.update(1 / 60, LUZ);
  assert.equal(e.alumbra(l, 1), null);
  for (let i = 0; i < 300; i++) e.update(1 / 60, LUZ);
  assert.equal(e.list.length, 0);
});

test("el humo no se mete en el piso y se lo lleva el viento", () => {
  const e = nuevo();
  e.soplo = [6, 0];
  for (let i = 0; i < 40; i++) e.add("humo", 0, 0.12, 0, 0, 0, 0);
  const o = e.list[0];
  for (let i = 0; i < 60; i++) {
    e.update(1 / 60, LUZ);
    for (const q of e.list) assert.ok(q.y > q.piso);
  }
  assert.ok(o.y - o.piso > 0.38 * o.size, "se apoya: el bollo creció y su centro subió con él");
  assert.ok(o.x > 2 && o.x < 6, `a favor del viento: ${o.x}`);
});

test("la boca del escape gira con el auto, y cabecea con él", () => {
  const b = { x: 0.5, y: 0.3, z: 2, dir: [0, -0.1, 1] },
    giro = (h, cabeceo = 0) => new T.Quaternion().setFromEuler(new T.Euler(cabeceo, -h, 0, "YXZ")),
    cerca = (o, v) => ["x", "y", "z"].forEach((k, i) => assert.ok(Math.abs(o[k] - v[i]) < 1e-9, `${k} ${o[k]} ${v[i]}`));
  cerca(bocaMundo(b, 10, 1, 20, giro(0)), [10.5, 1.3, 22]);
  // Mirando al este: atrás es el oeste y la derecha, el sur.
  const q = bocaMundo(b, 10, 1, 20, giro(Math.PI / 2));
  cerca(q, [8, 1.3, 20.5]);
  assert.ok(q.dir[0] < -0.99);
  // De trompa 2 grados: la cola sube 7 cm.
  assert.ok(Math.abs(bocaMundo(b, 10, 1, 20, giro(0, -0.035)).y - 1.37) < 0.005);
});

test("el rastro de una chispa es lo que se corre en la imagen: la que va a la par de la cámara es un punto", () => {
  const e = nuevo(),
    largo = (v) => (e.clear(), e.add("chispa", 0, 1, 0, 0, 0, v), e.update(1 / 60, LUZ), Math.abs(e.geometry.attributes.way.array[2]));
  e.marcha = [0, -25];
  assert.equal(largo(-25), 0);
  assert.ok(largo(-15) > 0.1 && largo(-15) < 0.4);
});

test("las brasas: finas, desparejas, se enfrían de amarillo a rojo y algunas se apagan en el piso", () => {
  const cuantas = new Set(),
    largos = [];
  for (let s = 1; s < 40; s++) {
    const e = nuevo(s);
    e.flame(1, 0, 0.3, 0, [0, 1], [0, 0], { azul: 0 });
    const b = e.list.filter((o) => o.K === KINDS.brasa);
    cuantas.add(b.length);
    for (const o of b) (largos.push(o.rastro), assert.ok(o.size < 0.007));
  }
  assert.ok(cuantas.has(0) && cuantas.size >= 4, `cantidades ${[...cuantas]}`);
  for (let s = 1; s < 40; s++) {
    const e = nuevo(s);
    e.flame(1, 0, 0.3, 0, [0, 1], [0, 0], { azul: 0, espera: 0.05 });
    assert.ok(e.list.every((o) => o.t < 0), "nada se prende antes que el estampido");
  }
  largos.sort((a, b) => a - b);
  assert.ok(largos.at(-1) > 3 * largos[0], "a la misma velocidad, unas más largas que otras");
  const e = nuevo(),
    tono = () => e.geometry.attributes.tone.array;
  for (let i = 0; i < 60; i++) e.add("brasa", 0, 0.3, 0, 0, 0, 0, 0).life = 0.9;
  e.update(1 / 60, LUZ);
  const antes = tono()[1] / tono()[0];
  let viejas = 60;
  for (let i = 0; i < 30; i++) (e.update(1 / 60, LUZ), e.list.length && (viejas = Math.min(viejas, e.list.length)));
  assert.ok(tono()[1] / tono()[0] < 0.6 * antes, "más roja");
  assert.ok(viejas < 60 && viejas > 0, `se apagan algunas: quedan ${viejas}`);
});

test("el humo recién salido es tenue y nace a ras del piso", () => {
  const e = nuevo(),
    al = () => e.geometry.attributes.tone.array[3];
  e.add("humo", 0, 0.06, 0, 0, 0.2, 0, 0).life = 2;
  e.update(1 / 60, LUZ);
  for (let i = 0; i < 6; i++) e.update(1 / 60, LUZ);
  const joven = al();
  for (let i = 0; i < 28; i++) e.update(1 / 60, LUZ);
  assert.ok(joven < 0.35 * al(), `${joven} contra ${al()}`);
});

test("la llama de un rival sale de las bocas de su modelo, y si no se conocen, de la punta de atrás", () => {
  assert.equal(bocasDe("p208", 2).length, 2);
  assert.ok(bocasDe("r12", 2.1)[0].x < 0, "el del Renault 12, a la izquierda");
  assert.equal(bocasDe("ka", 1.8)[0].z, 1.82);
  assert.equal(bocasDe(null, 1.8).length, 1);
});
