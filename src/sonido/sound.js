// Sonido del juego. Todo se arma en un AudioWorklet (public/sonido/sintesis.js: motor, cubiertas,
// viento, golpes, choques, bocinas, tránsito y ambiente; los motores, con las grabaciones de motores.bin); acá se decide qué tiene que sonar a partir
// del estado del auto y del mundo, y se le manda al worklet unas 60 veces por segundo.
//
// Las funciones de arriba (piso, cubiertas, zona, rpmTransito, voces) no dependen de WebAudio ni del
// navegador: sound.test.js las prueba en node. La clase Sonido es la parte del navegador: el botón ♫,
// la preferencia guardada, arrancar después de una interacción y pausar con la pestaña oculta.
import { vozAnimal } from "../rutas/animales.js";
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Frecuencia de encendido (Hz) de un motor de 4 tiempos: cada cilindro enciende una vez cada dos
// vueltas. Un 4 cilindros a 850 rpm: 28 Hz; a 6000: 200 Hz.
export const encendido = (rpm, cil = 4) => (rpm / 60) * (cil / 2);

// Qué pisan las cubiertas, con lo mismo que usa el HUD (ASFALTO, ADOQUÍN, HORMIGÓN, TIERRA): calles
// pavimentadas según OSM (sett, concrete), estaciones de servicio (playa de hormigón), la vereda
// (baldosas: suena como hormigón con juntas) y fuera del pavimento tierra. OSM sólo dice "unpaved":
// las calles de tierra de las categorías de ruta (primaria a terciaria) se toman como ripio, las
// demás (calles de barrio, huellas) como tierra.
export function piso({ lift = 0, estacion = false, road = false, seg = null, kind = "", vereda = false } = {}) {
  if (lift > 1) return "asfalto";
  if (estacion || vereda) return "hormigon";
  if (road) return seg?.sett ? "adoquin" : seg?.concrete ? "hormigon" : "asfalto";
  if (seg?.dirt && ["trunk", "primary", "secondary", "tertiary"].includes(kind)) return "ripio";
  return "tierra";
}

/**
 * Cubiertas a partir de la física (physics.js, o rigid.js por rueda): p.slip es el deslizamiento más grande de una rueda
 * (m/s de costado, la tracción que patina ·8 o el freno de mano), y con más de ~1,2 m/s la goma
 * chilla. A fondo con el freno (ABS trabajando) chirría a tirones. En suelo suelto el mismo
 * deslizamiento es "arrastre": la piedra que se corre. El worklet elige según el piso.
 */
export function cubiertas(p, keys = {}, speed = 0) {
  const slip = p.slip || 0,
    rueda = clamp(speed / 3, 0, 1);
  // Con el auto rígido (rigid.js) viene cada rueda: chilla cada una por su cuenta y se suman (dos
  // a fondo es el chirrido entero; una sola, la mitad), y la que patina con el motor chilla aunque
  // el auto vaya derecho.
  const chirrido = p.wslip
    ? clamp(p.wslip.reduce((t, s, i) => t + clamp((Math.max(s, p.wspin?.[i] ? 4 : 0) - 1.2) / 4.5, 0, 1), 0) / 2, 0, 1) * rueda
    : clamp((slip - 1.2) / 4.5, 0, 1) * rueda;
  const frena = p.drift ? (keys.KeyS && (p.gear ?? 1) > 0 ? 1 : 0) : p.brake || 0;
  const abs = !keys.Space && speed > 3 ? clamp((frena - 0.7) / 0.3, 0, 1) * clamp(speed / 10, 0, 1) : 0;
  const arrastre = clamp((slip - 0.6) / 3.5, 0, 1) * rueda;
  return { chirrido, abs, arrastre };
}

