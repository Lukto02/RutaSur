// Pruebas del sonido sin navegador: la lógica de sound.js (piso, zona, voces del tránsito, rpm) y la
// síntesis de public/sonido/sintesis.js, que se hace sonar acá y se mide con una FFT: que el motor
// siga las rpm, que con carga suene más fuerte y más brillante, sin clipping ni clicks.
import test from "node:test";
import assert from "node:assert/strict";
import { encendido, piso, zona, voces, rpmTransito, cubiertas, oido, paredes } from "./sound.js";
import { readFileSync, statSync } from "node:fs";
import { Azar, Sintetizador } from "../../public/sonido/sintesis.js";
import { AUTOS, Estampido, Petardos } from "../../public/sonido/motores.js";
import { Calle } from "../../public/sonido/calle.js";

const SR = 48000;
const BASE = { rpm: 850, carga: 0, v: 0, piso: "asfalto", zona: { ciudad: 0, barrio: 0, ruta: 0 }, voces: [] };

// Hace sonar `segs` segundos; solo: un grupo ("motor", "rod", ...) o todos. Devuelve el canal izquierdo.
function sonar(s, segs, solo) {
  if (solo) for (const k in s.mix) s.mix[k] = k === solo ? 1 : 0;
  const n = Math.round((segs * SR) / 128),
    out = new Float32Array(n * 128),
    L = new Float32Array(128),
    R = new Float32Array(128);
  for (let i = 0; i < n; i++) {
    s.render(L, R);
    out.set(L, i * 128);
  }
  return out;
}
function nuevo(estado, solo, previo = 1) {
  const s = new Sintetizador(SR, 99);
  s.set({ ...BASE, ...estado });
  sonar(s, previo, solo);
  return s;
}
const rms = (x) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
const salto = (x) => {
  let m = 0;
  for (let i = 1; i < x.length; i++) m = Math.max(m, Math.abs(x[i] - x[i - 1]));
  return m;
};

// Espectro de magnitud (FFT radix 2 con ventana de Hann) de las primeras 2^k muestras.
function espectro(x, n = 32768) {
  const re = new Float64Array(n),
    im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = (x[i] || 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)));
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len,
      wr = Math.cos(a),
      wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1,
        ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k],
          ui = im[i + k],
          vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci,
          vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr;
        im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr;
        im[i + k + len / 2] = ui - vi;
        [cr, ci] = [cr * wr - ci * wi, cr * wi + ci * wr];
      }
    }
  }
  const mag = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) mag[i] = Math.hypot(re[i], im[i]);
  return { mag, hz: SR / n };
}
// Frecuencia del pico más alto entre f0 y f1.
function pico({ mag, hz }, f0, f1) {
  let best = 0,
    at = 0;
  for (let i = Math.ceil(f0 / hz); i <= f1 / hz; i++)
    if (mag[i] > best) {
      best = mag[i];
      at = i;
    }
  return { f: at * hz, m: best };
}
// Energía alrededor de f (±3 %).
function banda({ mag, hz }, f, ancho = 0.03) {
  let e = 0;
  for (let i = Math.floor((f * (1 - ancho)) / hz); i <= (f * (1 + ancho)) / hz; i++) e += mag[i] ** 2;
  return e;
}
// Centro de masa del espectro (Hz): más alto = más brillante.
function centroide({ mag, hz }) {
  let a = 0,
    b = 0;
  for (let i = 1; i < mag.length; i++) {
    a += i * hz * mag[i];
    b += mag[i];
  }
  return a / b;
}

test("frecuencia de encendido de un 4 cilindros", () => {
  assert.ok(Math.abs(encendido(850) - 28.33) < 0.01);
  assert.equal(encendido(6000), 200);
  assert.equal(encendido(1200, 6), 60);
});

