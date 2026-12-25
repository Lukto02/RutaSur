// La caja en manos del que maneja (caja.js) sobre el auto de verdad (rigid.js).
import test from "node:test";
import assert from "node:assert/strict";
import { specFor, vehicle } from "./physics.js";
import { drive } from "./rigid.js";
import { mover, poner } from "./caja.js";

const plano = () => 0;
function auto(caja, modelo = "gol", v = 0) {
  const p = vehicle(0, 0, 0, false, specFor(modelo));
  p.caja = caja;
  p.vz = -v;
  return p;
}
const va = (p) => (Math.sin(p.h) * p.vx - Math.cos(p.h) * p.vz) * 3.6;
function corre(p, s, teclas, piso = plano, cada = null) {
  for (let t = 0; t < s; t += 1 / 120) {
    const k = typeof teclas === "function" ? teclas(t, p) : teclas;
    drive(p, k, 1 / 120, true, piso);
    if (cada?.(t, p)) return t;
  }
  return s;
}
// Uno que sabe: sube la marcha al llegar a `up`, y con embrague lo pisa, cambia y lo suelta sin levantar del todo el pie.
function pique(caja, modelo) {
  const p = auto(caja, modelo),
    C = p.spec;
  let pisa = 0;
  if (caja === "manual") corre(p, 0.3, { embrague: 1 }), poner(p, 1);
  const t = corre(
    p,
    40,
    () => {
      if (caja === "manual") {
        if (!pisa && p.rpm > C.up && p.gear < C.gears.length && p.motor.junto) pisa = 0.24;
        if (pisa) {
          pisa = Math.max(0, pisa - 1 / 120);
          if (p.embrague > 0.7 && !p.cambiada) (p.cambiada = true), assert.equal(mover(p, 1), null);
          return { embrague: 1, KeyW: pisa < 0.05 };
        }
        p.cambiada = false;
      } else if (caja && !(p.shift > 0) && p.rpm > C.up && p.gear < C.gears.length) mover(p, 1);
      return { KeyW: true };
    },
    plano,
    () => va(p) >= 100,
  );
  return { t, p };
}

test("sin pedirla, la automática es la de siempre", () => {
  const a = auto(undefined),
    b = auto("automatica");
  for (const p of [a, b]) corre(p, 9, (t) => ({ KeyW: t < 6, KeyS: t > 7, KeyD: t > 3 && t < 4 }));
  assert.equal(a.x, b.x);
  assert.equal(a.z, b.z);
  assert.equal(a.motor, undefined);
});

for (const modelo of ["gol", "r12", "corolla", "hilux", "p504"])
  test(`${modelo}: secuencial y con embrague hacen un 0 a 100 parecido al de la automática`, () => {
    const a = pique(undefined, modelo).t;
    for (const caja of ["secuencial", "manual"]) {
      const { t, p } = pique(caja, modelo);
      assert.ok(Math.abs(t - a) < a * 0.16, `${caja}: ${t.toFixed(1)} s contra ${a.toFixed(1)}`);
      assert.ok(!p.cajaDice?.length);
    }
  });

test("la secuencial no cambia sola y la S frena siempre: no entra marcha atrás", () => {
  const p = auto("secuencial");
  corre(p, 8, { KeyW: true });
  assert.equal(p.gear, 1);
  assert.ok(p.rpm > p.spec.cut - 500 && va(p) < 65, `${p.rpm.toFixed(0)} vueltas, ${va(p).toFixed(0)} km/h`);
  corre(p, 6, { KeyS: true });
  assert.ok(Math.abs(va(p)) < 0.5 && p.gear === 1);
  assert.equal(mover(p, -1), null);
  assert.equal(p.gear, -1);
  corre(p, 2, { KeyW: true });
  assert.ok(va(p) < -8, `${va(p).toFixed(1)}`);
});

test("no deja romper el motor ni poner marcha atrás andando", () => {
  const p = auto("secuencial", "gol", 33);
  p.gear = 5;
  corre(p, 0.2, {});
  assert.equal(poner(p, 1), "pasada");
  assert.equal(poner(p, -1), "andando");
  assert.equal(p.gear, 5);
  assert.equal(poner(p, 4), null);
});

