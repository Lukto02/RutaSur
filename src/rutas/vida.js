// Vida de ruta: nafta, peajes, controles policiales y goma pinchada. Acá está sólo la lógica (vida.test.js); las
// piezas que se ven están en vida-piezas.js y los lugares de los peajes en public/peajes.json. Nada cuesta plata: son
// situaciones para manejar. Se juega con parar en el lugar y, a lo sumo, la E. El porqué de cada número, en
// docs/DISENO-vida-de-ruta.md.
import { clamp, specFor, torque } from "../fisica/physics.js";
import { manual } from "../fisica/caja.js";
import { paso } from "../transito/peaje-transito.js";
import { suma } from "../vehiculos/garaje.js";

export const OPCIONES = { nafta: "real", peajes: true, telepase: true, controles: true, gomas: "golpes" };
// Cuánto más rápido baja el tanque: con el consumo de verdad un tanque son cinco horas de juego.
const RITMO = { no: 0, real: 1, rapida: 5 };
// Litros. El que no está (el sedán de siempre), 50.
export const TANQUE = { gol: 55, p208: 50, r12: 50, corolla: 55, hilux: 80, hilux4x4: 80, p504: 56, furgon: 50 };
suma(TANQUE, "tanque");
const RESERVA = 0.12,
  BIDON = 5,
  AUXILIO = 10; // lo que trae el auxilio mecánico
const RUEDAS = ["delantera izquierda", "delantera derecha", "trasera izquierda", "trasera derecha"];

// Peaje: el lector del telepase está a 26 m y la barrera tarda 0,8 s; a más de 50 km/h no llega a abrir.
export const PEAJE = { lector: 26, max: 50 / 3.6, abre: 0.8, rompe: 2.5, repone: 120 };
// Control: 40 en el cartel, se tolera hasta 65; pasar sin parar cuando te lo pidieron es evadirlo.
export const CONTROL = { adelante: [560, 680], aviso: 330, seña: 110, tolera: 65 / 3.6, suerte: 0.35, primero: [8, 14], cada: [18, 32] };

/**
 * Litros por segundo. Lo que entrega el motor más lo que gasta en girar (roce y bombeo, según cilindrada y vueltas),
 * sobre el rendimiento de adentro del cilindro. La cilindrada sale del par de fábrica, o de la ficha (litros) si da poco para lo que cubica;
 * rinde: contra un motor de hoy, los de poca compresión y carburador. throttle: 0 a 1.
 */
export function consumo(C, throttle, rpm) {
  const base = C.tune ? specFor(C.name) : C,
    peak = Math.max(...base.torque.map((t) => t[1])),
    V = (base.litros || peak / (C.diesel ? 160 : 90)) / 1000,
    n = Math.max(rpm || 0, C.idle),
    stage = C.tune?.motor || 0;
  // Soltando con el motor arriba, la inyección corta.
  if (throttle < 0.02 && n > 1500) return 0;
  const out = throttle * torque(n, C) * n * (Math.PI / 30),
    roce = (1.25e5 + 22 * n) * (1 + 0.12 * stage) * V * (n / 120) + 700,
    // El preparado va siempre con la mezcla más rica, y a fondo se enriquece más todavía.
    rica = [1, 1.1, 1.25, 1.35][stage] + clamp((throttle - 0.75) / 0.25, 0, 1) * [0.08, 0.1, 0.12, 0.2][stage];
  return ((out + roce) * rica) / ((base.rinde || 1) * (C.diesel ? 0.43 * 35.8e6 : 0.38 * 32.2e6));
}