test("el motor suena en la frecuencia de encendido de las rpm", () => {
  for (const rpm of [1500, 2500, 4000, 6000]) {
    for (const carga of [0, 1]) {
      const s = nuevo({ rpm, carga }, "motor", 1.2);
      const E = espectro(sonar(s, 0.75));
      const f = encendido(rpm);
      // El pico entre 0,75 y 1,3 veces la frecuencia de encendido está en ella (±2 %)...
      const p = pico(E, f * 0.75, f * 1.3);
      assert.ok(Math.abs(p.f - f) / f < 0.02, `${rpm} rpm carga ${carga}: pico en ${p.f.toFixed(1)} Hz, esperado ${f.toFixed(1)}`);
      // ...y sobresale: la banda de la fundamental tiene más energía que la de al lado (1,25·f).
      assert.ok(banda(E, f) > 4 * banda(E, f * 1.25), `${rpm} rpm: la fundamental no sobresale`);
      // El medio orden (cilindros despares, el "ronroneo") está, más bajo que la fundamental.
      const medio = banda(E, f / 2);
      assert.ok(medio > 0 && medio < banda(E, f), `${rpm} rpm: medio orden ${medio}`);
    }
  }
});

test("las rpm subiendo de 1000 a 6000: la frecuencia las sigue", () => {
  const s = nuevo({ rpm: 1000, carga: 1 }, "motor");
  for (let k = 0; k <= 10; k++) {
    const rpm = 1000 + k * 500;
    s.set({ rpm });
    const x = sonar(s, 0.45);
    const f = encendido(rpm),
      p = pico(espectro(x.subarray(x.length - 16384), 16384), f * 0.75, f * 1.3);
    // Ventana de 0,34 s: resolución de 3 Hz.
    assert.ok(Math.abs(p.f - f) < 3.5 + f * 0.02, `${rpm} rpm: ${p.f.toFixed(1)} Hz, esperado ${f.toFixed(1)}`);
  }
});

test("con carga suena más fuerte y más ronco; al soltar, más suave", () => {
  const libre = sonar(nuevo({ rpm: 3500, carga: 0 }, "motor"), 0.7),
    fondo = sonar(nuevo({ rpm: 3500, carga: 1 }, "motor"), 0.7);
  const db = 20 * Math.log10(rms(fondo) / rms(libre));
  assert.ok(db > 5, `a fondo sólo ${db.toFixed(1)} dB más que sin carga`);
  const cl = centroide(espectro(libre)),
    cf = centroide(espectro(fondo));
  assert.ok(cf > cl * 1.15, `centroide sin carga ${cl.toFixed(0)} Hz, a fondo ${cf.toFixed(0)} Hz`);
});

test("el ralentí tiembla: la fuerza de cada ciclo cambia más que a 3000 rpm", () => {
  // RMS en ventanas de un ciclo de motor (2 vueltas): cuánto varía de una a otra.
  const variacion = (rpm) => {
    const x = sonar(nuevo({ rpm, carga: 0.1 }, "motor"), 2),
      w = Math.round((SR * 120) / rpm),
      r = [];
    for (let i = 0; i + w < x.length; i += w) r.push(rms(x.subarray(i, i + w)));
    const m = r.reduce((a, b) => a + b) / r.length;
    return Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / r.length) / m;
  };
  const ral = variacion(850),
    alto = variacion(3000);
  assert.ok(ral > 0.04 && ral > alto, `ralentí ${ral.toFixed(3)}, 3000 rpm ${alto.toFixed(3)}`);
});

test("cambio de marcha", () => {
  const s = nuevo({ rpm: 5500, carga: 1, marcha: 2, v: 15 }, null, 1.5),
    vistos = [],
    ev = s.evento.bind(s);
  s.evento = (e) => (vistos.push(e.tipo || e.t), ev(e));
  s.set({ marcha: 3, rpm: 3800, cambio: true });
  sonar(s, 0.3);
  assert.ok(vistos.includes("cambio"), "sin ruido de cambio");
});

test("de fábrica: al soltar arriba, los de carburador tosen y los de inyección casi nunca", () => {
  const tos = (auto) => {
    let n = 0;
    for (let i = 0; i < 12; i++) {
      const s = conMotor({ ...de(auto), rpm: 5500, carga: 1, marcha: 2, v: 15 }, null, 0.8 + 0.01 * i),
        ev = s.evento.bind(s);
      s.evento = (e) => ((n += e.tipo === "petardo"), ev(e));
      s.set({ carga: 0, rpm: 5000 });
      sonar(s, 1.2);
    }
    return n / 12;
  };
  const r12 = tos("r12"),
    corolla = tos("corolla");
  assert.ok(r12 > 0.8 && r12 < 5, `r12 ${r12}`);
  assert.ok(corolla < 0.7 && corolla < r12 / 2, `corolla ${corolla}`);
});

