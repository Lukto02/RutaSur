// Un avión que cada tanto aterriza y vuelve a despegar en el aeropuerto más cercano (aeropuerto.js). Es uno solo, el de avion.js:
// dos o tres mallas y ninguna cuenta por cuadro si no hay una pista larga a menos de 3 km.
import * as T from "three";
import { Lote } from "../hitos/hitos-kit.js";
import { avion } from "./avion.js";

const V = 66, // m/s en el aire, al final
  TOCA = 380, // m desde la cabecera
  PLANEO = Math.tan((3 * Math.PI) / 180),
  VIENE = 3600, // m antes de la cabecera donde aparece
  FRENA = 1.9,
  LENTO = 14,
  ACELERA = 2.3,
  ROTA = 74;
const suave = (t) => ((t = Math.max(0, Math.min(1, t))), t * t * (3 - 2 * t));

/** Cuánto dura cada parte en una pista de L metros. */
export function plan(L) {
  const planea = (VIENE + TOCA) / V,
    frena = (V - LENTO) / FRENA,
    hasta = TOCA + (V * V - LENTO * LENTO) / 2 / FRENA,
    rueda = Math.max(0, L - 70 - hasta) / LENTO,
    corre = ROTA / ACELERA;
  return { planea, frena, hasta, rueda, gira: 11, espera: 14, corre, sube: 62, total: planea + frena + rueda + 25 + corre + 62 };
}
/**
 * Dónde está a los t segundos: { s: m desde la cabecera, h: alto, nariz: rad para arriba, giro: 0 a π, gas: 0 a 1, v } o null si ya se fue.
 */
export function vuelo(t, L) {
  const p = plan(L);
  if (t < 0 || t > p.total) return null;
  if (t < p.planea) {
    const s = -VIENE + V * t,
      falta = TOCA - s;
    // Los últimos 300 m, la restablecida: la bajada se acuesta y la nariz sube.
    const h = falta > 300 ? (falta - 150) * PLANEO : (falta * falta * PLANEO) / 600;
    return { s, h, nariz: 0.03 + 0.07 * suave(1 - falta / 400), giro: 0, gas: 0.4 - 0.25 * suave(1 - falta / 250), v: V };
  }
  t -= p.planea;
  if (t < p.frena) return { s: TOCA + V * t - (FRENA * t * t) / 2, h: 0, nariz: 0.1 * (1 - suave(t / 4)), giro: 0, gas: t > 2 && t < 14 ? 0.75 : 0.15, v: V - FRENA * t };
  t -= p.frena;
  if (t < p.rueda) return { s: p.hasta + LENTO * t, h: 0, nariz: 0, giro: 0, gas: 0.15, v: LENTO };
  t -= p.rueda;
  const fin = p.hasta + LENTO * p.rueda;
  if (t < p.gira) return { s: fin, h: 0, nariz: 0, giro: Math.PI * suave(t / p.gira), gas: 0.2, v: 0 };
  t -= p.gira;
  if (t < p.espera) return { s: fin, h: 0, nariz: 0, giro: Math.PI, gas: 0.15 + 0.85 * suave((t - p.espera + 5) / 5), v: 0 };
  t -= p.espera;
  if (t < p.corre) return { s: fin - (ACELERA * t * t) / 2, h: 0, nariz: 0.13 * suave((t - p.corre + 3) / 3), giro: Math.PI, gas: 1, v: ACELERA * t };
  t -= p.corre;
  // La trepada: la pendiente entra de a poco en 8 s y queda en 9°.
  const s0 = fin - ROTA ** 2 / 2 / ACELERA,
    k = Math.tan((9 * Math.PI) / 180) * ROTA;
  return { s: s0 - ROTA * t, h: t < 8 ? (k * t * t) / 16 : k * (t - 4), nariz: 0.13 + 0.09 * suave(t / 6), giro: Math.PI, gas: 1 - 0.25 * suave((t - 12) / 20), v: ROTA };
}
/** La pista que se usa: la más larga pavimentada de un aeropuerto con plataforma; null si no da para un avión así. */
export function pistaDe(aero) {
  if (aero.puestos.length < 5) return null;
  const q = aero.pistas.filter((q) => q.s < 2 && !q.desp).sort((a, b) => b.L - a.L)[0];
  return q?.L >= 1750 ? q : null;
}