const parado = (p) => Math.hypot(p.vx, p.vz) < 0.35;
const nivel = (p) => p.spec?.name || "sedan";
/** ¿El auto está al lado de un surtidor de esta estación? */
export function enSurtidor(site, x, z) {
  if (!site || site.taller || !site.islands) return false;
  const [a, b] = site.local(x, z);
  return site.islands().some(([i, j]) => Math.abs(a - i) < 3.7 && Math.abs(b - j) < 4.8);
}
// Lugar de (x, z) visto desde el carril: adelante (se pasó la barrera) y a la derecha.
const desde = (l, x, z) => [(x - l.x) * l.ux + (z - l.z) * l.uz, -(x - l.x) * l.uz + (z - l.z) * l.ux];

export class Vida {
  constructor({ random = Math.random, storage = null, options = {} } = {}) {
    this.r = random;
    this.storage = storage;
    this.options = { ...OPCIONES, ...options };
    this.tanques = {};
    this.bidon = this.auxilio = true;
    try {
      const s = JSON.parse(storage?.getItem("vida") || "{}");
      for (const [k, v] of Object.entries(s.tanques || {})) if (Number.isFinite(v)) this.tanques[k] = clamp(v, 0, TANQUE[k] || 50);
      this.bidon = s.bidon !== false;
      this.auxilio = s.auxilio !== false;
    } catch {}
    this.eventos = []; // para main.js: { t: "barrera" | "marcar", ... }
    this.gasto = 9; // litros cada 100 km de los últimos kilómetros
    this.proximo = this.entre(CONTROL.primero) * 60;
    this.control = null;
    this.goma = null; // { i, k (0 a 1, cuánto se desinfló), t }
    this.sinPinchar = 0;
    this.tarea = null; // { id, t, total }
    this.reloj = this.quieto = this.guardar = 0;
    this.mostrar = null;
  }
  entre([a, b]) {
    return a + (b - a) * this.r();
  }
  /** Cambia un ajuste. Apagar algo lo deshace en el momento. */
  set(k, v) {
    this.options[k] = v;
    if (k === "nafta" && !RITMO[v]) this.seco = false;
    if (k === "gomas" && v === "no" && this.goma) this.arreglar();
    if (k === "controles" && !v) this.control = null;
  }
  save() {
    try {
      this.storage?.setItem("vida", JSON.stringify({ tanques: this.tanques, bidon: this.bidon, auxilio: this.auxilio }));
    } catch {}
  }
  get hud() {
    return this.mostrar;
  }
  /** Las teclas que le llegan al auto: sin nafta, el acelerador no hace nada (pero suelta los frenos para empujarlo). */
  mandos(keys) {
    const p = this.p;
    if (!this.seco || !p) return keys;
    if (p.drift) return { ...keys, KeyW: false, KeyS: keys.KeyS && p.vx * Math.sin(p.h) - p.vz * Math.cos(p.h) > 0.3 };
    // Sin empujar, con el freno de mano puesto: si no, seguía rodando diez segundos y no dejaba usar el bidón.
    if (!keys.KeyW && !keys.KeyS && this.v < 2) return { ...keys, Space: true };
    // Con la caja en la mano (caja.js) el acelerador es siempre la W, también marcha atrás.
    return p.gear < 0 && !manual(p) ? { ...keys, frena: 0 } : { ...keys, gas: 0 };
  }
  /** La E, o tocar el cartel de la acción. */
  usar() {
    const a = this.accion;
    if (!a || this.tarea) return false;
    if (a.id === "marcar") this.eventos.push({ t: "marcar", ...a.lugar });
    else this.tarea = { id: a.id, t: 0, total: { goma: 6, bidon: 3, auxilio: 10, grua: 10 }[a.id] };
    return true;
  }