test("sin clicks: saltos bruscos de rpm, carga, piso y velocidad quedan suaves", () => {
  const casos = [
    ["rpm 900 → 6000", { rpm: 900, carga: 0.3 }, { rpm: 6000 }, "motor"],
    ["carga 0 → 1", { rpm: 3000, carga: 0 }, { carga: 1 }, "motor"],
    ["carga 1 → 0", { rpm: 3000, carga: 1 }, { carga: 0 }, "motor"],
    ["asfalto → adoquín", { v: 12 }, { piso: "adoquin" }, "rod"],
    ["velocidad 0 → 30", { v: 0 }, { v: 30 }, "viento"],
    ["chirrido 0 → 1", { v: 12 }, { chirrido: 1 }, "rod"],
  ];
  for (const [nom, a, b, solo] of casos) {
    const s = nuevo(a, solo);
    s.set(b);
    const paso = sonar(s, 0.15);
    // Ya en el estado nuevo, para comparar: lo normal de ese sonido.
    const quieto = sonar(s, 1.5);
    assert.ok(salto(paso) <= Math.max(0.02, salto(quieto) * 1.6), `${nom}: salto ${salto(paso).toFixed(3)} contra ${salto(quieto).toFixed(3)} normal`);
  }
});

test("sin clipping: todo junto a fondo con un choque fuerte no pasa de 1", () => {
  const s = nuevo(
    {
      rpm: 6700,
      carga: 1,
      v: 40,
      chirrido: 1,
      abs: 1,
      roce: 1,
      bocina: true,
      zona: { ciudad: 1, barrio: 1, ruta: 1 },
      voces: [1, 2, 3, 4].map((id) => ({ id, rpm: 2500, carga: 1, gan: 1, pan: 0, dop: 1.1, diesel: id === 4, v: 15, lp: 8000 })),
    },
    null,
  );
  for (let k = 0; k < 3; k++) {
    s.evento({ t: "choque", f: 1, auto: true });
    s.evento({ t: "golpe", tipo: "cordon", f: 1 });
  }
  const x = sonar(s, 2);
  let max = 0;
  for (const v of x) {
    assert.ok(Number.isFinite(v));
    max = Math.max(max, Math.abs(v));
  }
  assert.ok(max <= 1, `pico ${max}`);
  assert.ok(max > 0.5, "el choque tiene que sonar fuerte");
});

test("el golpe de un choque crece con la fuerza", () => {
  const nivel = (f) => {
    const s = nuevo({}, "golpes");
    s.evento({ t: "choque", f });
    return rms(sonar(s, 0.4));
  };
  assert.ok(nivel(1) > 2 * nivel(0.1));
});

test("tránsito: voz con Doppler más aguda al acercarse", () => {
  const f = (dop) => {
    const s = nuevo({ voces: [{ id: 1, rpm: 2400, carga: 0.5, gan: 1, pan: 0, dop, diesel: false, v: 0, lp: 9000 }] }, "voces", 1.5);
    return pico(espectro(sonar(s, 0.75)), 60, 100).f;
  };
  const viene = f(1.08),
    va = f(0.93);
  assert.ok(Math.abs(viene / va - 1.08 / 0.93) < 0.04, `${viene} / ${va}`);
});

test("piso según la calle", () => {
  assert.equal(piso({ road: true, seg: {} }), "asfalto");
  assert.equal(piso({ road: true, seg: { sett: true } }), "adoquin");
  assert.equal(piso({ road: true, seg: { concrete: true } }), "hormigon");
  assert.equal(piso({ road: true, estacion: true }), "hormigon");
  assert.equal(piso({ road: false, seg: { dirt: true }, kind: "secondary" }), "ripio");
  assert.equal(piso({ road: false, seg: { dirt: true }, kind: "minor" }), "tierra");
  assert.equal(piso({ road: false }), "tierra");
  assert.equal(piso({ road: false, vereda: true }), "hormigon");
  assert.equal(piso({ lift: 3 }), "asfalto");
});

