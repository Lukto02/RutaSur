// La línea de tiempo del taller: se entre como se entre, se saltee cuando se saltee, termina siempre en un estado válido.
import test from "node:test";
import assert from "node:assert/strict";
import { Workshop } from "./taller-lote.js";
import { contact } from "../fisica/collide.js";
import { Escena, Taller, Orbita, Camino, andar, curva, planEntrada, planSalida, pasar, vuelta, SECTORES, SECTOR, GESTO_DE, LUGAR, FRENTE, SUBE } from "./garage-escena.js";
import { PARTS, SLIDERS } from "./tune.js";
import { CLAVES } from "./estetica.js";

const taller = new Workshop(50, 80, 0.7);
taller.puerta = 1;
const AUTOS = { gol: [3.89, 1.42], hilux: [5.33, 1.54], furgon: [4.2, 1.47], p504: [4.8, 1.42] };
const libreDe = ([len, track]) => (u, v, h) => {
  const [x, z] = taller.point(u, v),
    cerca = [];
  taller.obstacles(x, z, len / 2 + 1.5, cerca);
  return !cerca.some((o) => contact({ x, z, h: h + taller.angle }, o, { A: len / 2, W: track / 2 + 0.15, rr: 0.3 }));
};
// Calle al frente, a 2,6 m del lote, de 8 m, a lo ancho.
const calle = (mano = 0, w = 8) => () => ({ a: [-40, 13.1 + w / 2], b: [40, 13.1 + w / 2], w, mano, nivel: true });
const cerca = (a, b, e = 1e-6) => Math.abs(a - b) < e;

test("los recorridos se miden por lo andado y el movimiento no salta", () => {
  const c = new Camino(curva({ u: 2, v: 9, h: -0.4 }, { u: -3.75, v: 3, h: 0 }));
  assert.ok(c.L > 8 && c.L < 14);
  assert.ok(Math.abs(vuelta(c.pose(c.L).h)) < 0.2, "rumbo " + c.pose(c.L).h);
  for (const [v0, v1] of [[0, 0], [5, 0], [0, 4.2]]) {
    let antes = 0;
    for (let t = 0; t <= 3; t += 0.01) {
      const [s, v] = andar(t, 11, v0, v1, 3);
      assert.ok(s >= antes - 1e-9 && s - antes < 0.12 && v >= 0, `${v0} ${v1} ${t}`);
      antes = s;
    }
    assert.ok(cerca(andar(3, 11, v0, v1, 3)[0], 11), "llega");
    assert.ok(cerca(andar(0, 11, v0, v1, 3)[1], v0));
  }
});

test("de frente entra manejando; de costado, al revés o ya adentro, con un corte; nunca toca el galpón", () => {
  for (const [n, medidas] of Object.entries(AUTOS)) {
    const libre = libreDe(medidas),
      len = medidas[0];
    const casos = [
      [{ u: -3.75, v: 7, h: 0 }, "sigue"], [{ u: -2.6, v: 9, h: -0.2, vel: 6.8 }, "sigue"], [{ u: 3, v: 6, h: -1.4 }, "corte"],
      [{ u: -3.75, v: 6, h: Math.PI }, "corte"], [{ u: -3.75, v: -4, h: 0 }, "corte"], [{ u: 7, v: 2, h: 0.3 }, "corte"],
    ];
    for (const [auto, modo] of casos)
      for (const puerta of [0, 1]) {
        const p = planEntrada({ ...auto, len, puerta }, libre);
        assert.equal(p.modo, modo, n + " " + JSON.stringify(auto));
        assert.ok(p.fin > 2 && p.fin < 4.6, n + " dura " + p.fin);
        for (let s = 0; s <= p.camino.L; s += 0.2) {
          const q = p.camino.pose(s);
          assert.ok(libre(q.u, q.v, q.h), `${n} ${modo} toca en ${s}`);
        }
      }
  }
});

test("el auto no pasa por la persiana cerrada, ni al entrar ni al salir", () => {
  for (const [len, track] of Object.values(AUTOS))
    for (const puerta of [0, 0.4, 1])
      for (const v of [5.5, 7, 9]) {
        const e = new Escena(),
          tapa = () => {
            // Con la persiana a menos de la mitad, el auto entero de un lado.
            if (e.puerta < 0.5) assert.ok(e.auto.v - len / 2 > 0.35 || e.auto.v + len / 2 < 0.3, `persiana ${e.puerta.toFixed(2)} con el auto en ${e.auto.v.toFixed(2)}`);
          };
        e.entrar({ u: -3.75, v, h: 0, len, puerta }, libreDe([len, track]));
        for (let k = 0; k < 400 && e.fase === "entrando"; k++) e.step(1 / 60, { len }), e.fase === "entrando" && tapa();
        assert.equal(e.fase, "adentro");
        assert.equal(e.puerta, 0);
        e.salir(planSalida({ len, calle: calle(), libre: libreDe([len, track]) }));
        while (e.fase === "saliendo") tapa(), e.step(1 / 60, { len });
        assert.equal(e.puerta, 1);
      }
});