  tick(dt, ctx) {
    const p = ctx?.p;
    if (!(dt > 0) || !p || !Number.isFinite(p.x + p.z + p.vx + p.vz)) return;
    this.reloj += dt;
    this.ctx = ctx;
    // Otro viaje: las coordenadas son otras.
    if (ctx.world !== this.mundo) this.control = this.cerca = null;
    this.mundo = ctx.world;
    this.say = ctx.say || (() => {});
    this.v = Math.hypot(p.vx, p.vz);
    if (p !== this.p || (this.goma && nivel(p) !== this.modelo)) this.nuevo(p);
    this.modelo = nivel(p);
    this.quieto = parado(p) ? this.quieto + dt : 0;
    this.sitio = this.v < 15 ? ctx.world?.station?.(p.x, p.z) : null;
    this.accion = null;
    this.aviso = "";
    this.nafta(dt, p, ctx);
    this.pinchaduras(dt, p, ctx);
    this.peajes(dt, p, ctx);
    this.controles(dt, p, ctx);
    this.trabajar(dt, p);
    // La E de este cuadro. En el taller es para entrar (main.js).
    const e = !!ctx.keys?.KeyE;
    if (e && !this.tecla) this.usar();
    this.tecla = e;
    if ((this.guardar += dt) > 15) {
      this.guardar = 0;
      this.save();
    }
    this.armarHud(p);
  }
  // Otro auto, o el mismo que volvió a aparecer: con las gomas sanas, como se le arreglan las abolladuras.
  nuevo(p) {
    if (this.p === p) this.arreglar();
    if (this.p?.push && this.empuja) this.p.push = null;
    this.empuja = false;
    this.goma = this.tarea = null;
    this.p = p;
  }
  // Lo que lleva tiempo con el auto quieto. Si se mueve, se corta.
  trabajar(dt, p) {
    const t = this.tarea;
    if (!t) return;
    if (!parado(p) || (t.id === "goma" ? !this.goma : t.id !== "grua" && !this.seco)) return void (this.tarea = null);
    this.accion = null;
    t.t += dt;
    if (t.t < t.total) return;
    this.tarea = null;
    if (t.id === "bidon" || t.id === "auxilio") {
      if (t.id === "bidon") this.bidon = false;
      this.cargar(p, t.id === "bidon" ? BIDON : AUXILIO);
      this.seco = false;
      this.say(t.id === "bidon" ? "Cargaste el bidón · " + BIDON + " litros" : "El auxilio te dejó " + AUXILIO + " litros", 2600);
    } else {
      if (t.id === "goma") this.auxilio = false;
      this.arreglar();
      this.say(t.id === "goma" ? "Goma cambiada · Reponé el auxilio en una estación o un taller" : "El auxilio te cambió la goma", 3200);
    }
    this.save();
  }

