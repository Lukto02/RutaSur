// Pruebas del sonido sin navegador: la lógica de sound.js (piso, zona, voces del tránsito, rpm) y la
// síntesis de public/sonido/sintesis.js, que se hace sonar acá y se mide con una FFT: que el motor
// siga las rpm, que con carga suene más fuerte y más brillante, sin clipping ni clicks.
import test from "node:test";
import assert from "node:assert/strict";
import { encendido, piso, zona, voces, rpmTransito, cubiertas, oido } from "./sound.js";
import { readFileSync, statSync } from "node:fs";
import { Azar, Sintetizador } from "../../public/sonido/sintesis.js";
import { AUTOS, Estampido } from "../../public/sonido/motores.js";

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

test("cambio de marcha y petardeo al soltar el acelerador arriba", () => {
  const s = nuevo({ rpm: 5500, carga: 1, marcha: 2, v: 15 }, null, 1.5);
  const vistos = [];
  const ev = s.evento.bind(s);
  s.evento = (e) => {
    vistos.push(e.tipo || e.t);
    ev(e);
  };
  s.set({ marcha: 3, rpm: 3800, cambio: true });
  sonar(s, 0.3);
  s.set({ cambio: false });
  sonar(s, 0.5);
  assert.ok(vistos.includes("cambio"), "sin ruido de cambio");
  s.set({ carga: 0, rpm: 5000 });
  sonar(s, 1);
  assert.ok(vistos.filter((x) => x === "petardo").length >= 1, `petardeo: ${vistos}`);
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

test("un petardeo: golpe seco con cuerpo y cola, y no hay dos iguales", () => {
  const az = new Azar(3),
    chasquido = [],
    brillo = [];
  for (let n = 0; n < 12; n++) {
    const e = new Estampido(SR, az),
      x = new Float32Array(SR * 0.6);
    e.disparar(0.4 + 0.05 * n, 1);
    for (let i = 0; i < x.length; i++) x[i] = e.muestra();
    const env = Array.from({ length: 100 }, (_, i) => 20 * Math.log10(rms(x.subarray(i * 240, i * 240 + 240)) + 1e-6)),
      top = Math.max(...env);
    // Pega en los primeros 15 ms, a los 60 bajó más de 10 dB y a los 150 todavía queda algo (la cola).
    assert.ok(env.indexOf(top) < 4, `pega tarde: ${env.indexOf(top) * 5} ms`);
    assert.ok(env[12] < top - 9 && env[30] > top - 50, `a los 60 ms ${(env[12] - top).toFixed(0)}, a los 150 ${(env[30] - top).toFixed(0)}`);
    // Centrado en la ventana: al principio la ventana vale cero y borraba justo el golpe.
    const medio = new Float32Array(32768);
    medio.set(x.subarray(0, 16384), 16384 - 480);
    const E = espectro(medio),
      parte = (a, b) => {
        let t = 0;
        for (let i = Math.ceil(a / E.hz); i < b / E.hz; i++) t += E.mag[i] ** 2;
        return t;
      },
      todo = parte(20, 20000);
    assert.ok(parte(20, 700) > 0.5 * todo, "sin cuerpo grave");
    // En los del Evo de verdad, de 0,1 a 12 % de la energía según el petardeo.
    chasquido.push(parte(1200, 8000) / todo);
    assert.ok(salto(x) < 0.7, `salto ${salto(x)}`);
    brillo.push(centroide(E));
    assert.ok(e.libre(), `sigue a los ${e.t}`);
  }
  chasquido.sort((a, b) => a - b);
  assert.ok(chasquido[0] > 0.004 && chasquido[6] > 0.02, `sin chasquido: ${chasquido.map((v) => v.toFixed(3))}`);
  assert.ok(Math.max(...brillo) > 1.15 * Math.min(...brillo), brillo.map(Math.round).join());
});

test("costo con los motores grabados y cuatro autos cerca", () => {
  const s = conMotor({ ...de("gol"), rpm: 4000, carga: 0.6, v: 25, escape: 0.9, zona: { ciudad: 0.5, barrio: 0.5, ruta: 0.3 }, voces: [1, 2, 3, 4].map((id) => ({ id, rpm: 2600, carga: 0.5, gan: 0.3, pan: 0, dop: 1, diesel: id === 4, v: 10, lp: 5000 })) }, null);
  assert.ok(s.voces.every((v) => v.real));
  const t0 = process.cpuUsage();
  sonar(s, 10);
  const { user, system } = process.cpuUsage(t0);
  assert.ok((user + system) / 1000 < 5000, `${(user + system) / 1000} ms`);
});