/**
 * Mezcla del ambiente según dónde está el auto: { ciudad, barrio, ruta }, de 0 a 1.
 * - casas, edificios: paredes de casas y cercos (cápsulas de radio 0,1) y de edificios (0,15) a
 *   menos de 60 m (world.obstacles). Medido: barrio de Escobar 252 casas; Corrientes 348 edificios;
 *   la 9 de Julio 39 edificios (a menos de 35 m, ninguno: la avenida tiene 140 m de ancho);
 *   Panamericana 0;
 * - autos: autos del tránsito a menos de 150 m;
 * - kind: tipo de la calle más cercana (OSM: motorway, trunk, primary... minor, track);
 * - centro: en el centro porteño (edificios del distrito cargados y cerca).
 * Lo construido (urb) separa la ruta de lo urbano; lo urbano se reparte entre ciudad (avenidas,
 * edificios, centro: rumor, bocinas, colectivos) y barrio (calles chicas con casas: perros, pájaros).
 */
export function zona({ casas = 0, edificios = 0, autos = 0, kind = "", centro = false } = {}) {
  const rapida = kind === "motorway" || kind === "trunk";
  // En una autopista sin casas, mucho tránsito no la vuelve ciudad: sigue siendo ruta.
  const transito = clamp(autos / 14, 0, 1) * (rapida ? 0.3 : 0.6);
  const urb = Math.max(clamp(casas / 120, 0, 1), clamp(edificios / 20, 0, 1), centro ? 1 : 0, transito);
  const grande = rapida || kind === "primary" || kind === "secondary";
  const parte = centro ? 0.9 : edificios > 5 && edificios >= casas * 0.3 ? 0.85 : grande ? 0.65 : 0.25;
  return { ciudad: urb * parte, barrio: urb * (1 - parte), ruta: 1 - urb };
}

// Rpm de un auto del tránsito según su velocidad (m/s) y cuánto acelera (carga 0..1): la caja
// automática cambia temprano cuando va tranquilo y estira con carga. El colectivo (diésel) gira bajo.
const NAFTA = { r: 0.3, cajas: [3.45, 1.94, 1.29, 0.97, 0.78], final: 4.07, ralenti: 800, cambio: 2300, extra: 1800 };
const DIESEL = { r: 0.5, cajas: [3.8, 2.2, 1.4, 1.0, 0.75], final: 5.0, ralenti: 650, cambio: 1700, extra: 500 };
export function rpmTransito(v, carga = 0, diesel = false) {
  const C = diesel ? DIESEL : NAFTA,
    tope = C.cambio + C.extra * clamp(carga, 0, 1);
  let rpm = 0;
  for (const g of C.cajas) {
    rpm = (Math.abs(v) / C.r) * g * C.final * (30 / Math.PI);
    if (rpm <= tope) break;
  }
  return Math.max(C.ralenti, rpm);
}

/**
 * Las voces del tránsito: los `max` autos más cercanos al oído (la cámara) a menos de 90 m, con
 * volumen por distancia, paneo, pasabajos (lejos y detrás suena más apagado) y Doppler (343 m/s).
 * Los que ya sonaban tienen ventaja (cuentan 20 % más cerca) para que las voces no salten entre dos
 * autos a la misma distancia. autos: { id, x, z, vx, vz, v, kind, a }; oido: { x, z, vx, vz, fx, fz }
 * (fx, fz: hacia dónde mira, en el plano).
 */