  // ---------- Nafta ----------
  cargar(p, litros) {
    const k = nivel(p);
    this.tanques[k] = clamp((this.tanques[k] ?? 0) + litros, 0, TANQUE[k] || 50);
  }
  nafta(dt, p, ctx) {
    const ritmo = RITMO[this.options.nafta] || 0,
      k = nivel(p),
      total = TANQUE[k] || 50;
    if (!ritmo) {
      this.seco = false;
      return this.empujar(p, ctx, false);
    }
    this.tanques[k] ??= total * (0.55 + 0.4 * this.r());
    const C = p.spec || specFor(k),
      gas = p.drift ? +!!ctx.keys?.KeyW : p.throttle || 0,
      q = this.seco ? 0 : consumo(C, gas, p.rpm);
    this.tanques[k] = Math.max(0, this.tanques[k] - q * ritmo * dt);
    // Promedio de los últimos ~4 km, para la autonomía.
    if (this.v > 2) {
      const f = 1 - Math.exp((-this.v * dt) / 4000);
      this.gasto = clamp(this.gasto + ((q / this.v) * 1e5 - this.gasto) * f, 3, 90);
    }
    let left = this.tanques[k];
    // Al lado del surtidor se carga solo.
    const surtidor = this.quieto > 0.8 && enSurtidor(this.sitio, p.x, p.z);
    if (surtidor && left < total - (this.cargando ? 0 : 1)) {
      this.cargando = true;
      this.cargar(p, 7 * dt);
      left = this.tanques[k];
      this.seco = false;
      if (left >= total) {
        this.say("Tanque lleno", 1800);
        this.cargando = false;
        this.save();
      }
    } else this.cargando = false;
    if (left <= 0 && !this.seco) {
      this.seco = true;
      this.say("Te quedaste sin nafta", 3000);
      this.save();
    }
    const reserva = left / total < RESERVA;
    if (reserva && !this.avisado && !this.cargando && !this.seco) this.say("Reserva · Quedan " + Math.round(this.autonomia(p)) + " km", 3200);
    this.avisado = reserva;
    if (this.seco) {
      this.aviso = "Sin nafta · empujalo con W";
      if (parado(p)) this.accion = this.bidon ? { id: "bidon", texto: "Echarle el bidón" } : { id: "auxilio", texto: "Llamar al auxilio" };
    } else if (reserva && !this.cargando) {
      const s = this.estacion(p, ctx);
      this.aviso = s ? "Reserva · " + s.name + " a " + (s.d < 950 ? Math.round(s.d / 50) * 50 + " m" : (s.d / 1000).toFixed(1).replace(".", ",") + " km") : "Reserva";
      if (s && !ctx.marcado && s.d > 60) this.accion = { id: "marcar", texto: "Marcar la estación más cercana", lugar: s };
    }
    this.empujar(p, ctx, this.seco);
  }
  autonomia(p) {
    return ((this.tanques[nivel(p)] || 0) / this.gasto / (RITMO[this.options.nafta] || 1)) * 100;
  }
  // La más cercana de lo que está cargado (un par de kilómetros a la redonda). Se busca una vez por segundo.
  estacion(p, ctx) {
    if (this.reloj < (this.buscarEn || 0)) return this.cerca;
    this.buscarEn = this.reloj + 1;
    let best = null;
    for (const t of ctx.world?.tiles?.values?.() || [])
      for (const s of t.stations || []) {
        const d = Math.hypot(s.x - p.x, s.z - p.z);
        if (!s.taller && (!best || d < best.d)) best = { x: s.x, z: s.z, d, name: s.brand || "Estación" };
      }
    return (this.cerca = best);
  }
  // Sin nafta: se empuja a paso de hombre, para adelante o para atrás (rigid.js suma p.push).
  empujar(p, ctx, si) {
    const k = ctx.keys || {},
      dir = si ? +!!k.KeyW - !!k.KeyS : 0,
      s = Math.sin(p.h),
      c = -Math.cos(p.h),
      u = (p.vx * s + p.vz * c) * dir;
    if (!dir || u < -0.3 || this.v > 3) {
      if (this.empuja) p.push = null;
      this.empuja = false;
      return;
    }
    this.empuja = true;
    // Hasta 1,5 m/s; 900 N alcanzan para una pendiente de 5 %.
    const F = clamp((1.5 - u) * 1500, 0, 900) * dir;
    if (p.drift) {
      p.vx = s * 1.5 * dir;
      p.vz = c * 1.5 * dir;
    } else p.push = [s * F, 0, c * F];
  }