test("zona: ruta en el campo, barrio en calles chicas con casas, ciudad en el centro", () => {
  // Números medidos en el juego a 60 m (ver zona en sound.js).
  const campo = zona({ casas: 0, edificios: 0, autos: 0, kind: "trunk" });
  assert.ok(campo.ruta > 0.9);
  // La Panamericana con mucho tránsito sigue sonando a ruta.
  const autopista = zona({ casas: 2, autos: 30, kind: "motorway" });
  assert.ok(autopista.ruta > 0.6, JSON.stringify(autopista));
  const barrio = zona({ casas: 252, autos: 3, kind: "residential" });
  assert.ok(barrio.barrio > barrio.ciudad && barrio.barrio > barrio.ruta);
  const avenida = zona({ casas: 150, autos: 20, kind: "primary" });
  assert.ok(avenida.ciudad > avenida.barrio && avenida.ciudad > avenida.ruta);
  // Calle de edificios fuera del centro cargado: ciudad aunque sea chica.
  const edificios = zona({ edificios: 60, autos: 5, kind: "residential" });
  assert.ok(edificios.ciudad > 0.8);
  const nueve = zona({ edificios: 39, autos: 10, kind: "trunk", centro: true });
  assert.ok(nueve.ciudad > 0.8);
  // Pocas casas (las afueras): más ruta que barrio, pero con algo de barrio.
  const afuera = zona({ casas: 40, autos: 2, kind: "tertiary" });
  assert.ok(afuera.ruta > 0.5 && afuera.barrio > 0.2, JSON.stringify(afuera));
});

test("rpm del tránsito: entre ralentí y el cambio, más con carga, el diésel más bajo", () => {
  assert.equal(rpmTransito(0), 800);
  for (let v = 1; v < 30; v += 0.5) {
    const r = rpmTransito(v, 0);
    // Hasta que no queda marcha más larga, por debajo del punto de cambio; después sube con la velocidad.
    assert.ok(r >= 800 && r <= (v < 22 ? 2300 : 3100) + 1, `${v} m/s: ${r}`);
    assert.ok(rpmTransito(v, 1) >= r);
    assert.ok(rpmTransito(v, 0, true) <= 2300);
  }
});

test("voces: las más cercanas, paneo según el lado y Doppler", () => {
  const oidoN = { x: 0, z: 0, vx: 0, vz: 0, fx: 0, fz: -1 }; // mirando al norte (-z): la derecha es +x
  const autos = [
    { id: 1, x: 10, z: 0, vx: 0, vz: 0, v: 5, kind: "sedan" },
    { id: 2, x: -20, z: 0, vx: 0, vz: 0, v: 5, kind: "sedan" },
    { id: 3, x: 0, z: -30, vx: 0, vz: 10, v: 10, kind: "bus" }, // viene hacia mí
    { id: 4, x: 0, z: 40, vx: 0, vz: 10, v: 10, kind: "sedan" }, // se va
    { id: 5, x: 60, z: 0, vx: 0, vz: 0, v: 0, kind: "sedan" },
    { id: 6, x: 200, z: 0, vx: 0, vz: 0, v: 0, kind: "sedan" },
  ];
  const vs = voces(autos, oidoN);
  assert.deepEqual(
    vs.map((v) => v.id),
    [1, 2, 3, 4],
  );
  const by = Object.fromEntries(vs.map((v) => [v.id, v]));
  assert.ok(by[1].pan > 0.5 && by[2].pan < -0.5);
  assert.ok(by[3].dop > 1 && by[4].dop < 1);
  assert.ok(by[3].diesel && !by[1].diesel);
  assert.ok(by[1].gan > by[2].gan);
  // Detrás suena más apagado.
  assert.ok(by[4].lp < by[3].lp);
  // Histéresis: el que ya sonaba se queda aunque otro esté apenas más cerca.
  const casi = [
    { id: 7, x: 0, z: 10, vx: 0, vz: 0, v: 0 },
    { id: 8, x: 0, z: 11, vx: 0, vz: 0, v: 0 },
  ];
  assert.deepEqual(
    voces(casi, oidoN, new Set([8]), 1).map((v) => v.id),
    [8],
  );
});