test("con embrague: cambiar sin pisarlo rasca y no entra; pisado, entra", () => {
  const p = auto("manual", "gol", 12);
  p.gear = 2;
  corre(p, 1, { KeyW: true });
  assert.equal(mover(p, 1), "rasca");
  assert.equal(p.gear, 2);
  corre(p, 0.15, { embrague: 1 });
  assert.equal(mover(p, 1), null);
  corre(p, 1, { KeyW: true });
  assert.ok(p.motor.junto && p.gear === 3);
});

test("soltar el embrague parado y sin acelerar lo cala; con gas, sale; y vuelve a arrancar", () => {
  const p = auto("manual");
  corre(p, 0.4, { embrague: 1 });
  assert.equal(p.gear, 0, "aparece en punto muerto");
  assert.equal(poner(p, 1), null);
  corre(p, 1.5, {});
  assert.ok(p.motor.calado, "se cala");
  assert.deepEqual(p.cajaDice, ["calado"]);
  corre(p, 1.5, { KeyW: true });
  assert.ok(p.motor.calado && Math.abs(va(p)) < 1, "sin embrague no arranca");
  corre(p, 1, { KeyW: true, embrague: 1 });
  assert.ok(!p.motor.calado && p.rpm > 1500, `${p.rpm.toFixed(0)}`);
  corre(p, 3, { KeyW: true });
  assert.ok(!p.motor.calado && va(p) > 20, `${va(p).toFixed(0)} km/h`);
});

test("frenar hasta parar sin pisar el embrague lo cala; pisándolo, no", () => {
  for (const pisa of [0, 1]) {
    const p = auto("manual", "gol", 14);
    p.gear = 2;
    corre(p, 0.5, { KeyW: true });
    corre(p, 4, (t) => ({ KeyS: true, embrague: pisa && t > 0.4 ? 1 : 0 }));
    assert.ok(Math.abs(va(p)) < 0.5);
    assert.equal(p.motor.calado, !pisa);
  }
});

test("calado y cuesta abajo, soltando el embrague en segunda arranca empujado", () => {
  const baja = (x, z) => 0.12 * z;
  const p = auto("manual");
  p.gear = 2;
  p.motor = { w: 0, junto: false, calado: true, arranca: 0 };
  corre(p, 5, { embrague: 1 }, baja);
  assert.ok(va(p) > 12, `rueda solo: ${va(p).toFixed(0)}`);
  assert.ok(p.motor.calado);
  corre(p, 1.5, {}, baja);
  assert.ok(!p.motor.calado && p.rpm > 700, `${p.rpm.toFixed(0)}`);
});

test("en una subida, con el embrague pisado y sin freno se va para atrás; con el freno, no", () => {
  const sube = (x, z) => -0.1 * z;
  for (const freno of [false, true]) {
    const p = auto("manual");
    corre(p, 0.3, { embrague: 1, KeyS: true }, sube);
    poner(p, 1);
    corre(p, 2.5, { embrague: 1, KeyS: freno }, sube);
    freno ? assert.ok(Math.abs(va(p)) < 0.3) : assert.ok(va(p) < -4, `${va(p).toFixed(1)}`);
  }
});

test("en punto muerto el motor gira solo y el auto no se mueve", () => {
  const p = auto("manual");
  p.gear = 0;
  corre(p, 1, { KeyW: true });
  assert.ok(p.rpm > 4000 && Math.abs(va(p)) < 0.3);
  corre(p, 3, {});
  assert.ok(p.rpm > 700 && p.rpm < 1100, `${p.rpm.toFixed(0)}`);
  corre(p, 3, { KeyW: true });
  assert.ok(p.rpm < p.spec.cut + 300, "el corte");
});

test("con dt = 0 no cambia nada", () => {
  const p = auto("manual");
  corre(p, 1, { embrague: 1, KeyW: true });
  const a = JSON.stringify([p.motor, p.x, p.z, p.embrague]);
  drive(p, { embrague: 0, KeyW: true }, 0, true, plano);
  assert.equal(JSON.stringify([p.motor, p.x, p.z, p.embrague]), a);
});