  // ---------- Goma ----------
  pinchar(i, rapido, why) {
    const p = this.p;
    if (this.goma || p.drift) return false;
    this.goma = { i, k: 0, t: rapido ? 0.7 : 6, why };
    this.sinPinchar = 0;
    this.say((rapido ? "Reventaste" : "Pinchaste") + " la " + RUEDAS[i] + " · Orillate en la banquina", 3500);
    return true;
  }
  arreglar() {
    this.goma = null;
    if (this.p?.rueda) for (const r of this.p.rueda) Object.assign(r, { agarre: 1, arrastre: 0, radio: 1 });
  }
  pinchaduras(dt, p, ctx) {
    const modo = this.options.gomas;
    // En el taller, y parado en una estación, el auxilio vuelve a estar.
    if (this.sitio && this.quieto > 0.8 && (this.sitio.taller || enSurtidor(this.sitio, p.x, p.z)) && (!this.auxilio || !this.bidon || (this.goma && this.sitio.taller))) {
      if (this.goma && this.sitio.taller) this.arreglar();
      const que = [!this.auxilio && "auxilio", !this.bidon && "bidón"].filter(Boolean).join(" y ");
      this.auxilio = this.bidon = true;
      this.say(que ? "Repusiste " + que : "Goma arreglada", 2000);
      this.save();
    }
    this.sinPinchar += dt;
    if (modo !== "no" && !p.drift && !this.goma) {
      const g = ctx.golpe || 0,
        v = this.v;
      // Un cordón a más de ~45 km/h (golpe: los m/s que le sacó a la rueda, rigid.js p.curb).
      if (g > 2.6 && this.reloj > (this.golpeEn || 0)) {
        this.golpeEn = this.reloj + 0.5;
        if (this.sinPinchar > 20 && this.r() < clamp((g - 2.2) / 3.5, 0, 0.7)) {
          const e = p.rb?.wheels?.map((w) => w.e) || [0, 1, 0, 0];
          this.pinchar(e.indexOf(Math.max(...e)), true, "golpe");
        }
      }
      // Ripio a más de 80, y el clavo del azar: como mucho una cada diez minutos.
      if (!this.goma && this.sinPinchar > 600 && v > 5) {
        const i = p.surface?.indexOf("ripio") ?? -1,
          goma = p.spec?.tune?.gomas,
          piedra = i >= 0 && v > 22 ? ((v - 22) / 11 / 25000) * (goma === 4 ? 0.35 : goma > 1 ? 2 : 1) : 0,
          clavo = modo === "todo" ? 1 / 350000 : 0;
        if (this.r() < (piedra + clavo) * v * dt) this.pinchar(Math.floor(this.r() * 4) % 4, false, piedra ? "ripio" : "azar");
      }
    }
    const G = this.goma;
    if (!G) return;
    G.k = Math.min(1, G.k + dt / G.t);
    p.rueda ??= RUEDAS.map(() => ({ agarre: 1, arrastre: 0, radio: 1 }));
    // Desinflada del todo (rigid.js): 55 % menos de agarre, 4 cm más baja y frenando un 9 % de su carga, que tira para ese lado.
    Object.assign(p.rueda[G.i], { agarre: 1 - 0.55 * G.k, arrastre: 0.09 * G.k, radio: 1 - 0.14 * G.k });
    if (this.seco) return;
    this.aviso = "Goma pinchada · " + RUEDAS[G.i];
    if (!parado(p)) return;
    if (this.orillado(p, ctx)) this.accion = this.auxilio ? { id: "goma", texto: "Cambiar la goma" } : { id: "grua", texto: "Pedir auxilio" };
    else this.aviso = "Goma pinchada · salí del carril para cambiarla";
  }
  // En la banquina, o en una calle donde alcanza con arrimarse.
  orillado(p, ctx) {
    if (this.sitio) return true;
    const q = ctx.world?.nearest?.(p.x, p.z, 12, p.lift || 0);
    if (!q?.w || ["minor", "service", "track"].includes(q.kind)) return true;
    return q.d > q.w / 2 - (q.kind === "tertiary" || q.kind === "secondary" ? 1.7 : 0.6);
  }