export function voces(autos, oido, antes = new Set(), max = 4) {
  const lista = [];
  for (const c of autos) {
    const dx = c.x - oido.x,
      dz = c.z - oido.z,
      d = Math.hypot(dx, dz);
    if (d > 90) continue;
    lista.push({ c, dx, dz, d, orden: antes.has(c.id) ? d * 0.8 : d });
  }
  lista.sort((a, b) => a.orden - b.orden);
  return lista.slice(0, max).map(({ c, dx, dz, d }) => {
    const D = Math.max(d, 0.5),
      ux = dx / D,
      uz = dz / D;
    // Derecha del oído: (-fz, fx) con la convención de three.js (mirando a -z, x a la derecha).
    const pan = clamp(ux * -oido.fz + uz * oido.fx, -1, 1) * 0.85;
    const detras = ux * oido.fx + uz * oido.fz < 0;
    const vr = (c.vx - oido.vx) * ux + (c.vz - oido.vz) * uz;
    const diesel = c.kind === "bus";
    const carga = clamp((c.a || 0) / 1.5, 0, 1);
    return {
      id: c.id,
      // El rival de una picada (picadas.js) trae sus vueltas y su acelerador, y el escape abierto.
      rpm: c.rpm ?? rpmTransito(c.v, carga, diesel),
      carga: c.gas ?? 0.2 + 0.8 * carga,
      gan: Math.min(1, 5 / (d + 2)) * (c.rpm ? 1.7 : diesel ? 1.2 : 1),
      pan,
      dop: clamp(343 / (343 + vr), 0.85, 1.15),
      diesel,
      v: Math.abs(c.v),
      lp: Math.max(500, (9000 / (1 + d / 25)) * (detras ? 0.6 : 1)),
    };
  });
}

/**
 * Lo que rodea al auto para el eco (calle.js, en el worklet). lista: world.obstacles [[x0, z0, x1, z1, radio]...]; h: el rumbo.
 * Cinco rayos a cada costado, uno cada 4 m: { izq: [metros, cuánto devuelve], der }. Los edificios (radio 0,15) devuelven todo; las casas
 * y los cercos (0,1), algo más de la mitad; un poste o un auto estacionado, nada.
 */
export function paredes(lista, x, z, h, lejos = 45) {
  const s = Math.sin(h),
    c = Math.cos(h),
    izq = [0, 0, 0],
    der = [0, 0, 0],
    muros = lista.filter((o) => (o[4] === 0.1 || o[4] === 0.15) && Math.abs(o[2] - o[0]) + Math.abs(o[3] - o[1]) > 2.5);
  for (let k = -2; k <= 2; k++) {
    const px = x + s * 4 * k,
      pz = z - c * 4 * k;
    for (const [lado, sale] of [[-1, izq], [1, der]]) {
      // Rayo hacia la derecha del auto (cos h, sin h) o al revés.
      const dx = c * lado,
        dz = s * lado;
      let d = lejos,
        m = 0;
      for (const o of muros) {
        const ex = o[2] - o[0],
          ez = o[3] - o[1],
          det = dx * ez - dz * ex;
        if (Math.abs(det) < 1e-6) continue;
        const ax = o[0] - px,
          az = o[1] - pz,
          t = (ax * ez - az * ex) / det,
          u = (ax * dz - az * dx) / det;
        if (t > 0 && t < d && u >= 0 && u <= 1) ((d = t), (m = o[4] === 0.15 ? 1 : 0.6));
      }
      if (m) ((sale[0] += d * m), (sale[1] += m), sale[2]++);
    }
  }
  const da = ([d, m]) => (m ? [d / m, m / 5] : [99, 0]);
  return { izq: da(izq), der: da(der) };
}

// Cámara (main.js: 0 seguimiento, 1 capó, 2 panorámica, 3 aérea): desde adentro el motor y el
// viento llegan apagados; con la cámara lejos el auto propio se oye menos.
export const oido = (cam) => ({ interior: cam === 1 ? 1 : 0, cerca: [1, 1, 0.7, 0.35][cam] ?? 1 });

const CARPETA = (import.meta.env?.BASE_URL ?? "/") + "sonido/",
  RUTA = CARPETA + "sintesis.js";
/** Las grabaciones de los motores (~1 MB) y de los estampidos (34 KB): se piden recién con el audio andando; sin ellas sigue lo sintetizado. */
async function grabaciones(nombre) {
  const r = await fetch(CARPETA + nombre);
  if (!r.ok) throw new Error(nombre + ": " + r.status);
  return r.arrayBuffer();
}