test("sale a su mano: a la derecha en doble mano, con la flecha en mano única", () => {
  for (const medidas of Object.values(AUTOS)) {
    const libre = libreDe(medidas),
      salida = (c, mas) => planSalida({ len: medidas[0], calle: c, libre, ...mas }),
      fin = (p) => p.camino.pose(p.camino.L);
    const doble = salida(calle());
    assert.equal(doble.donde, "calle");
    // Hacia -u y en la mitad de este lado.
    assert.ok(Math.sin(fin(doble).h) < -0.99 && fin(doble).u < -12 && fin(doble).v < 17.1, JSON.stringify(fin(doble)));
    const ida = salida(calle(1)), vuelta_ = salida(calle(-1));
    assert.ok(Math.sin(fin(ida).h) > 0.99, "mano hacia +u");
    assert.ok(Math.sin(fin(vuelta_).h) < -0.99, "mano hacia -u");
    for (const p of [doble, ida, vuelta_]) for (let s = 0; s <= p.camino.L; s += 0.2) assert.ok(libre(...Object.values(p.camino.pose(s)).slice(0, 3)), "toca en " + s);
    // Sin calle, a otro nivel, tapada o con tránsito encima: en la entrada, mirando a la calle y parado.
    for (const p of [salida(() => null), salida(() => ({ ...calle()(), nivel: false })), salida(calle(), { libre: (u, v, h) => v < 9 && libre(u, v, h) }), salida(calle(), { transito: () => false })]) {
      assert.equal(p.donde, "frente");
      const q = fin(p);
      assert.ok(cerca(q.u, FRENTE.u, 0.01) && cerca(q.v, FRENTE.v, 0.01) && Math.abs(vuelta(q.h - Math.PI)) < 0.01 && p.v1 === 0);
      assert.ok(libre(q.u, q.v, q.h));
    }
  }
});

test("salteando en cualquier momento se termina igual que mirándola entera", () => {
  const correr = (saltoA, saltoB, dt) => {
    const e = new Escena(),
      dichos = [];
    e.entrar({ u: -3, v: 8, h: 0.1, vel: 2, len: 4.4, puerta: 0.3 }, () => true);
    for (let t = 0; e.fase === "entrando"; t += dt) {
      if (t >= saltoA) e.saltear();
      dichos.push(...e.step(dt, { len: 4.4 }));
      assert.ok(t < 8);
    }
    const adentro = [e.fase, e.puerta, e.auto.u, e.auto.v, e.auto.h, e.auto.vel];
    assert.ok(e.plano().peso === 1);
    e.salir(planSalida({ calle: calle(), libre: () => true }));
    for (let t = 0; e.fase === "saliendo"; t += dt) {
      if (t >= saltoB) e.saltear();
      dichos.push(...e.step(dt, { len: 4.4 }));
      assert.ok(t < 9);
    }
    // Una sola vez cada final, y ninguno de más.
    for (const x of ["panel", "listo"]) assert.equal(dichos.filter((y) => y === x).length, 1, x);
    assert.equal(e.plano(), null);
    return JSON.stringify([adentro, e.puerta, e.auto]);
  };
  const entera = correr(99, 99, 1 / 60);
  for (const dt of [1 / 144, 1 / 60, 0.09]) for (const a of [0, 0.01, 0.5, 1.3, 2.2, 2.9, 3.4, 99]) for (const b of [0, 0.3, 1, 2.6, 4, 99]) assert.equal(correr(a, b, dt), entera, `${dt} ${a} ${b}`);
});

test("lo que no corresponde no hace nada", () => {
  const e = new Escena();
  e.saltear();
  assert.deepEqual(e.step(0.1, {}), []);
  assert.equal(e.salir(planSalida({})), null);
  assert.equal(e.fase, "nada");
  e.entrar({ u: -3.75, v: 7, h: 0 });
  assert.equal(e.entrar({ u: -3.75, v: 7, h: 0 }), null, "ya está entrando");
  assert.equal(e.salir(planSalida({})), null, "todavía no llegó");
  e.cancelar();
  assert.equal(e.fase, "nada");
  assert.equal(e.plano(), null);
  assert.ok(e.entrar({ u: -3.75, v: 7, h: 0 }), "se puede volver a entrar");
  // En pausa (pestaña de atrás) no avanza.
  const t = e.t;
  e.step(0, {});
  assert.equal(e.t, t);
});