test("cubiertas: chirrido con deslizamiento, ABS con freno a fondo", () => {
  assert.deepEqual(cubiertas({ slip: 0, brake: 0 }, {}, 10), { chirrido: 0, abs: 0, arrastre: 0 });
  const derrape = cubiertas({ slip: 6, brake: 0 }, {}, 15);
  assert.ok(derrape.chirrido > 0.9 && derrape.arrastre > 0.9);
  assert.ok(cubiertas({ slip: 0.5, brake: 1 }, {}, 20).abs > 0.9);
  assert.equal(cubiertas({ slip: 0.5, brake: 1 }, {}, 1).abs, 0);
  assert.deepEqual(oido(1), { interior: 1, cerca: 1 });
});

test("costo: 10 s de todo sonando se sintetizan en mucho menos de 10 s", () => {
  const s = nuevo({
    rpm: 3000,
    carga: 0.6,
    v: 15,
    piso: "ripio",
    zona: { ciudad: 0.5, barrio: 0.5, ruta: 0.3 },
    voces: [1, 2, 3, 4].map((id) => ({ id, rpm: 2000, carga: 0.5, gan: 0.3, pan: 0, dop: 1, diesel: id === 4, v: 10, lp: 5000 })),
  });
  // Tiempo de CPU de este proceso, no de reloj: con otras pruebas en paralelo (node --test corre los
  // archivos a la vez) o la PC ocupada, el reloj mide la espera y la prueba fallaba sin motivo.
  const t0 = process.cpuUsage();
  sonar(s, 10);
  const { user, system } = process.cpuUsage(t0),
    ms = (user + system) / 1000;
  // En esta PC: ~0,5-0,7 s (5-7 % de un núcleo). El límite es holgado para una máquina lenta.
  assert.ok(ms < 4000, `${ms.toFixed(0)} ms de CPU`);
});

test("cubiertas por rueda (rigid.js): una sola rueda chilla a la mitad, la que patina chilla", () => {
  const una = cubiertas({ slip: 6, wslip: [6, 0, 0, 0], wspin: [0, 0, 0, 0], brake: 0 }, {}, 15).chirrido;
  const dos = cubiertas({ slip: 6, wslip: [6, 6, 0, 0], wspin: [0, 0, 0, 0], brake: 0 }, {}, 15).chirrido;
  assert.ok(una > 0.45 && una < 0.55 && dos > 0.95, `${una} ${dos}`);
  assert.equal(cubiertas({ slip: 0.3, wslip: [0.3, 0.3, 0.3, 0.3], wspin: [0, 0, 0, 0], brake: 0 }, {}, 15).chirrido, 0);
  assert.ok(cubiertas({ slip: 1, wslip: [0, 0, 1, 1], wspin: [0, 0, 1, 1], brake: 0 }, {}, 5).chirrido > 0.5);
});

// ---------- Los motores grabados (motores.bin) ----------
const BIN = new URL("../../public/sonido/motores.bin", import.meta.url);
const grabado = readFileSync(BIN);
function conMotor(estado, solo = "motor", previo = 1.5) {
  const s = new Sintetizador(SR, 99);
  s.cargar(grabado.buffer.slice(grabado.byteOffset, grabado.byteOffset + grabado.byteLength), true);
  s.set({ ...BASE, ...estado });
  sonar(s, previo, solo);
  return s;
}
const de = (auto) => ({ auto, diesel: !!AUTOS[auto].diesel, corte: AUTOS[auto].diesel ? 4200 : 6300 });
const autos = Object.keys(AUTOS).filter((n) => n !== "hilux4x4");

test("grabaciones: pesan poco y se descomprimen de a poco sin cortar el sonido", () => {
  assert.ok(statSync(BIN).size < 3e6);
  const s = new Sintetizador(SR, 99);
  s.set({ ...BASE, rpm: 2500, carga: 0.5, auto: "gol" });
  sonar(s, 0.5, "motor");
  s.cargar(grabado.buffer.slice(grabado.byteOffset, grabado.byteOffset + grabado.byteLength));
  const x = sonar(s, 2.5);
  assert.ok(s.bancos.listo && s.real && s.mezcla === 1, "no llegó a sonar lo grabado");
  assert.ok(salto(x) < 0.25, `salto ${salto(x)}`);
  for (let i = 0; i < x.length; i += 4800) assert.ok(rms(x.subarray(i, i + 4800)) > 0.01, "un silencio al pasar de uno a otro");
  assert.throws(() => s.cargar(new ArrayBuffer(64)));
});