/**
 * El mismo sintetizador sin AudioWorklet (por http en la red local el navegador no lo ofrece): corre en el hilo del
 * juego con un ScriptProcessor de 4096 muestras (85 ms: aguanta un cuadro lento). Tiene la cara de un AudioWorkletNode.
 */
async function sinWorklet(ctx) {
  const url = new URL(RUTA, location.href).href,
    { Sintetizador } = await import(/* @vite-ignore */ url);
  const s = new Sintetizador(ctx.sampleRate, (Math.random() * 4294967295) >>> 0),
    nodo = ctx.createScriptProcessor(4096, 0, 2);
  nodo.onaudioprocess = (e) => {
    const L = e.outputBuffer.getChannelData(0),
      R = e.outputBuffer.getChannelData(1);
    for (let i = 0; i < L.length; i += 128) s.render(L.subarray(i, i + 128), R.subarray(i, i + 128));
  };
  nodo.port = {
    postMessage(d) {
      if (d.estado) s.set(d.estado);
      if (d.bancos) s.cargar(d.bancos);
      if (d.petardeos) s.cargarPetardeos(d.petardeos);
      for (const ev of d.eventos || []) s.evento(ev);
    },
  };
  return nodo;
}

export class Sonido {
  constructor(boton) {
    this.boton = boton;
    this.ctx = null;
    this.nodo = null;
    this.eventos = [];
    this.activo = false;
    this.ganancia = -1;
    this.reloj = 0;
    this.zonaT = 0;
    this.mezcla = { ciudad: 0, barrio: 0, ruta: 1 };
    this.previo = new Map();
    this.sonando = new Set();
    this.enojo = new Map();
    this.choqueT = 0;
    this.cordonT = 0;
    this.contacto = 0;
    this.piso = [0, 0, 0, 0];
    this.hit = 0;
    // Prendido por defecto; el botón lo apaga y se recuerda en este navegador.
    this.on = true;
    this.nivel = 1;
    try {
      this.on = localStorage.getItem("sonido") !== "no";
      this.nivel = clamp(+(localStorage.getItem("volumen") ?? 1), 0, 1);
    } catch {}
    boton.classList.toggle("active", this.on);
    boton.onclick = () => this.alternar();
    // Los navegadores sólo dejan sonar después de un gesto del usuario: el primer clic o tecla.
    const gesto = () => this.on && this.iniciar();
    addEventListener("pointerdown", gesto, { capture: true });
    addEventListener("keydown", gesto, { capture: true });
    document.addEventListener("visibilitychange", () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend().catch(() => {});
      else if (this.on) this.ctx.resume().catch(() => {});
    });
  }

  alternar() {
    this.on = !this.on;
    this.boton.classList.toggle("active", this.on);
    try {
      localStorage.setItem("sonido", this.on ? "si" : "no");
    } catch {}
    if (this.on) this.iniciar();
    this.volumen();
  }

  async iniciar() {
    if (this.ctx) {
      if (this.ctx.state === "suspended" && !document.hidden) this.ctx.resume().catch(() => {});
      return;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    let ctx;
    try {
      ctx = new AC({ latencyHint: "interactive" });
      this.master = ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(ctx.destination);
    } catch (e) {
      // Sin dispositivo de audio: el juego sigue mudo.
      console.warn("Sin sonido:", e?.message || e);
      return;
    }
    // ctx se publica recién con el volumen general armado (volumen() lo usa).
    this.ctx = ctx;
    // Sólo para las pruebas (survey/sonido.mjs): grabar la salida.
    globalThis.__sonido = this;
    try {
      // AudioWorklet pide un contexto seguro (https o localhost).
      await ctx.audioWorklet.addModule(RUTA);
      this.nodo = new AudioWorkletNode(ctx, "rutasur-sonido", { numberOfInputs: 0, outputChannelCount: [2] });
      this.nodo.connect(this.master);
    } catch (e) {
      console.warn("Sonido sin AudioWorklet:", e?.message || e);
      try {
        const nodo = await sinWorklet(ctx);
        nodo.connect(this.master);
        this.nodo = nodo;
      } catch (e) {
        // Tampoco: el zumbido de antes, que al menos sigue las rpm.
        console.warn("Sonido simple:", e?.message || e);
        try {
          const osc = ctx.createOscillator(),
            g = ctx.createGain();
          osc.type = "triangle";
          g.gain.value = 0.15;
          osc.connect(g).connect(this.master);
          osc.start();
          this.osc = osc;
        } catch {}
      }
    }
    if (this.nodo)
      for (const [clave, archivo, sin] of [["petardeos", "petardeos.bin", "Petardeos sintetizados:"], ["bancos", "motores.bin", "Motores sintetizados:"]])
        grabaciones(archivo)
          .then((b) => this.nodo.port.postMessage({ [clave]: b }, [b]))
          .catch((e) => console.warn(sin, e?.message || e));
    if (!document.hidden) ctx.resume().catch(() => {});
    this.ganancia = -1;
    this.volumen();
  }

  volumen() {
    if (!this.ctx) return;
    // bajo: el copiloto está hablando.
    const g = this.on && this.activo ? (this.bajo ? 0.5 : 0.9) * this.nivel : 0;
    if (g === this.ganancia) return;
    this.ganancia = g;
    this.master.gain.setTargetAtTime(g, this.ctx.currentTime, g ? 0.08 : 0.04);
  }

  /** El volumen de Ajustes, de 0 a 1; se recuerda en este navegador. */
  regular(v) {
    this.nivel = v;
    try {
      localStorage.setItem("volumen", v);
    } catch {}
    this.volumen();
  }

  // Juego en pausa (mapa, fotos, editor de fachadas, cargando): se calla de a poco.
  silencio() {
    this.activo = false;
    this.volumen();
  }

  evento(e) {
    if (this.nodo) this.eventos.push(e);
  }
  /**
   * Cuántos segundos después que la imagen llega el sonido a los parlantes (con unos Bluetooth, un décimo): la llamarada espera eso para
   * salir con su estampido. Un cuadro tarda en verse unos 25 ms.
   */
  get demora() {
    if (!this.on || this.ctx?.state !== "running") return 0;
    return clamp((this.ctx.baseLatency || 0) + (this.ctx.outputLatency || 0) - 0.025, 0, 0.15);
  }
  /** Un mugido, balido o ladrido (animales.js). dx, dz: desde el auto (m); h: el rumbo del auto. */
  animal({ especie, dx, dz, h, susto }) {
    if (!this.on || this.ctx?.state !== "running") return;
    const d = Math.hypot(dx, dz) || 1;
    vozAnimal(this.ctx, this.master, { especie, gan: Math.min(0.35, (susto ? 9 : 6) / (d + 8)), pan: ((dx * Math.cos(h) + dz * Math.sin(h)) / d) * 0.8, tono: 0.92 + Math.random() * 0.16 });
  }

  /**
   * Una vez por cuadro, después de la física. d: { p, keys, q, road, estacion, cam, camera, city,
   * world, pared, auto, cordon, piso }: pared y auto son la velocidad del golpe más fuerte del
   * cuadro (collide.resolve, city.collide), cordon lo que frenó un cordón (curbHit) y piso el alto
   * de la calle bajo cada rueda (veredas, lomos).
   */
  update(dt, d) {
    // El sonido nunca tira abajo el cuadro (ni las capturas de las pruebas): un error se avisa una vez.
    try {
      this.cuadro(dt, d);
    } catch (e) {
      if (!this.fallo) console.warn("Sonido:", e);
      this.fallo = true;
    }
  }

  cuadro(dt, d) {
    this.activo = true;
    this.volumen();
    // Mientras carga el worklet (addModule es asíncrono) todavía no hay nodo.
    if (!this.ctx || this.ctx.state !== "running" || !(this.nodo || this.osc)) return;
    const { p, keys } = d,
      speed = Math.hypot(p.vx, p.vz);
    this.reloj += dt;
    if (this.osc) {
      this.osc.frequency.setTargetAtTime(encendido(p.rpm || 850), this.ctx.currentTime, 0.05);
      return;
    }
    // Golpes contra paredes y autos: un choque con fuerza según la velocidad contra la normal; un
    // toque, un golpe sordo; seguir pegado mientras se mueve, roce.
    const golpe = Math.max(d.pared || 0, d.auto || 0);
    if (golpe > 1.2 && this.reloj - this.choqueT > 0.2) {
      this.choqueT = this.reloj;
      this.evento({ t: "choque", f: clamp((golpe - 1) / 11, 0.05, 1), auto: (d.auto || 0) >= (d.pared || 0) });
    } else if (golpe > 0.35 && this.reloj - this.choqueT > 0.25) {
      this.choqueT = this.reloj;
      this.evento({ t: "golpe", tipo: "toque", f: golpe / 4 });
    }
    this.contacto = golpe > 0 ? 0.2 : Math.max(0, this.contacto - dt);
    const roce = this.contacto > 0 ? clamp((speed - 0.5) / 8, 0, 1) : 0;
    // Cordones: al subir, el golpe de curbHit; al bajar, un golpe más blando. Lomos de burro: la
    // suspensión se comprime (physics.js deja la compresión más grande en p.body.hit).
    if (d.cordon > 0.05 && this.reloj - this.cordonT > 0.08) {
      this.cordonT = this.reloj;
      this.evento({ t: "golpe", tipo: "cordon", f: clamp(d.cordon / 2, 0.1, 1) });
    }
    if (d.piso) {
      for (let k = 0; k < 4; k++) {
        const baja = this.piso[k] - d.piso[k];
        if (baja > 0.025 && speed > 0.5 && this.reloj - this.cordonT > 0.08) {
          this.cordonT = this.reloj;
          this.evento({ t: "golpe", tipo: "cordon", f: clamp(baja * 3, 0.05, 0.5) });
        }
      }
      this.piso = [...d.piso];
    }
    const hit = p.body?.hit || 0;
    if (hit > 0.03 && hit > this.hit + 0.012 && this.reloj - this.cordonT > 0.2) {
      this.cordonT = this.reloj;
      this.evento({ t: "golpe", tipo: "lomo", f: clamp((hit - 0.02) / 0.08, 0, 1) });
    }
    this.hit = hit;

    // Ambiente: una vez por segundo se mira cuánto hay construido alrededor.
    const q = d.q || {};
    if ((this.zonaT -= dt) <= 0) {
      this.zonaT = 1;
      // 60 m: en la 9 de Julio (140 m de ancho) a 35 m no hay ni un edificio. Cuesta 0,2-0,4 ms.
      let casas = 0,
        edificios = 0;
      try {
        this.muros = d.world.obstacles(p.x, p.z, 60);
        for (const o of this.muros)
          if (o[4] === 0.1) casas++;
          else if (o[4] === 0.15) edificios++;
      } catch {}
      const autos = (d.city?.cars || []).filter((c) => Math.hypot(c.x - p.x, c.z - p.z) < 150).length;
      const centro = (d.world?.district?.parts?.size || 0) > 0 && edificios > 10;
      this.medida = { casas, edificios, autos, kind: q.kind, centro };
      this.mezcla = zona(this.medida);
    }

    // Lo que devuelve la calle, unas ocho veces por segundo: a 100 km/h son 3,5 m.
    if ((this.calleT = (this.calleT ?? 0) - dt) <= 0) {
      this.calleT = 0.12;
      const M = this.medida || {},
        techo = d.world?.techo?.(p.x, p.z, p.lift || 0) ?? Infinity;
      this.calle = {
        // En un puente o una autopista elevada las paredes quedan abajo.
        ...paredes((p.lift || 0) > 3 ? [] : this.muros || [], p.x, p.z, p.h),
        cerrado: clamp((M.edificios || 0) / 30 + (M.casas || 0) / 420, 0, 1),
        tunel: techo < Infinity ? clamp(1 - (techo - d.world.height(p.x, p.z) - (p.lift || 0) - 5) / 4, 0, 1) : 0,
      };
    }

    // Tránsito cercano: aceleración de cada auto (para la carga del motor) y las voces.
    const cars = d.city?.cars || [];
    const lista = [];
    for (const c of cars) {
      const v0 = this.previo.get(c.id) ?? c.v;
      this.previo.set(c.id, c.v);
      lista.push({ id: c.id, x: c.x, z: c.z, vx: c.vx, vz: c.vz, v: c.v, kind: c.kind, a: dt > 0 ? (c.v - v0) / dt : 0, rpm: c.rpm, gas: c.gas, c });
    }
    if (this.previo.size > 200) this.previo.clear();
    this.cruces(lista, p, dt);
    const cam = d.camera;
    const dir = cam?.getWorldDirection ? cam.getWorldDirection((this.ojo ??= cam.position.clone())) : { x: Math.sin(p.h), z: -Math.cos(p.h) };
    const l = Math.hypot(dir.x, dir.z) || 1;
    const o = { x: cam?.position.x ?? p.x, z: cam?.position.z ?? p.z, vx: p.vx, vz: p.vz, fx: dir.x / l, fz: dir.z / l };
    const vs = voces(lista, o, this.sonando);
    this.sonando = new Set(vs.map((v) => v.id));
    this.bocinazos(lista, o, p, speed);

    const { chirrido, abs, arrastre } = cubiertas(p, keys, speed);
    const vereda = !d.road && Math.min(...(d.piso || [0])) > 0.08;
    // Sin el worklet (Chromium sin audio, o todavía cargando) no hay a quién mandarle el estado.
    if (!this.nodo) return;
    this.nodo.port.postMessage({
      estado: {
        rpm: p.motor?.calado ? 1 : p.rpm || 850, // calado (caja.js): no suena
        // Del modelo del garaje (physics.js specFor): cada uno con su motor (motores.js, AUTOS); la Hilux es diésel.
        auto: p.spec?.name || "",
        diesel: !!p.spec?.diesel,
        corte: p.spec?.cut || 6800,
        escape: p.spec?.escape || 0,
        turbo: !!p.spec?.turbo,
        carga: p.drift ? (keys.KeyW || (keys.KeyS && p.gear < 0) ? 1 : 0) : p.throttle || 0,
        cambio: (p.shift || 0) > 0,
        marcha: p.gear,
        v: speed,
        mojado: d.mojado || 0,
        calle: this.calle,
        piso: piso({ lift: p.lift, estacion: d.estacion, road: d.road, seg: q.seg, kind: q.kind, vereda }),
        chirrido,
        abs,
        arrastre,
        roce,
        bocina: !!keys.KeyQ,
        ...oido(d.cam),
        zona: this.mezcla,
        lluvia: d.lluvia || 0,
        soplo: d.soplo || 0, // el viento de afuera (weather.js), aunque el auto esté parado
        sirena: d.sirena || null,
        voces: vs,
      },
      eventos: this.eventos,
    });
    this.eventos = [];
  }

  // El golpe de aire del que se cruza o se pasa de cerca: suena en el cuadro en que queda a la par.
  cruces(lista, p, dt) {
    const s = Math.sin(p.h),
      c = Math.cos(p.h),
      antes = this.aLaPar || new Map(),
      ahora = (this.aLaPar = new Map());
    for (const o of lista) {
      const dx = o.x - p.x,
        dz = o.z - p.z;
      if (Math.abs(dx) > 40 || Math.abs(dz) > 40) continue;
      const ade = dx * s - dz * c,
        lado = dx * c + dz * s,
        era = antes.get(o.id);
      ahora.set(o.id, ade);
      if (era === undefined || era * ade > 0 || Math.abs(lado) > 6 || !dt) continue;
      const v = Math.abs(era - ade) / dt,
        grande = (o.c?.half || 2.2) > 3.7; // colectivos y camiones
      if (v < 11 || v > 120 || o.kind === "bici") continue;
      this.evento({ t: "paso", f: clamp((v / 55) * (1.35 - Math.abs(lado) / 6) * (grande ? 1.7 : 1), 0, 1), grande, pan: clamp(lado / 4, -1, 1) * 0.8 });
    }
  }

  // Bocinazos del tránsito: el que choqué toca bocina enojado; el que quedó parado detrás mío
  // mientras yo estoy quieto, después de unos segundos, también (cada uno cada 8 s como mucho).
  // Un "¡eh!" o un "¡uy!" de los que se asustan en la vereda (gente.js, events), a lo sumo uno cada 0,5 s.
  gritos(eventos, cam) {
    for (const e of eventos) {
      const dx = e.x - cam.position.x,
        dz = e.z - cam.position.z,
        d = Math.hypot(dx, dz) || 1;
      if (d > 30 || this.reloj < (this.gritoAt || 0)) continue;
      this.gritoAt = this.reloj + 0.5;
      const m = cam.matrixWorld.elements; // la primera columna: la derecha de la cámara
      this.evento({ t: "grito", uy: e.t === "susto", tono: 120 + ((e.id * 53) % 120), pan: clamp((dx * m[0] + dz * m[2]) / d, -1, 1) * 0.8, gan: Math.min(0.25, 1.6 / (d + 3)), lp: Math.max(1500, 6000 / (1 + d / 25)) });
    }
  }
  bocinazos(lista, o, p, speed) {
    for (const { c } of lista) {
      // Lo que pidió city.js vale para este cuadro: lejos o recién tocada, se pierde.
      const pedida = c.horn;
      c.horn = null;
      const d = Math.hypot(c.x - o.x, c.z - o.z);
      // El soplido de las puertas del colectivo (colectivos.js): también si se lo perdió por lejos.
      const soplo = c.aire;
      c.aire = 0;
      if (d > 40) continue;
      if (soplo) this.evento({ t: "puerta", pan: clamp(((c.x - o.x) * -o.fz + (c.z - o.z) * o.fx) / (d || 1), -1, 1) * 0.85, gan: Math.min(0.12, 0.7 / (d + 4)) * soplo });
      const ultimo = this.enojo.get(c.id) ?? -99;
      if (this.reloj - ultimo < 8) continue;
      let patron = null;
      if (c.state === "crash") patron = Math.random() < 0.5 ? [1.1] : [0.18, 0.1, 0.18, 0.1, 0.7];
      // La que pide city.js (física): frenó de golpe por un choque o quedó parado detrás de uno.
      else if (pedida) patron = pedida;
      else if (speed < 0.5 && c.stuck > 3) {
        const fx = Math.sin(c.h),
          fz = -Math.cos(c.h),
          ax = p.x - c.x,
          az = p.z - c.z,
          ade = ax * fx + az * fz,
          lado = Math.abs(ax * -fz + az * fx);
        if (ade > 2 && ade < 14 && lado < 2.2) patron = [0.16, 0.12, 0.3];
      }
      if (!patron) continue;
      this.enojo.set(c.id, this.reloj);
      const dx = (c.x - o.x) / (d || 1),
        dz = (c.z - o.z) / (d || 1);
      const f1 = 380 + 140 * Math.random();
      this.evento({
        t: "bocinazo",
        // Después del choque tarda un momento en reaccionar: un silencio adelante.
        patron: c.state === "crash" ? [0.001, 0.5 + Math.random() * 0.6, ...patron] : patron,
        pan: clamp(dx * -o.fz + dz * o.fx, -1, 1) * 0.85,
        gan: Math.min(0.35, 2 / (d + 3)),
        lp: Math.max(1500, 9000 / (1 + d / 25)),
        f1,
        f2: f1 * 1.22,
      });
    }
    if (this.enojo.size > 100) this.enojo.clear();
  }
}