  // ---------- Peajes ----------
  peajes(dt, p, ctx) {
    this.barreras = [];
    if (!this.options.peajes) return;
    const L = (p.spec?.len ?? 4.45) / 2,
      cars = ctx.cars || ctx.police?.city?.cars || [],
      fx = Math.sin(p.h),
      fz = -Math.cos(p.h);
    for (const T of ctx.tolls || []) {
      const dx = T.x - p.x,
        dz = T.z - p.z,
        d = Math.hypot(dx, dz);
      if (d > 700) {
        T.dicho = false;
        for (const l of T.lanes) l.roto = null;
        continue;
      }
      const along = Math.abs(dx * T.ux + dz * T.uz),
        side = Math.abs(-dx * T.uz + dz * T.ux);
      if (!T.dicho && d < 480 && d > 40 && this.v > 8 && side < 60 && dx * p.vx + dz * p.vz > 0.8 * d * this.v && Math.abs(p.vx * T.ux + p.vz * T.uz) > 0.8 * this.v && T.lanes.some((l) => l.ux * p.vx + l.uz * p.vz > 0)) {
        T.dicho = true;
        this.say((T.name ? "Peaje " + T.name : "Peaje") + " a " + Math.round(d / 50) * 50 + " m · " + (this.options.telepase ? "Pasá a 40" : "Pará en la cabina"), 3500);
      }
      if (along > 300) continue;
      for (const l of T.lanes) {
        const [a, r] = desde(l, p.x, p.z),
          u = p.vx * l.ux + p.vz * l.uz,
          mio = Math.abs(r) < l.half && fx * l.ux + fz * l.uz > 0.5;
        if (l.roto !== null && l.roto !== undefined && this.reloj - l.roto > PEAJE.repone && d > 150) l.roto = null;
        const roto = l.roto !== null && l.roto !== undefined;
        let abrir = false;
        if (mio && a > -PEAJE.lector && a < L + 1.5) {
          if (this.options.telepase) l.pago ||= u <= PEAJE.max && a + L < 0;
          else if (a > -9 && a + L < 0.5) {
            l.t = this.v < 0.7 ? (l.t || 0) + dt : 0;
            if (l.t > 1 && !l.pago) {
              l.pago = true;
              this.say("Buen viaje", 1200);
            }
          }
          abrir = !!l.pago;
        } else {
          l.pago = false;
          l.t = 0;
        }
        // El tránsito: con telepase al llegar y en efectivo cuando pagó (peaje-transito.js).
        for (const c of cars) {
          if (!paso(c, l)) continue;
          const [b, q] = desde(l, c.x, c.z);
          if (Math.abs(q) < l.half + 0.4 && b > -(10 + 1.7 * (c.v || 0)) && b < (c.len || 4.5) + 1 && (c.vx || 0) * l.ux + (c.vz || 0) * l.uz > -0.2 && Math.sin(c.h || 0) * l.ux - Math.cos(c.h || 0) * l.uz > 0.3) abrir = true;
        }
        l.open = clamp((l.open || 0) + (abrir ? dt : -dt) / PEAJE.abre, 0, 1);
        if (roto || l.open > 0.7 || Math.abs(r) > l.half + 0.9) continue;
        // Con la trompa (o la cola, de contramano o marcha atrás) en la barrera cerrada.
        const reach = Math.abs(fx * l.ux + fz * l.uz) * L + Math.abs(fx * l.uz - fz * l.ux) * 0.85,
          choca = Math.abs(a) < reach + this.v * dt * 1.5 + 0.05 && a * u < 0;
        if (this.v < PEAJE.rompe) this.barreras.push(l);
        else if (choca) {
          l.roto = this.reloj;
          l.lado = Math.sign(u);
          l.golpe = this.v;
          this.eventos.push({ t: "barrera", v: this.v, x: l.x + -l.uz * clamp(r, -l.half, l.half), z: l.z + l.ux * clamp(r, -l.half, l.half), n: [-l.ux * Math.sign(u), -l.uz * Math.sign(u)] });
          this.say("Rompiste la barrera", 2200);
          ctx.police?.offence?.("peaje", 1);
        }
      }
    }
  }
  /** Las barreras bajas cerca del auto, sólidas mientras se va despacio (más rápido se rompen): cápsulas de collide.js. */
  solids(out = []) {
    for (const l of this.barreras || []) out.push([l.x + l.uz * l.half, l.z - l.ux * l.half, l.x - l.uz * l.half, l.z + l.ux * l.half, 0.06]);
    return out;
  }