test("cada auto: su motor sigue las vueltas, con y sin carga, en todo el rango", () => {
  for (const a of autos)
    for (const rpm of a === "hilux" ? [800, 1500, 2600, 3900] : [850, 1600, 3000, 4500, 6000])
      for (const carga of [0, 1]) {
        const E = espectro(sonar(conMotor({ ...de(a), rpm, carga }), 1)),
          ciclo = rpm / 120;
        // Energía en los órdenes pares de encendido contra la que cae a mitad de camino entre medios órdenes.
        let en = 0,
          entre = 0;
        for (let k = 4; k <= 16; k += 4) {
          en += banda(E, k * ciclo, 0.022);
          entre += banda(E, (k + 0.5) * ciclo, 0.022);
        }
        // El ralentí grabado es casi todo ruido de mecánica (de verdad: -2 a 12 dB de armónicos); de 2600 para arriba canta.
        assert.ok(en > (rpm < 1000 ? 1.15 : rpm < 2500 ? 1.8 : 4) * entre, `${a} ${rpm} rpm carga ${carga}: ${(en / entre).toFixed(1)}`);
      }
});

test("los autos suenan distintos entre sí, y a fondo más fuerte que soltando", () => {
  const firma = (a) => {
    const E = espectro(sonar(conMotor({ ...de(a), rpm: 3000, carga: 1 }), 0.8)),
      b = [];
    let t = 0;
    for (let f = 60; f < 6000; f *= 1.6) {
      let e = 0;
      for (let i = Math.floor(f / E.hz); i < (f * 1.6) / E.hz; i++) e += E.mag[i] ** 2;
      b.push(e);
      t += e;
    }
    return b.map((e) => 10 * Math.log10(e / t + 1e-6));
  };
  const F = autos.map(firma);
  for (let i = 0; i < F.length; i++)
    for (let j = 0; j < i; j++) {
      const d = Math.sqrt(F[i].reduce((t, v, k) => t + (v - F[j][k]) ** 2, 0) / F[i].length);
      assert.ok(d > 1.2, `${autos[i]} y ${autos[j]} se parecen: ${d.toFixed(1)} dB`);
    }
  for (const a of autos) {
    const db = 20 * Math.log10(rms(sonar(conMotor({ ...de(a), rpm: 3000, carga: 1 }), 0.7)) / rms(sonar(conMotor({ ...de(a), rpm: 3000, carga: 0 }), 0.7)));
    assert.ok(db > 5 && db < 18, `${a}: ${db.toFixed(1)} dB`);
  }
});

test("sin lazo a la vista: a vueltas fijas la envolvente no se repite", () => {
  const x = sonar(conMotor({ ...de("gol"), rpm: 3000, carga: 0.8 }), 8),
    W = 480,
    e = [];
  for (let i = 0; i + W < x.length; i += W) e.push(rms(x.subarray(i, i + W)));
  const m = e.reduce((a, b) => a + b) / e.length,
    d = e.map((v) => v - m),
    e0 = d.reduce((a, v) => a + v * v, 0);
  for (let l = 40; l < 400; l++) {
    let c = 0;
    for (let i = 0; i + l < d.length; i++) c += d[i] * d[i + l];
    assert.ok(c / e0 < 0.6, `se repite cada ${(l * W) / SR} s (${(c / e0).toFixed(2)})`);
  }
});

test("grabado: ni clics ni saturación al cambiar de marcha, soltar, cortar y cambiar de auto", () => {
  const s = conMotor({ ...de("p208"), rpm: 6200, carga: 1, marcha: 2, v: 20, escape: 0.9, turbo: true }, null);
  const normal = salto(sonar(s, 0.5, "motor"));
  for (const e of [{ cambio: true, marcha: 3, rpm: 4300 }, { cambio: false }, { carga: 0 }, { carga: 1, rpm: 6290 }, { ...de("hilux"), rpm: 1500 }, { ...de("r12"), rpm: 3000 }]) {
    s.set(e);
    const x = sonar(s, 0.5);
    assert.ok(x.every(Number.isFinite) && Math.max(...x.map(Math.abs)) <= 1);
    assert.ok(salto(x) < Math.max(0.12, normal * 1.6), `${JSON.stringify(e)}: ${salto(x).toFixed(3)} contra ${normal.toFixed(3)}`);
  }
});