test("la cámara de adentro no atraviesa paredes, banco ni persiana, ni salta de un sector a otro", () => {
  const o = new Orbita();
  let antes = null;
  for (const s of [...Object.keys(SECTORES), "general"]) {
    o.ir(s);
    for (let k = 0; k < 240; k++) {
      o.step(1 / 60, { len: 5.3, sube: k % 2 ? 0 : 0.001 });
      const { pos, fov } = o.plano(LUGAR, { len: 5.3 });
      assert.ok(pos[0] > -6.6 && pos[0] < 7 && pos[2] > -8.3 && pos[2] < 0 && pos[1] > 0.4 && pos[1] < 3.4, s + " " + pos);
      assert.ok(fov > 30 && fov < 75);
      if (antes) assert.ok(Math.hypot(...pos.map((x, i) => x - antes[i])) < 0.2, "salta en " + s);
      antes = pos;
    }
  }
  // Arrastrando a cualquier lado tampoco.
  for (let g = -7; g < 7; g += 0.1) {
    const { pos } = o.plano(LUGAR, { len: 4.4, gira: g });
    assert.ok(pos[0] > -6.6 && pos[2] > -8.3 && pos[2] < 0);
  }
  for (const k of [...Object.keys(PARTS), ...Object.keys(SLIDERS), "pintura", "armado", "juego", ...CLAVES]) assert.ok(SECTORES[SECTOR[k]], "sin sector: " + k);
});

test("cada mejora tiene su gesto y el auto vuelve a su lugar", () => {
  for (const c of CLAVES) assert.ok(GESTO_DE[c], "sin gesto: " + c);
  for (const k of [...Object.keys(PARTS), ...Object.keys(SLIDERS), "pintura", "armado", "saca", ...new Set(Object.values(GESTO_DE))]) {
    const t = new Taller();
    t.hacer(k);
    assert.ok(t.gesto, "sin gesto: " + k);
    let q, sube = 0;
    const fx = [];
    for (let i = 0; i < 360; i++) (q = t.step(1 / 60)), fx.push(...q.eventos), (sube = Math.max(sube, q.elev));
    assert.ok(fx.length && sube < SUBE + 0.02, k);
    assert.ok(Math.abs(q.elev) + Math.abs(q.alto) + Math.abs(q.cab) + Math.abs(q.rol) < 1e-3, k + " " + JSON.stringify(q));
    assert.ok([...q.afuera, ...q.giro, ...q.baja, ...q.rueda].every((x) => x === 0) && q.dobla === 0 && q.vuela === 0);
    // Lo nuevo se pone una vez, y con las ruedas lejos de la maza.
    const n = fx.filter((x) => x === "cambia").length;
    assert.equal(n, ["pintura", "armado", "vinilo", "film", "neon"].includes(k) || PARTS[k] || SLIDERS[k] ? 0 : 1, k);
  }
});

test("la llanta se cambia con la rueda afuera, y la rueda nunca pasa por el piso ni pega un salto", () => {
  const t = new Taller();
  t.hacer("llanta");
  let antes = null;
  for (let i = 0; i < 200; i++) {
    const q = t.step(1 / 60);
    if (q.eventos.includes("cambia")) for (let k = 0; k < 4; k++) assert.ok(q.afuera[k] > 0.4 && q.rueda[k] > 1.8, `${k}: ${q.afuera[k]} ${q.rueda[k]}`);
    for (let k = 0; k < 4; k++) {
      assert.ok(q.elev + q.baja[k] > -0.02 && !(q.rueda[k] > 0.02 && q.afuera[k] < 0.3), "roza la chapa o el piso");
      if (antes) for (const c of ["afuera", "baja", "rueda"]) assert.ok(Math.abs(q[c][k] - antes[c][k]) < 0.2, c);
    }
    antes = q;
  }
  // Salteado a la mitad, queda todo en su lugar.
  t.hacer("llanta");
  for (let i = 0; i < 70; i++) t.step(1 / 60, { ride: -0.05 });
  assert.ok(t.terminar(-0.05) && !t.terminar(-0.05));
  const q = t.step(1 / 60, { ride: -0.05 });
  assert.ok(q.elev === 0 && Math.abs(q.alto + 0.05) < 1e-6 && q.afuera.every((x) => x === 0));
});

test("la altura de la suspensión llega a la nueva rebotando y da lo mismo a 30 que a 144 cuadros", () => {
  const llegar = (hz) => {
    const t = new Taller();
    let max = 0;
    for (let i = 0; i < hz * 0.3; i++) max = Math.max(max, t.step(1 / hz, { ride: 0.05 }).alto);
    const medio = t.alto.x;
    for (let i = 0; i < hz * 3; i++) max = Math.max(max, t.step(1 / hz, { ride: 0.05 }).alto);
    return [medio, max, t.alto.x];
  };
  const a = llegar(30), b = llegar(144);
  assert.ok(a[1] > 0.0515 && a[1] < 0.08, "rebota: " + a);
  assert.ok(cerca(a[2], 0.05, 1e-3) && cerca(a[0], b[0], 0.004), a + " / " + b);
});

test("de un plano a la cámara del juego nunca por adentro del auto", () => {
  for (const x of [-6, 6, 0.1]) {
    const A = { pos: [x, 1, 6], mira: [0, 1, 0], fov: 48 }, B = { pos: [0, 2, -6], mira: [0, 1, 6], fov: 60 };
    for (let k = 0; k <= 1; k += 0.05) {
      const { pos } = pasar([0, 0, 0], A, B, k);
      assert.ok(Math.hypot(pos[0], pos[2]) > 2.5);
    }
    assert.ok(pasar([0, 0, 0], A, B, 1).pos.every((v, i) => cerca(v, B.pos[i])));
  }
});