  // ---------- Controles ----------
  controles(dt, p, ctx) {
    const police = ctx.police,
      c = this.control;
    if (!this.options.controles || !police?.on) return void (this.control = null);
    if (!c) {
      // Cuenta sólo el tiempo andando por ruta, y no se junta con otra cosa.
      if (this.v < 16 || police.level || police.held > 0 || p.drift) return;
      this.proximo -= dt;
      if (this.proximo > 0 || this.goma || this.seco || this.reloj < (this.probar || 0)) return;
      this.probar = this.reloj + 2;
      if ((ctx.tolls || []).some((T) => Math.hypot(T.x - p.x, T.z - p.z) < 1100)) return;
      this.control = this.ubicar(p, ctx);
      if (this.control) this.proximo = this.entre(CONTROL.cada) * 60;
      return;
    }
    const dx = p.x - c.x,
      dz = p.z - c.z,
      d = Math.hypot(dx, dz),
      a = dx * c.ux + dz * c.uz,
      r = Math.abs(-dx * c.uz + dz * c.ux),
      u = p.vx * c.ux + p.vz * c.uz;
    c.d = d;
    c.edad += dt;
    // El patrullero entra recién adentro de lo que city.js mantiene; a esa distancia es un punto.
    const reach = Math.min(420, (police.city?.reach ?? 450) - 25);
    if (!c.cop && d < reach && police.post) c.cop = police.post(c.patrol) || null;
    if (d > 760 || (c.listo && d > 330) || (c.edad > 240 && d > 300)) {
      police.unpost?.(c.cop);
      this.control = null;
      return;
    }
    if (police.level) c.listo = true; // ya te corren por otra cosa
    if (c.listo || a > 40 || r > 40) return;
    if (!c.dicho && d < CONTROL.aviso && u > 3) {
      c.dicho = true;
      this.say("Control policial adelante · Máxima 40", 3200);
    }
    if (a > -CONTROL.seña && !c.mirado && u > 0) {
      c.mirado = true;
      c.motivo = this.motivo(p, ctx);
      c.parar = !!c.motivo || this.r() < CONTROL.suerte;
      this.say(c.parar ? "Te hacen seña · Pará al lado del agente" : "Te hacen seña · Seguí despacio", 3200);
    }
    if (!c.mirado) return;
    c.quien = c.parar ? "alto" : "pase";
    if (a > -25 && a < 6) c.max = Math.max(c.max || 0, u);
    if (c.parar) {
      this.aviso = "Control policial · pará al lado del agente";
      if (a > -16 && a < 7 && r < 9 && parado(p)) {
        c.t = (c.t || 0) + dt;
        this.aviso = "Control policial · un momento";
        c.k = Math.min(1, c.t / (c.motivo ? 3.5 : 2.2));
        if (c.k >= 1) {
          c.parar = false;
          c.k = 0;
          c.quien = "pase";
          this.say(c.motivo ? c.motivo + " · Arreglalo en un taller" : "Todo en orden · Buen viaje", 3500);
        }
      } else c.k = 0;
    }
    if (a > 11) {
      c.listo = true;
      c.k = 0;
      if (c.parar || c.max > CONTROL.tolera) {
        police.offence?.("control", 1);
        if (c.cop) police.engage?.(c.cop);
        c.quien = "corre";
      }
    }
  }
  /** Hasta cuánto puede ir un auto del tránsito (m/s) al lado del control (en los peajes, peaje-transito.js). city.js, drive. */
  despacio(c) {
    let v = Infinity;
    const s = Math.sin(c.h),
      co = -Math.cos(c.h),
      slow = (x, z, near, vt) => {
        const f = (x - c.x) * s + (z - c.z) * co,
          r = Math.abs(-(x - c.x) * co + (z - c.z) * s);
        if (f > -near && f < 220 && r < 14) v = Math.min(v, Math.sqrt(vt * vt + 3.6 * Math.max(0, f - near)));
      };
    const k = this.control;
    if (k && s * k.ux + co * k.uz > 0.8) slow(k.x, k.z, 25, 11);
    return v;
  }
  // Lo que miran: luces de noche, golpes muy visibles y escape libre.
  motivo(p, ctx) {
    const D = p.damage,
      h = ctx.hour ?? 12;
    if ((h > 19.5 || h < 6.7) && D?.lamps && D.lamps[0] + D.lamps[1] > 0) return "Tenés una luz quemada";
    if (D && (D.engine > 0.35 || D.dents >= 4)) return "El auto está muy golpeado";
    if ((p.spec?.escape || 0) >= 0.95) return "El escape hace demasiado ruido";
    return "";
  }
  /** Un lugar en la ruta por la que vas, 560 a 680 m adelante: recto, a nivel y con la banquina libre. */
  ubicar(p, ctx) {
    const way = ctx.police.straight?.(p, this.entre(CONTROL.adelante)),
      e = way?.e;
    if (!e || e.dead || e.ramp || e.ring || e.high || e.narrow || e.lights || e.rank < 3 || e.rank >= 6 || e.speed < 75 / 3.6 || e.len < 70) return null;
    const from = clamp(way.left, 45, e.len - 25),
      t = way.dir > 0 ? from : e.len - from,
      ux = e.ux * way.dir,
      uz = e.uz * way.dir,
      x = e.ax + e.ux * t,
      z = e.az + e.uz * t,
      at = (f, s) => [x + ux * f - uz * s, z + uz * f + ux * s],
      w = ctx.world;
    if (w.tile && !w.tile(x, z)) return null;
    if (Math.hypot(x - p.x, z - p.z) < 380) return null; // la ruta dobla: se lo vería aparecer
    const lanes = e.oneway ? Math.max(1, e.lanes) : 1,
      lw = e.oneway ? e.w / lanes : e.w / 2,
      patrol = at(9, e.w / 2 + 2.1),
      base = w.height?.(x, z) ?? 0;
    for (const [f, s] of [[9, e.w / 2 + 2.1], [0, e.w / 2 + 1]]) {
      const [a, b] = at(f, s);
      if (Math.abs((w.height?.(a, b) ?? base) - base) > 0.7 || w.obstacles?.(a, b, 3).some((o) => Math.min(Math.hypot(o[0] - a, o[1] - b), Math.hypot(o[2] - a, o[3] - b)) < 3)) return null;
    }
    // Hasta dónde sigue derecho para atrás: ahí van los carteles.
    return { x, z, ux, uz, w: e.w, lane: e.w / 2 - lw / 2, corte: e.w / 2 - lw, mano: !!e.oneway && lanes > 1, atras: Math.min(150, from - 4), patrol: { x: patrol[0], z: patrol[1], h: Math.atan2(ux, -uz) - 0.12, e, dir: way.dir, t: from + 9 }, edad: 0, quien: "espera" };
  }

  armarHud(p) {
    const nafta = RITMO[this.options.nafta]
        ? { litros: this.tanques[nivel(p)], k: this.tanques[nivel(p)] / (TANQUE[nivel(p)] || 50), autonomia: this.autonomia(p), gasto: this.gasto, reserva: !!this.avisado, cargando: !!this.cargando }
        : null,
      t = this.tarea,
      TEXTO = { goma: "Cambiando la goma", grua: "Esperando al auxilio", auxilio: "Esperando al auxilio", bidon: "Echando el bidón" };
    const aviso = t ? TEXTO[t.id] : this.cargando ? "Cargando" : this.aviso,
      progreso = t ? t.t / t.total : this.cargando ? nafta.k : this.control?.k || null;
    this.mostrar = nafta || aviso || this.accion ? { nafta, aviso: aviso || "", accion: this.accion && { ...this.accion }, progreso, goma: this.goma?.i ?? null } : null;
  }
}