const abre = (n) => {
    const b = readFileSync(new URL("../../public/sonido/" + n, import.meta.url));
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  },
  golpes = new Petardos(abre("petardeos.bin"));
test("un petardeo: golpe seco con cuerpo y chasquido, y no hay dos iguales (grabado y de respaldo)", () => {
  for (const banco of [golpes, null]) {
    const az = new Azar(3),
      filo = [],
      brillo = [],
      formas = [];
    for (let n = 0; n < 24; n++) {
      const e = new Estampido(SR, az),
        x = new Float32Array(SR * 0.5);
      e.disparar(0.35 + 0.025 * n, 1, 2.6, 0, 1, 1, 0.01, banco);
      for (let i = 0; i < x.length; i++) x[i] = e.muestra();
      const env = Array.from({ length: 60 }, (_, i) => 20 * Math.log10(rms(x.subarray(480 + i * 240, 720 + i * 240)) + 1e-6)),
        top = Math.max(...env);
      assert.ok(rms(x.subarray(0, 470)) === 0, "sonó antes de tiempo");
      // En los del R8 grabado de cerca: 20 dB menos a los 25 ms de mediana. La cola la pone la calle, no el golpe.
      // (Algunos de los grabados son dos golpes seguidos y el segundo es el más fuerte.)
      assert.ok(env.indexOf(top) < (banco ? 7 : 5), `pega tarde: ${env.indexOf(top) * 5} ms`);
      assert.ok(env[16] < top - 15, `a los 80 ms sigue a ${(env[16] - top).toFixed(0)} dB`);
      // Centrado en la ventana: al principio la ventana vale cero y borraba justo el golpe.
      const medio = new Float32Array(32768);
      medio.set(x.subarray(0, 16384), 16384 - 960);
      const E = espectro(medio),
        parte = (a, b) => {
          let t = 0;
          for (let i = Math.ceil(a / E.hz); i < b / E.hz; i++) t += E.mag[i] ** 2;
          return t;
        },
        todo = parte(20, 20000);
      filo.push(parte(1500, 12000) / todo);
      assert.ok(parte(40, 1500) > 0.3 * todo, "sin cuerpo");
      assert.ok(parte(20, 150) < 0.6 * todo, "puro subgrave");
      brillo.push(centroide(E));
      formas.push(x.slice(480, 480 + 1200));
      assert.ok(e.libre(), `sigue a los ${e.t}`);
    }
    filo.sort((a, b) => a - b);
    assert.ok(filo[12] > (banco ? 0.06 : 0.01), `sin chasquido: ${filo.map((v) => v.toFixed(3))}`);
    assert.ok(Math.max(...brillo) > 1.3 * Math.min(...brillo), brillo.map(Math.round).join());
    for (let i = 0; i < formas.length; i++)
      for (let j = 0; j < i; j++) {
        let c = 0;
        for (let k = 0; k < 1200; k++) c += formas[i][k] * formas[j][k];
        assert.ok(Math.abs(c) / (1200 * rms(formas[i]) * rms(formas[j])) < (banco ? 0.97 : 0.995), `${i} y ${j} son el mismo`);
      }
  }
});

