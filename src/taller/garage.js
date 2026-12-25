// El taller por adentro: junta la línea de tiempo (garage-escena.js) con el auto, la cámara, el portón, las luces, las chispas y los
// sonidos (garage-sonido.js). main.js lo llama en cada cuadro y no sabe nada más.
import * as T from "three";
import { Escena, Taller, LUGAR, FRENTE, SECTOR, GESTO_DE, planSalida, pasar, suave, vuelta, clamp } from "./garage-escena.js";
import { tocar } from "./garage-sonido.js";
import { tallerLuz } from "./taller.js";
import { contact } from "../fisica/collide.js";
import { place } from "../fisica/rigid.js";
import { loadModels } from "../vehiculos/models.js";
import { OWN } from "../vehiculos/car.js";
import { figures } from "../fisica/ficha.js";
import { ownSpec } from "./tune.js";
import { esteticaDe, ponEstetica } from "./estetica.js";
import { U } from "./pintura.js";

const FARO = new T.Color(0xffe2b8),
  TUBO = new T.Color(0xf1f6ff),
  adelante = new T.Vector3(),
  mira = new T.Vector3();

export class Garage {
  /** o: { car, wheels, headlight, effects, sound, choose, ground(x, z), panel(), listo(p), lienzo } */
  constructor(o) {
    Object.assign(this, o);
    this.escena = new Escena();
    this.taller = new Taller();
    this.p = this.shop = this.world = null;
    this.luz = this.lampara = 0;
    this.lado = 0; // corrimiento de la imagen por el panel, en partes
    this.gira = 0;
    this.mano = null;
    this.pedidos = 0;
    // El cuadro congelado que se va fundiendo encima del juego: tapa los cortes y el cambio de auto.
    this.tapa = document.createElement("canvas");
    this.tapa.id = "fundido";
    this.lienzo.after(this.tapa);
    this.tinta = this.tapa.getContext("2d", { willReadFrequently: false });
    this.corte = null; // el plano que se ve: "afuera", "adentro", "salida" o null
  }
  get activa() {
    return this.escena.fase !== "nada";
  }
  /** Andando sola: el que maneja no tiene el control. */
  get andando() {
    return this.escena.andando;
  }
  get adentro() {
    return this.escena.fase === "adentro";
  }
  /** Bajo techo: no llueve en la imagen. */
  get techo() {
    const c = this.corte;
    return this.activa && (c === "adentro" || c === "ras" || c === "fondo");
  }