export class Vuelos {
  constructor(scene) {
    this.scene = scene;
    this.t = 25; // segundos hasta el primero
    this.mira = 0;
  }
  soltar() {
    if (this.root) {
      this.scene.remove(this.root);
      this.root.traverse((o) => o.geometry?.dispose());
    }
    if (this.aero) this.aero.movil = null;
    this.root = this.aero = this.pista = null;
    this.piso = undefined;
    this.callar();
  }
  update(dt, world, camera, sound) {
    if (world !== this.world) {
      this.soltar();
      this.world = world;
      this.t = 25;
    }
    if (!world?.aeropuertos?.length) return;
    const { x, z } = camera.position;
    if (!this.aero) {
      if ((this.mira -= dt) > 0) return;
      this.mira = 1;
      for (const a of world.aeropuertos) {
        const q = !a.lejos(x, z, 1500) && pistaDe(a);
        if (q) (this.aero = a), (this.pista = q);
      }
      if (!this.aero) return;
    }
    if (this.aero.lejos(x, z, 5000)) return this.soltar();
    this.t -= dt;
    if (this.t > 0) return;
    const q = this.pista,
      e = vuelo(-this.t, q.L);
    if (!e) {
      this.soltar();
      this.t = 45;
      return;
    }
    if (!this.root) this.armar();
    const alto = (s) => {
      const u = q.a[0] + q.tx * s,
        v = q.a[1] + q.tz * s;
      return world.tile(u, v) ? world.height(u, v) + 0.06 : null;
    };
    // La cabecera puede no estar cargada: la altura, de cualquier punto de la pista que sí.
    this.piso ??= [0.1, 0.3, 0.5, 0.7, 0.9].map((f) => alto(f * q.L)).find((y) => y !== null);
    const piso = alto(Math.max(0, Math.min(q.L, e.s)));
    if (piso !== null) this.piso = (this.piso ?? piso) + Math.max(-dt, Math.min(dt, piso - (this.piso ?? piso)));
    const r = this.root;
    r.position.set(q.a[0] + q.tx * e.s, (this.piso ?? 5) + e.h, q.a[1] + q.tz * e.s);
    r.rotation.set(e.nariz, Math.atan2(-q.tx, -q.tz) - e.giro, 0, "YXZ");
    // En el suelo se choca: una cápsula a lo largo del fuselaje.
    const c = Math.cos(e.giro) * 17;
    this.aero.movil = e.h < 3 ? [r.position.x + q.tx * c, r.position.z + q.tz * c, r.position.x - q.tx * c, r.position.z - q.tz * c, 2.2] : null;
    this.sonar(sound, r.position.distanceTo(camera.position), e, dt);
  }
  armar() {
    const l = new Lote();
    // El origen, en el tren principal: ahí gira al levantar la nariz.
    avion(l, { x: 0, y: 0, z: -19.2, giro: 0, pintura: Math.floor(Math.random() * 6) });
    l.caja(0, 2.2, -14.5, 0.9, 0.3, 0.2, 0xfff6e0, { mat: "luz", foco: 1 });
    l.caja(-17.4, 4.6, 2.6, 0.2, 0.25, 0.5, 0xff2a1a, { mat: "luz", foco: 1 });
    l.caja(17.4, 4.6, 2.6, 0.2, 0.25, 0.5, 0x20ff60, { mat: "luz", foco: 1 });
    l.caja(0, 5.8, -4, 0.3, 0.25, 0.4, 0xff2a1a, { mat: "luz", foco: 1 });
    this.root = new T.Group();
    this.root.name = "avion";
    this.root.add(...l.mallas(true));
    this.scene.add(this.root);
  }
  // Ruido filtrado: grave de lejos, con más agudos de cerca, y el gas.
  sonar(sound, d, e, dt) {
    const ctx = sound?.on && sound.ctx;
    if (!ctx || ctx.state !== "running" || d > 3000) return this.callar();
    if (!this.voz) {
      const b = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
        m = b.getChannelData(0);
      let bajo = 0;
      for (let k = 0; k < m.length; k++) (bajo = bajo * 0.97 + (Math.random() * 2 - 1) * 0.12), (m[k] = bajo + (Math.random() * 2 - 1) * 0.12);
      const src = Object.assign(ctx.createBufferSource(), { buffer: b, loop: true }),
        f = ctx.createBiquadFilter(),
        g = ctx.createGain();
      f.type = "lowpass";
      g.gain.value = 0;
      src.connect(f).connect(g).connect(sound.master || ctx.destination);
      src.start();
      this.voz = { src, f, g, d };
    }
    const w = this.voz,
      acerca = Math.max(-0.25, Math.min(0.25, (w.d - d) / Math.max(dt, 0.001) / 340)); // Doppler
    w.d = d;
    w.g.gain.setTargetAtTime(0.55 * e.gas * Math.min(1, 90 / (d + 20)) * (1 - d / 3200), ctx.currentTime, 0.15);
    w.f.frequency.setTargetAtTime(250 + 5200 * Math.min(1, 130 / (d + 30)) * (0.4 + e.gas), ctx.currentTime, 0.15);
    w.src.playbackRate.setTargetAtTime((0.75 + 0.4 * e.gas) / (1 - acerca), ctx.currentTime, 0.3);
  }
  callar() {
    try {
      this.voz?.src.stop();
      this.voz?.g.disconnect();
    } catch {}
    this.voz = null;
  }
}