test("la calle devuelve: cada pared a su tiempo y de su lado, a campo abierto nada, y siempre se apaga", () => {
  const golpe = (como, segs = 1.5) => {
    const c = new Calle(SR);
    c.set(como);
    // Llega a su lugar de a poco: primero, un rato callada.
    for (let i = 0; i < SR * 8; i++) c.run(1e-3 * (i % 2 ? 1 : -1));
    for (let i = 0; i < SR * 6; i++) c.run(0);
    const L = new Float32Array(SR * segs),
      R = new Float32Array(SR * segs);
    for (let i = 0; i < L.length; i++) (c.run(i < 48 ? 1 : 0), (L[i] = c.l), (R[i] = c.r));
    return { L, R };
  };
  const llega = (x, m) => rms(x.subarray(Math.round((2 * m * SR) / 343), Math.round((2 * m * SR) / 343) + 200));
  const { L, R } = golpe({ izq: [8, 1], der: [20, 1], cerrado: 0 });
  assert.ok(rms(L.subarray(0, Math.round((16 * SR) / 343) - 60)) < 0.02 * llega(L, 8), "llegó antes que la luz");
  assert.ok(llega(L, 8) > 2 * llega(R, 8) && llega(R, 20) > 1.8 * llega(L, 20), "de otro lado");
  assert.ok(llega(L, 8) > llega(R, 20), "la de más lejos, más fuerte");
  const abierto = golpe({}),
    tunel = golpe({ izq: [4, 1], der: [7, 1], cerrado: 0.5, tunel: 1 }, 4);
  assert.ok(rms(abierto.L) < 0.1 * rms(L), `${rms(abierto.L)} ${rms(L)}`);
  assert.ok(rms(tunel.L.subarray(SR * 0.3, SR * 0.5)) > 5 * rms(L.subarray(SR * 0.3, SR * 0.5)), "el bajo nivel no retumba");
  assert.ok(rms(tunel.L.subarray(SR * 3.5)) < 1e-3 * rms(tunel.L), "no se apaga");
});

test("paredes: a qué distancia y de qué lado hay edificios", () => {
  // Rumbo norte (h 0: hacia -z, la derecha es +x). Un edificio a 10 m a la derecha, casas a 6 a la izquierda, un poste al lado.
  const m = [[10, -30, 10, 30, 0.15], [-6, -30, -6, 2, 0.1], [2, 0, 2, 0, 0.15]];
  const { izq, der } = paredes(m, 0, 0, 0);
  assert.deepEqual(der.map((v) => +v.toFixed(2)), [10, 1]);
  assert.ok(Math.abs(izq[0] - 6) < 0.01 && izq[1] > 0.2 && izq[1] < 0.6, izq.join());
  // Dando media vuelta, al revés.
  assert.ok(Math.abs(paredes(m, 0, 0, Math.PI).izq[0] - 10) < 0.01);
  assert.deepEqual(paredes([], 0, 0, 1), { izq: [99, 0], der: [99, 0] });
});

test("rodadura: con agua sisea y chilla menos; el ripio cruje más que la tierra", () => {
  const alto = (x) => {
    const E = espectro(x);
    let e = 0;
    for (let i = Math.ceil(2000 / E.hz); i < 9000 / E.hz; i++) e += E.mag[i] ** 2;
    return 10 * Math.log10(e);
  };
  const seco = alto(sonar(nuevo({ v: 22 }, "rod"), 0.8)),
    agua = alto(sonar(nuevo({ v: 22, mojado: 1 }, "rod"), 0.8));
  assert.ok(agua > seco + 5 && agua < seco + 18, `${seco} ${agua}`);
  assert.ok(rms(sonar(nuevo({ v: 12, chirrido: 1, mojado: 1 }, "rod"), 0.5)) < 0.5 * rms(sonar(nuevo({ v: 12, chirrido: 1 }, "rod"), 0.5)));
  assert.ok(alto(sonar(nuevo({ v: 15, piso: "ripio" }, "rod"), 0.8)) > alto(sonar(nuevo({ v: 15, piso: "tierra" }, "rod"), 0.8)) + 4);
});

test("costo con los motores grabados y cuatro autos cerca", () => {
  const s = conMotor({ ...de("gol"), rpm: 4000, carga: 0.6, v: 25, escape: 0.9, zona: { ciudad: 0.5, barrio: 0.5, ruta: 0.3 }, voces: [1, 2, 3, 4].map((id) => ({ id, rpm: 2600, carga: 0.5, gan: 0.3, pan: 0, dop: 1, diesel: id === 4, v: 10, lp: 5000 })) }, null);
  assert.ok(s.voces.every((v) => v.real));
  const t0 = process.cpuUsage();
  sonar(s, 10);
  const { user, system } = process.cpuUsage(t0);
  assert.ok((user + system) / 1000 < 5000, `${(user + system) / 1000} ms`);
});