  // ---------- Entrar y salir ----------
  forma() {
    const C = this.p.spec;
    return { A: (C?.len ?? 4.45) / 2, W: (C?.track ?? 1.5) / 2 + 0.15, rr: 0.3 };
  }
  libre(u, v, h, margen = 0) {
    const [x, z] = this.shop.point(u, v),
      f = this.forma();
    f.A += margen;
    const q = { x, z, h: h + this.shop.angle },
      antes = this.shop.puerta;
    this.shop.puerta = 1;
    const cerca = this.world.obstacles(x, z, f.A + 1.5, 0);
    this.shop.puerta = antes;
    return !cerca.some((o) => contact(q, o, f));
  }
  /** La cámara de afuera, corrida a lo ancho lo justo para que entre ella y el auto no haya un poste ni un árbol. */
  despejar() {
    const { escena, shop, world } = this,
      cerca = world.obstacles(...shop.point(LUGAR.u + 2, 8), 9, 0),
      tapado = () => {
        const P = escena.plano({ len: this.p.spec?.len });
        for (let s = 0; s < 0.85; s += 0.04) {
          const u = P.pos[0] + (P.mira[0] - P.pos[0]) * s,
            v = P.pos[2] + (P.mira[2] - P.pos[2]) * s;
          if (v < 1.5) break;
          const [x, z] = shop.point(u, v);
          for (const [ax, az, bx, bz, r] of cerca) {
            const L = (bx - ax) ** 2 + (bz - az) ** 2,
              k = L ? clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L, 0, 1) : 0;
            if (Math.hypot(x - ax - (bx - ax) * k, z - az - (bz - az) * k) < r + 0.3 + 0.5 * s) return true;
          }
        }
        return false;
      };
    for (const c of [0, -0.8, 0.8, -1.6, 1.6, 2.4, -2.4]) {
      escena.corre = c;
      if (!tapado()) return;
    }
    escena.corre = 0;
  }
  /** corta: la cámara que se usa es la del capó. */
  entrar(p, world, shop, corta = false) {
    if (this.activa || !shop) return false;
    Object.assign(this, { p, world, shop });
    const [u, v] = shop.local(p.x, p.z),
      h = vuelta(p.h - shop.angle),
      datos = { u, v, h, vel: Math.max(0, Math.sin(p.h) * p.vx - Math.cos(p.h) * p.vz), len: p.spec?.len ?? 4.4, puerta: shop.puerta || 0 };
    this.taller.limpiar(p.spec?.ride || 0);
    this.luz = this.lado = this.gira = 0;
    document.body.classList.add("escena");
    const plan = this.escena.entrar(datos, (a, b, c) => this.libre(a, b, c));
    // El auto cambia de lugar de un cuadro al otro: se funde.
    this.escena.corta = corta;
    this.despejar();
    if (plan.modo === "corte" || corta) this.fundir(0.35);
    this.acomodar();
    // La primera ficha del auto (simula el 0 a 100) tarda: que no caiga en el mismo cuadro que el panel.
    if (!this.tibia) (this.tibia = true), setTimeout(() => figures(ownSpec(OWN.model)).t100, 500);
    return true;
  }
  /** Una vez por corte: main.js empieza de cero la cámara de seguimiento, que si no barrería media vuelta. */
  salto() {
    const s = this.brinco;
    this.brinco = false;
    return s;
  }
  /** Se cerró el panel. */
  salir() {
    if (!this.adentro) return;
    const { shop, world, p } = this,
      angle = shop.angle;
    const plan = planSalida({
      len: p.spec?.len ?? 4.4,
      calle: (u, v) => {
        const q = world.nearest(...shop.point(u, v), 12.001);
        if (!q.seg) return null;
        const [ax, az, bx, bz, w] = q.seg;
        return { a: shop.local(ax, az), b: shop.local(bx, bz), w, mano: q.seg.oneway || 0, nivel: Math.abs(q.lift || 0) < 0.3 && !["track", "path"].includes(q.kind) };
      },
      libre: (u, v, h) => this.libre(u, v, h),
      transito: (u, v, h, t) => {
        const [x, z] = shop.point(u, v);
        // Un peatón en el paso.
        if ((this.personas?.() || []).some((q) => Math.hypot(x - q.x, z - q.z) < 2.2)) return false;
        // Nadie que en ese rato pase o llegue: los que van para ahí, y los que ya están.
        return !(this.autos?.() || []).some((c) => {
          const dx = x - c.x,
            dz = z - c.z,
            fx = Math.sin(c.h),
            fz = -Math.cos(c.h),
            largo = dx * fx + dz * fz,
            ancho = Math.abs(dx * fz - dz * fx);
          // Parado, estorba donde está; andando, cuenta dónde va a estar.
          if ((c.v || 0) < 1.5) return ancho < 2.4 && Math.abs(largo) < 7 + (c.len || 4.5) / 2;
          // Por la misma mano: que no llegue junto con uno. El que pasa antes o viene lejos no molesta (y frena si hace falta).
          return ancho < 2.6 && largo > (c.v || 0) * (t - 2) - 8 && largo < (c.v || 0) * (t + 1.5) + 10;
        });
      },
    });
    this.taller.limpiar(p.spec?.ride || 0);
    this.gira = 0;
    this.fundir(0.3);
    document.body.classList.remove("adentro");
    document.body.classList.add("escena");
    this.escena.salir(plan);
    this.despejar();
    this.brinco = true;
    this.angulo = angle;
    this.acomodar();
  }
  saltear() {
    if (!this.escena.andando) return;
    this.fundir(0.25);
    this.salteada = this.escena.fase === "saliendo";
    this.escena.saltear();
    this.brinco = true;
  }
  /** Se va a otro lado con el auto adentro (viaje desde el mapa): lo deja afuera, mirando a la calle, y suelta todo. */
  dejar() {
    if (!this.activa) return;
    this.poner(FRENTE.u, FRENTE.v, FRENTE.h, 0);
    this.soltar();
  }
  poner(u, v, h, vel) {
    const { p, shop } = this;
    [p.x, p.z] = shop.point(u, v);
    p.h = h + shop.angle;
    p.vx = Math.sin(p.h) * vel;
    p.vz = -Math.cos(p.h) * vel;
    p.yaw = 0;
    p.lift = 0;
    p.slip = p.spin = p.curb = 0;
    if (p.drift) return;
    // El piso, promediado a lo largo: el cordón es un escalón y así la carrocería lo sube como una rampa corta.
    const dx = Math.sin(p.h),
      dz = -Math.cos(p.h);
    place(p, (x, z) => {
      let y = 0;
      for (const e of [-0.6, -0.3, 0, 0.3, 0.6]) y += this.ground(x + dx * e, z + dz * e);
      return y / 5;
    });
  }
  /** El auto donde dice la escena. */
  acomodar() {
    const a = this.escena.auto,
      { p } = this;
    if (!a) return;
    this.poner(a.u, a.v, a.h, a.vel);
    p.steer = a.dobla;
    p.throttle = a.acel > 0.2 ? 0.4 : 0;
    p.brake = a.acel < -0.4 ? 0.5 : 0;
    p.gear = 1;
    p.rpm = (p.spec?.idle ?? 850) + a.vel * 260 + (a.acel > 0 ? 350 : 0);
    this.puerta(this.escena.puerta);
  }
  puerta(k) {
    const { shop } = this;
    if (shop.puerta === k) return;
    shop.puerta = k;
    shop.model?.puerta?.(k);
  }
  /** Fin: el auto queda como lo dejó la escena y todo lo demás, como estaba antes de entrar. */
  soltar() {
    const { car, wheels, shop, p } = this;
    this.escena.cancelar();
    document.body.classList.remove("escena", "adentro");
    if (shop) {
      this.puerta(1);
      shop.abierta = true;
      shop.model?.elevador?.(0);
    }
    for (const part of [car.userData.body, car.userData.lamps])
      if (part) {
        part.position.y = p?.spec?.ride || 0;
        part.rotation.set(0, 0, 0);
      }
    this.terminar();
    for (const w of wheels) w.saca &&= [0, 0, 0];
    car.userData.vestidor?.abre(0, 0);
    this.cabeceo = null;
    const sombra = car.userData.sombra;
    if (sombra) sombra.position.y = 0.068;
    this.faro();
    this.lampara = 0;
    tallerLuz.value = 0;
    if (p) p.throttle = p.brake = 0;
    this.corte = null;
    this.shop = this.world = null;
  }

  // ---------- Cada cuadro ----------
  /** Antes de la física. step: segundos de verdad (con el panel abierto el juego está en pausa). */
  tick(step, p, world) {
    if (this.pintando) this.pintar(step);
    if (this.film) this.oscurecer(step);
    if (!this.activa) return;
    // Lo llevaron a otro lado (viaje, tramo de rally, R): la escena terminó y ese auto no se toca.
    if (p !== this.p || world !== this.world) {
      this.p = p;
      this.shop = null;
      this.soltar();
      return;
    }
    const eventos = this.escena.step(step, { len: p.spec?.len, sube: this.taller.elev.x });
    this.luz += ((this.techo || this.encendido ? 1 : 0) - this.luz) * (1 - Math.exp(-step * 5));
    for (const e of eventos) this.evento(e);
    if (this.activa) this.acomodar();
  }
  evento(e) {
    const { sound } = this;
    if (e === "abre") tocar(sound, "persiana");
    if (e === "baja") tocar(sound, "persiana", { dura: 1 });
    if (e === "cerro") tocar(sound, "cierra");
    if (e === "luces") {
      this.encendido = true;
      tocar(sound, "luces");
    }
    if (e === "panel") {
      this.encendido = true;
      this.acomodar();
      document.body.classList.remove("escena");
      document.body.classList.add("adentro");
      this.panel();
      this.preparar();
    }
    if (e === "listo") {
      this.acomodar();
      const { p } = this;
      if (this.escena.corta && !this.salteada) this.fundir(0.3);
      this.salteada = false;
      this.encendido = false;
      this.soltar();
      this.listo(p);
    }
  }
  /** Después de que main.js puso el auto: la carrocería, las ruedas, el elevador y las luces del galpón. noche: 0 a 1. */
  vestir(step, noche) {
    if (!this.activa) return;
    const { car, wheels, p, shop, headlight } = this,
      C = p.spec,
      g = this.taller.step(step, { ride: C?.ride || 0, hz: C?.hz, damp: C?.damp }),
      a = this.escena.auto;
    // Lo que cabecea al frenar y al acelerar, sobre un resorte: al parar, la trompa vuelve, se pasa y se asienta.
    const K = (this.cabeceo ||= { x: 0, v: 0 }),
      meta = clamp((a?.acel || 0) * 0.0085, -0.042, 0.042),
      wK = 2 * Math.PI * clamp(C?.hz ?? 1.5, 1.2, 2.4);
    for (let q = Math.min(step, 0.1); q > 1e-6; q -= 1 / 120) {
      const h = Math.min(q, 1 / 120);
      K.v += ((meta - K.x) * wK * wK - 2 * 0.3 * wK * K.v) * h;
      K.x += K.v * h;
    }
    car.position.y += g.elev;
    for (const part of [car.userData.body, car.userData.lamps])
      if (part) {
        part.position.y = g.alto;
        part.rotation.set(g.cab + K.x, 0, g.rol);
      }
    for (const w of wheels) {
      const { wheel, pivot, z } = w,
        lado = pivot.position.x < 0 ? -1 : 1,
        k = (z < 0 ? 0 : 2) + (lado < 0 ? 0 : 1);
      pivot.position.y -= 0.05 * g.cuelga;
      // Sale la rueda; el freno queda en la maza (car.js). Se va y vuelve rodando.
      wheel.rotation.x += (g.rueda[k] - (w.saca?.[2] || 0)) / (w.r || 0.3) - g.giro[k] * step;
      w.saca = [lado * g.afuera[k], g.baja[k] + (g.baja[k] < -0.01 ? 0.05 * g.cuelga : 0), g.rueda[k]];
      if (z < 0 && this.adentro) pivot.rotation.y = -g.dobla;
    }
    const sombra = car.userData.sombra;
    if (sombra) sombra.position.y = 0.068 - g.elev;
    shop.model?.elevador?.(g.elev);
    if (g.motor) {
      p.rpm = (C?.idle ?? 850) + ((C?.cut ?? 6500) * 0.86 - (C?.idle ?? 850)) * g.motor;
      p.throttle = 0.9 * g.motor;
    } else if (this.adentro) {
      p.rpm = C?.idle ?? 850;
      p.throttle = 0;
    }
    const V = car.userData.vestidor;
    V?.acerca(g.vuela);
    V?.abre(g.capo, g.puerta);
    if (V) V.pulso = this.taller.gesto?.nombre === "neon" ? (g.va > 0.45 || [0.06, 0.13, 0.22, 0.3].some((x) => Math.abs(g.va - x) < 0.022) ? 1 : 0.05) : 1;
    for (const e of g.eventos) this.gesto(e);
    // La única luz de verdad del auto (el faro) hace de lámpara del galpón: sumar otra recompila todos los materiales.
    // De noche los faros entran prendidos: recién con el auto parado se apagan y se prende la lámpara.
    const titila = this.luz > 0.75 || !this.encendido ? 1 : [0.1, 1.5, 0.15, 0.1, 1.3, 0.3, 1.2, 0.5, 1.1, 1][Math.min(9, Math.floor(this.luz * 13))],
      metaL = this.techo && (this.adentro || noche < 0.1 || (a?.vel || 0) < 1.2 || this.corte === "fondo") ? 1 : 0;
    tallerLuz.value = this.luz * titila;
    if (!this.techo) this.lampara = 0;
    this.lampara += clamp(metaL - this.lampara, -step * 2.6, step * 2.6);
    const k = this.lampara;
    if (k > 0.35) {
      headlight.position.set(3.4, 3.3 - g.elev, -1.4);
      headlight.target.position.set(0, 0.4, 0);
      headlight.angle = 1.05;
      headlight.color.copy(TUBO);
      headlight.intensity = 5.5 * suave((k - 0.35) / 0.65) * (1 - 0.35 * noche);
      // Tan de cerca y de costado, la sombra del faro rayaba la chapa.
      headlight.shadow.normalBias = 0.05;
    } else {
      this.faro();
      headlight.intensity *= 1 - k / 0.35;
    }
  }
  /** La luz, otra vez en la trompa. */
  faro() {
    const { headlight } = this;
    headlight.position.set(0, 0.72, -2.05);
    headlight.target.position.set(0, 0.1, -22);
    headlight.angle = 0.72;
    headlight.color.copy(FARO);
    headlight.shadow.normalBias = 0;
  }
  /** Chispas, vapor y ruido de un gesto. a lo largo (+ la trompa), costado (+ derecha) y alto, desde el medio del auto. */
  punto(largo, costado, alto) {
    const { p, car } = this,
      s = Math.sin(p.h),
      c = Math.cos(p.h);
    return [car.position.x + s * largo + c * costado, car.position.y + alto, car.position.z - c * largo + s * costado];
  }
  gesto(e) {
    const { effects, sound, p } = this,
      C = p.spec,
      A = (C?.len ?? 4.4) / 2,
      piso = this.car.position.y - this.taller.elev.x + 0.02,
      azar = () => Math.random() - 0.5;
    const chispas = (n, at, dir, v) => {
      for (let i = 0; i < n; i++) effects.add("chispa", ...at, dir[0] * v * (0.4 + Math.random()) + azar() * 1.6, 0.3 + dir[1] * Math.random() * 2, dir[2] * v * (0.4 + Math.random()) + azar() * 1.6, piso, 0.4);
    };
    if (e === "chispasFreno") {
      // Salen del disco, del lado que se ve.
      const at = this.punto((C?.a ?? 1.25) + 0.05, (C?.track ?? 1.45) / 2 + 0.09, C?.r ?? 0.3),
        s = Math.sin(p.h),
        c = Math.cos(p.h);
      chispas(9, at, [c * 0.6 - s * 0.8, 0.6, s * 0.6 + c * 0.8], 1.6);
      return;
    }
    if (e === "chispasMotor") return chispas(8, this.punto(A * 0.78, 0.35, 0.72), [0.4, 1, 0.4], 0.8);
    if (e === "vapor") {
      for (let i = 0; i < 3; i++) effects.add("vapor", ...this.punto(A * 0.72, azar() * 0.7, 0.86), azar() * 0.2, 0.35, azar() * 0.2, piso, 0.55);
      return;
    }
    if (e === "llama") {
      // Por el caño que tiene puesto (piezas.js), o por donde lo traen de fábrica.
      const b = this.car.userData.bocas?.[0],
        at = b ? this.punto(-b.z, b.x, b.y) : this.punto(-A - 0.02, -0.42, 0.3),
        q = b?.lado ? 0.9 : 0,
        s = Math.sin(p.h),
        c = Math.cos(p.h);
      effects.flame(0.75, ...at, [-s * (1 - q) + c * q, c * (1 - q) + s * q], [0, 0]);
      sound.evento({ t: "golpe", tipo: "estampido", f: 0.55, gan: 0.7 });
      return;
    }
    if (e === "acelera") return; // las vueltas las sube vestir
    // Lo nuevo entra en este momento: la llanta que vuelve, la pieza que encaja.
    if (e === "cambia") return void this.aplica();
    tocar(sound, e);
  }
  /** Dónde va la cámara. Recibe la que ya puso main.js y la corre según el peso del plano. */
  camara(camera, orbit) {
    this.gira = orbit;
    const P = this.escena.plano({ len: this.p?.spec?.len, gira: orbit });
    if (!P || !this.shop) return this.enlazar(camera);
    this.corte = P.corte;
    const { shop, car } = this,
      piso = this.piso(),
      punto = ([u, y, v]) => {
        const [x, z] = shop.point(u, v);
        return [x, piso + y, z];
      };
    let A = { pos: punto(P.pos), mira: punto(P.mira), fov: P.fov };
    if (P.peso < 0.999) {
      camera.getWorldDirection(adelante);
      const q = car.position,
        lejos = Math.max(4, camera.position.distanceTo(q));
      A = pasar([q.x, q.y, q.z], { pos: camera.position.toArray(), mira: camera.position.toArray().map((x, i) => x + adelante.getComponent(i) * lejos), fov: camera.fov }, A, P.peso);
    }
    camera.position.fromArray(A.pos);
    camera.lookAt(mira.fromArray(A.mira));
    camera.fov = A.fov;
    // Entrando con la vista de arriba puesta quedaba su plano cercano, a 1,6 m: a ras del piso recortaba el cemento y asomaba el pasto de abajo.
    camera.near = 0.08;
    this.enlace = null;
  }
  piso() {
    // Fijo para toda la escena: el del galpón (el lote está a nivel).
    return this.shop.model?.position.y ?? this.shop.level;
  }
  /**
   * El garaje del menú, lejos de un taller: al abrirlo y al cerrarlo la cámara del juego pasaba de golpe a la que gira. Guarda la del
   * último cuadro y se acerca a la nueva girando alrededor del auto. cual: qué cámara manda; al cambiar, se enlaza.
   */
  enlazar(camera, cual = this.cual, step = 0) {
    const q = this.car.position,
      rel = camera.position.clone().sub(q),
      dir = camera.getWorldDirection(new T.Vector3());
    if (cual !== this.cual) {
      if ([cual, this.cual].includes("garaje") && this.ultima && this.corte === null) this.enlace = { ...this.ultima, t: 0 };
      this.cual = cual;
    }
    const E = this.enlace;
    if (E) {
      E.t += step;
      const k = suave(E.t / 0.75);
      if (k >= 1) this.enlace = null;
      else {
        const lejos = 6,
          at = (r, d) => ({ pos: r.clone().add(q).toArray(), mira: r.clone().addScaledVector(d, lejos).add(q).toArray() }),
          M = pasar([q.x, q.y, q.z], { ...at(E.rel, E.dir), fov: E.fov }, { ...at(rel, dir), fov: camera.fov }, k);
        camera.position.fromArray(M.pos);
        camera.lookAt(mira.fromArray(M.mira));
        camera.fov = M.fov;
      }
    }
    this.ultima = { rel: camera.position.clone().sub(q), dir: camera.getWorldDirection(new T.Vector3()), fov: camera.fov };
  }
  /** Lo que se corre la imagen por el panel: de a poco. meta: en píxeles. */
  corrido(meta, step) {
    if (this.escena.fase === "saliendo") this.lado = 0;
    this.lado += (meta - this.lado) * (1 - Math.exp(-step * 7));
    if (Math.abs(meta - this.lado) < 0.5) this.lado = meta;
    return this.lado;
  }

  // ---------- Cambios ----------
  /** Lo que miden las piezas y los vinilos sobre la chapa, de a un paso por vez mientras se mira el panel. */
  preparar() {
    const V = this.car.userData.vestidor,
      pasos = V?.model && V.mide(),
      sigue = () => this.adentro && this.car.userData.vestidor?.model === modelo && !pasos.next().done && setTimeout(sigue, 120),
      modelo = V?.model;
    if (pasos) setTimeout(sigue, 500);
  }
  /** Lo que se está mirando o tocando en el panel: una clave de tune.js, "pintura" o "armado". */
  mirar(clave) {
    if (this.adentro) this.escena.orbita.ir(SECTOR[clave]);
  }
  /**
   * Un cambio estético (claves de estetica.js). Se guarda ya; lo que se ve llega con su gesto, y se puede saltear.
   */
  tunear(cambio) {
    const claves = Object.keys(cambio),
      { viste, vestidor: V } = this.car.userData;
    if (!viste || !claves.length) return;
    if (!this.adentro || document.hidden) return void viste(cambio);
    this.terminar();
    const antes = esteticaDe(OWN.model),
      e = ponEstetica(OWN.model, cambio),
      cambian = claves.filter((c) => antes[c] !== e[c]);
    if (!cambian.length) return;
    // Varias cosas del mismo gesto (un vinilo y su número) van con ése; si no, es un juego entero.
    const unidas = cambian.length === 1 || (["pintura", "vinilo", "film"].includes(GESTO_DE[cambian[0]]) && cambian.every((c) => GESTO_DE[c] === GESTO_DE[cambian[0]])),
      k = unidas ? cambian[0] : "juego";
    this.mirar(k);
    let gesto = GESTO_DE[k];
    const deLlanta = ["llanta", "rodado"].includes(k) || (k === "juego" && ["llanta", "rodado", "colorLlanta", "colorFreno"].some((c) => antes[c] !== e[c]));
    if (gesto === "pieza") {
      const pone = k === "ala" ? e.ala !== 1 : !!e[k];
      if (pone && !(k === "patente" && antes.patente.length === e.patente.length)) viste(null, { vuela: k });
      else gesto = "saca";
    }
    if (gesto === "pintura" || gesto === "vinilo") viste(null, { barre: true }), this.barrer(gesto);
    if (gesto === "film") {
      // El polarizado y las ópticas se oscurecen de a poco.
      const de = [U.polariza.value.clone(), U.humo.value];
      viste();
      this.film = { t: 0, de, a: [U.polariza.value.clone(), U.humo.value] };
      this.oscurecer(0);
    }
    if (gesto === "neon") viste();
    if (k === "juego" && !deLlanta) gesto = "saca";
    // Al salir la rueda se ve la maza, aunque de fábrica no se dibuje.
    if (gesto === "llanta" || gesto === "juego") V.maza();
    this.pende = true;
    this.taller.hacer(gesto);
  }
  /** Con una tecla, lo que se está haciendo en el auto queda hecho. */
  saltearGesto() {
    if (!this.adentro || !(this.taller.gesto || this.pintando || this.film)) return false;
    this.fundir(0.2);
    this.terminar();
    return true;
  }
  oscurecer(step) {
    const F = this.film,
      k = suave((F.t += step) / 0.75);
    U.polariza.value.lerpVectors(F.de[0], F.a[0], k);
    U.humo.value = F.de[1] + (F.a[1] - F.de[1]) * k;
    if (k >= 1) this.film = null;
  }
  /** Pone lo que falta de lo guardado. En un juego entero, además, la pintura nueva entra barriendo. */
  aplica() {
    const juego = this.taller.gesto?.nombre === "juego";
    const n = this.car.userData.viste?.(null, { barre: juego }) || [];
    if (juego && (n.includes("pintura") || n.includes("vinilo"))) this.barrer();
    this.pende = false;
  }
  /** Lo que se esté haciendo, hecho. true si había algo. */
  terminar() {
    const habia = this.taller.terminar(this.p?.spec?.ride || 0);
    if (this.film) (this.film.t = 9), this.oscurecer(0);
    if (this.pintando) (this.pintando = null), this.car.userData.vestidor?.pinta(1);
    if (this.pende) (this.pende = false), this.car.userData.viste?.();
    return habia;
  }
  cambio(clave) {
    if (!this.adentro) return;
    // El alerón de la puesta a punto también se ve.
    if (["aleron", "armado"].includes(clave)) this.car.userData.viste?.();
    this.mirar(clave);
    this.taller.hacer(clave);
  }
  /** Elegir auto o color. El color se pinta de la trompa a la cola; el auto se cambia fundiendo. */
  async elegir(model, color) {
    const n = ++this.pedidos;
    if (model === OWN.model && this.car.userData.viste) {
      if (this.adentro) this.tunear({ color });
      else {
        // En el garaje del menú, sin gesto: la pintura entra igual, de la trompa a la cola.
        this.car.userData.viste({ color }, { barre: !document.hidden });
        this.barrer();
      }
      return this.car.userData.vestidor.model;
    }
    // Primero que baje: congelar la imagen mientras tanto se vería como un tirón.
    await loadModels({ names: [model] }).catch(() => {});
    if (n !== this.pedidos) return null;
    await this.congelar();
    const r = await this.choose(model, color);
    if (r && this.activa) this.taller.limpiar(0);
    if (r) this.cae = 0;
    await new Promise((ok) => setTimeout(ok, 60));
    if (n === this.pedidos) this.descongelar(0.38);
    return r;
  }
  /** La pintura (o el vinilo) nueva avanza de la trompa a la cola: la mueve un uniform (pintura.js), sin tocar la malla. */
  barrer(cual = "pintura") {
    if (document.hidden) return this.car.userData.vestidor?.pinta(1);
    this.pintando = { t: 0, cual };
    this.car.userData.vestidor.pinta(0);
  }
  pintar(step) {
    const P = this.pintando,
      V = this.car.userData.vestidor,
      k = (P.t += step) / 1.15;
    V.pinta(k);
    if (k >= 1) return void (this.pintando = null);
    if (!this.adentro || P.cual !== "pintura") return;
    // La nube fina de la pistola, del color nuevo.
    const f = 1 - 2 * k,
      c = U.pinA.value[0],
      L = 3 * Math.max(c.r, c.g, c.b, 0.15);
    for (const s of [1, -1]) if (Math.random() < 0.5) this.effects.add("vapor", ...this.punto(f * 2.1, s * 1.05, 0.5 + Math.random() * 0.6), 0, 0.1, 0, -1e9, 0.7, [c.r / L + 0.25, c.g / L + 0.25, c.b / L + 0.25]);
  }

  // ---------- Fundido ----------
  /** Pide el próximo cuadro dibujado y lo deja quieto encima. Si no se está dibujando, no espera. */
  congelar() {
    return new Promise((ok) => {
      this.pide = ok;
      setTimeout(() => this.pide === ok && ((this.pide = null), ok()), 250);
    });
  }
  /** Justo después de dibujar: el lienzo se puede leer sólo en ese momento. */
  dibujado() {
    if (!this.pide) return;
    this.copiar();
    const ok = this.pide;
    this.pide = null;
    ok();
  }
  copiar() {
    const { tapa, lienzo } = this;
    if (tapa.width !== lienzo.width || tapa.height !== lienzo.height) (tapa.width = lienzo.width), (tapa.height = lienzo.height);
    this.tinta.drawImage(lienzo, 0, 0);
    tapa.getAnimations?.().forEach((a) => a.cancel());
    tapa.style.opacity = 1;
  }
  descongelar(dura) {
    const { tapa } = this;
    tapa.style.opacity = 0;
    if (dura) tapa.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dura * 1000, easing: "ease-in-out" });
  }
  /** Del cuadro que se ve ahora al que viene. Dibuja otra vez lo último: con el cuadro ya presentado, el lienzo está vacío. */
  fundir(dura) {
    if (document.hidden) return;
    this.dibujar();
    this.copiar();
    this.descongelar(dura);
  }
}
export { LUGAR };
