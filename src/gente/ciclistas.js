// Ciclistas en el tránsito: pocos, por la derecha, en ciudad, pueblos llanos y costaneras. Lógica pura (se prueba en node, ciclistas.test.js); lo que
// se ve, en ciclistas-dibujo.js.
//
// Manejan con la misma cabeza que los autos: cada uno es un vehículo de city.js (`progress` y `drive`: el recorrido, los semáforos, las esquinas, el
// que tiene adelante) que no está en `city.cars`. El tránsito los ve como un estorbo que se mueve y los pasa con lugar (`pasar`); si de frente
// viene alguien, espera atrás.
//
// Siempre se salvan, como los peatones: miran a tu auto, se tiran para el lado libre, y si aun así los tocara, se los corre ese mismo paso. No hay
// golpe ni caída, a ninguna velocidad: a lo sumo un pie en el piso y una puteada.
import { contact } from "../fisica/collide.js";

const { abs, sin, cos, hypot, min, max, sign, atan2, PI } = Math;
const clamp = (x, a, b) => max(a, min(b, x));
export const BICI = { largo: 1.75, medio: 0.3, aire: 1.15, nivel: 0.035, radio: 230 };
const PLANTA = { A: 2.2, W: 0.9, rr: 0.3 };

/** ¿Por acá anda en bici la gente? Calles y avenidas a nivel de ciudad o pueblo; ni ruta, ni autopista, ni túnel, ni subidas. */
export const anda = (e) => !e.rural && !e.ramp && !e.high && !e.narrow && !e.dead && !e.metro && !e.shut && e.rank < 4.5 && e.speed < 62 / 3.6 && !e.seg?.bridge && !e.seg?.tunnel;

const REMERAS = [0xb8322c, 0x2f5d9a, 0xe7e4da, 0x3a3f45, 0xe0a52a, 0x3c7a52, 0x7a4a86, 0x8fb7cf],
  CUADROS = [0x1c1e22, 0xa32626, 0x1f4f8c, 0x2b6b46, 0xc9ccd0, 0xd8a01e, 0x5b3a66];

export class Ciclistas {
  constructor({ random = Math.random } = {}) {
    this.r = random;
    this.max = 5; // lo pone la calidad
    this.lista = [];
    this.reloj = this.miraEn = 0;
    this.ids = 0;
    this.cuenta = { sustos: 0, corridos: 0, pasadas: 0 };
  }
  reset() {
    this.lista.length = 0;
    this.miraEn = 0;
  }
  /**
   * Un cuadro, antes de city.tick. ctx: { world, city, p (el auto propio), hora, lluvia, bocina, ojo: { x, z, fx, fz }, piso(x, z), lanePoint }.
   */
  tick(dt, ctx) {
    const { world, city, p } = ctx;
    if (!(dt > 0) || !world || !city?.graph || !p) return;
    if (world !== this.mundo) this.reset(), (this.mundo = world);
    this.reloj += dt;
    if (this.reloj >= this.miraEn) {
      this.miraEn = this.reloj + 0.7;
      this.reparte(ctx);
    }
    const n = clamp(Math.ceil(dt * 30 - 1e-6), 1, 6),
      h = dt / n,
      antes = this.pAntes || { x: p.x, z: p.z },
      salta = hypot(p.x - antes.x, p.z - antes.z) > 20;
    for (let k = 1; k <= n; k++) {
      const u = salta ? 1 : k / n,
        yo = { x: antes.x + (p.x - antes.x) * u, z: antes.z + (p.z - antes.z) * u, h: p.h, vx: p.vx, vz: p.vz, forma: ctx.forma || PLANTA, lift: p.lift || 0, propio: true };
      if (salta) (yo.x = p.x), (yo.z = p.z);
      for (const b of this.lista) this.paso(b, h, ctx, yo);
    }
    this.pAntes = { x: p.x, z: p.z };
    for (const b of this.lista) this.pose(b, dt, ctx);
  }
  // ---------- cuántos y dónde ----------
  reparte(ctx) {
    const { world, city, p, ojo } = ctx,
      seVe = (x, z) => {
        const dx = x - ojo.x,
          dz = z - ojo.z,
          d = hypot(dx, dz);
        return d < 170 && (dx * ojo.fx + dz * ojo.fz) / (d || 1) > 0.35;
      };
    this.lista = this.lista.filter((b) => {
      const d = hypot(b.x - p.x, b.z - p.z);
      return !(d > BICI.radio + 60 || ((d > BICI.radio || b.lost || b.route[0].e.dead || !anda(b.route[0].e) || b.stuck > 25 || (b.end && b.v < 0.3)) && (!ojo || !seVe(b.x, b.z))));
    });
    // Con lluvia y de madrugada, casi ninguno.
    const onda = city.onda ?? 1,
      quiere = Math.round(this.max * clamp(0.25 + onda, 0.3, 1) * (ctx.lluvia > 0.15 ? 0.25 : 1));
    if (this.lista.length >= quiere) return;
    const calles = [];
    let m = 0;
    for (const e of city.graph.near(p.x, p.z, BICI.radio)) {
      if (!anda(e) || e.len < 25) continue;
      const d = hypot((e.ax + e.bx) / 2 - p.x, (e.az + e.bz) / 2 - p.z);
      if (d > BICI.radio) continue;
      // Las avenidas un poco más que las calles de barrio, y las costaneras más todavía.
      const w = e.len * (e.rank >= 2.5 ? 1.5 : 1) * (this.costa(world, e) ? 4 : 1);
      calles.push([e, w]);
      m += w;
    }
    // Uno cada 450 m de calle como mucho: en un pueblo de cuatro cuadras, uno o dos.
    if (this.lista.length >= min(quiere, Math.ceil(m / 450))) return;
    for (let k = 0; k < 12; k++) {
      let x = this.r() * m;
      const e = calles.find(([, w]) => (x -= w) <= 0)?.[0];
      if (!e || !this.llana(world, e)) continue;
      const dir = e.oneway ? sign(e.oneway) : this.r() < 0.5 ? 1 : -1,
        t = 6 + this.r() * (e.len - 12),
        r = { e, dir, lane: 0, t0: 0, t1: e.len },
        q = ctx.lanePoint(r, t, world, {}),
        d = hypot(q.x - p.x, q.z - p.z);
      if (d < 45 || d > BICI.radio || (ojo && seVe(q.x, q.z)) || city.cars.some((c) => hypot(c.x - q.x, c.z - q.z) < 9 + (c.half || 2)) || this.lista.some((b) => hypot(b.x - q.x, b.z - q.z) < 40)) continue;
      this.nuevo(r, t, q);
      break;
    }
  }
  llana(world, e) {
    if (!world.height) return true;
    return (e.llana ??= abs(world.height(e.bx, e.bz) - world.height(e.ax, e.az)) < BICI.nivel * e.len);
  }
  // Una avenida con agua a menos de 60 m de un costado.
  costa(world, e) {
    if (e.costa !== undefined) return e.costa;
    const x = (e.ax + e.bx) / 2,
      z = (e.az + e.bz) / 2;
    return (e.costa = !!world.aguaEn && [35, -35, 60, -60].some((d) => world.aguaEn(x - e.uz * d, z + e.ux * d)));
  }
  nuevo(r, t, q) {
    const id = ++this.ids,
      g = this.r,
      temper = g(),
      reparto = g() < 0.28;
    const b = {
      id: -1000 - id, kind: "bici", state: "drive", route: [r], t, x: q.x, z: q.z, h: atan2(q.fx, -q.fz), v: 3, vx: q.fx * 3, vz: q.fz * 3, yaw: 0, temper,
      P: { a: 0.9, b: 2.2, s0: 1.2, T: 1.1, vmax: (reparto ? 5.6 : 4.1) + 1.3 * temper, turn: 0.9 },
      veh: { narrow: true, minRank: 0, late: 0 }, pace: 1, half: BICI.largo / 2, wid: BICI.medio, len: BICI.largo, m: 85,
      shape: { A: BICI.largo / 2, W: BICI.medio, rr: 0.2 }, shift: 0, orilla: 0.4, wait: 0, leftWait: 0, dwell: 0, stuck: 0, y: 0, lift: 0, laneAt: Infinity,
      // Lo que se ve.
      remera: REMERAS[Math.floor(g() * REMERAS.length)], cuadro: CUADROS[Math.floor(g() * CUADROS.length)], pantalon: g(), talla: 0.95 + 0.1 * g(),
      casco: g() < (reparto ? 0.45 : 0.3), caja: reparto, canasto: !reparto && g() < 0.4,
      fase: g() * 2 * PI, giro: 0, pie: 0, dobla: 0, mira: 0, queja: 0, rolido: 0, cabeceo: 0, susto: 0, lado: 0, ex: 0, ez: 0,
    };
    this.lista.push(b);
    return b;
  }
  // ---------- andar ----------
  // Lo más a la derecha que se puede sin tocar un estacionado, un árbol ni el cordón: metros a la derecha del carril de los autos.
  orillar(b, world, city) {
    const e = b.route[0].e,
      lw = e.w / (e.oneway ? 1 : 2) / e.lanes,
      s = sin(b.h),
      c = -cos(b.h),
      // Dónde está el centro del carril respecto del eje de la bici.
      libre = (m) => {
        const dm = m - b.orilla;
        for (const d of [2, 5, 9, 13]) {
          const x = b.x + s * d - c * dm,
            z = b.z + c * d + s * dm;
          for (const o of world.obstacles?.(x, z, 2.5) || []) if (!o.peaje && lejos(x, z, o) < o[4] + 0.55) return false;
        }
        return true;
      },
      // Si dobló y quedó en el carril del medio, igual va por el de la derecha.
      otro = b.route[0].lane * lw,
      tope = otro + clamp(lw / 2 - 0.5, 0.2, 1.5);
    b.quiere = otro + 0.2;
    for (let m = tope; m > otro + 0.2; m -= 0.25)
      if (libre(m)) {
        b.quiere = m;
        break;
      }
    // Por girar a la izquierda, del lado del medio.
    if (b.blink < 0) b.quiere = min(b.quiere, 0);
  }
  paso(b, dt, ctx, yo) {
    const { world, city } = ctx;
    if (this.reloj > (b.orillaEn || 0)) {
      b.orillaEn = this.reloj + 0.35;
      this.orillar(b, world, city);
    }
    b.orilla += clamp((b.quiere ?? 0.4) + (b.arrima > this.reloj ? 0.25 : 0) - b.orilla, -0.8 * dt, 0.8 * dt);
    if (!b.dodge) b.shift = -b.orilla;
    const de = [b.x, b.z];
    const peligro = this.mirar(b, yo, ctx);
    if (peligro) {
      if (!(b.susto > 0)) this.cuenta.sustos++;
      b.susto = 2.2 + 1.2 * b.temper;
    } else b.susto = max(0, b.susto - dt);
    if (b.susto > 0) {
      // Se tira para el costado y después espera con el pie en el piso.
      const ve = peligro ? 5.2 : 0,
        k = min(1, dt * (peligro ? 16 : 6));
      b.ex += ((peligro?.x || 0) * ve - b.ex) * k;
      b.ez += ((peligro?.z || 0) * ve - b.ez) * k;
      b.v = max(0, b.v - (peligro ? 3 : 4.5) * dt);
      b.vx = sin(b.h) * b.v + b.ex;
      b.vz = -cos(b.h) * b.v + b.ez;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.yaw = 0;
      if (!peligro && b.v < 0.3 && !b.gruno) (b.gruno = true), (b.queja = 1.5);
      city.progress(b);
    } else {
      b.gruno = false;
      b.ex = b.ez = 0;
      city.progress(b);
      city.drive(b, dt, yo);
      // Con el auto propio parado justo atrás o encima, sale igual.
      if (!(b.v >= 0)) b.v = 0;
    }
    this.salvar(b, yo, city);
    // Lo que se corrió de costado, para que la rueda gire lo que avanzó.
    b.avance = (b.x - de[0]) * sin(b.h) - (b.z - de[1]) * cos(b.h);
    b.giro += b.avance / 0.34;
    const a = b.acc || 0;
    // Pedalea si empuja; soltando o frenando deja los pies quietos. Una vuelta cada 4,2 m, y nunca a más de 95 por minuto.
    const pedalea = b.susto <= 0 && a > -0.35 && b.v > 0.35;
    b.cadencia = (b.cadencia || 0) + ((pedalea ? min(9.9, (2 * PI * max(b.v, 0.8)) / 4.2) : 0) - (b.cadencia || 0)) * min(1, dt * 5);
    b.fase = (b.fase + b.cadencia * dt) % (2 * PI);
  }
  /** Hacia dónde tirarse si el auto propio (o uno que viene chocado o persiguiendo) le pasa por encima en el próximo segundo y pico; o null. */
  mirar(b, yo, { city, world }) {
    let peor = null;
    const uno = (q, forma) => {
      const v = hypot(q.vx, q.vz);
      if (v < 1.5 || abs(q.x - b.x) + abs(q.z - b.z) > 60 || abs((q.lift || 0) - b.lift) > 2) return;
      const ux = q.vx / v,
        uz = q.vz / v,
        rx = b.x - q.x,
        rz = b.z - q.z,
        along = rx * ux + rz * uz,
        lat = -rx * uz + rz * ux,
        // Lo que se acerca de verdad: si van los dos para el mismo lado, menos.
        cierra = v - (sin(b.h) * ux - cos(b.h) * uz) * b.v;
      if (along < -forma.A - 0.6 || cierra < 0.5) return;
      const t = max(0, along - forma.A - 0.9) / cierra,
        // Del que viene bien por su carril no se asusta: alcanza con que no lo toque.
        largo = 0.55 * abs(sin(b.h) * -uz - cos(b.h) * ux), // cruzada, ocupa a lo largo
        ancho = forma.W + 0.38 + largo + min(0.5, 0.035 * max(0, along));
      if (t > 1.25 || abs(lat) > ancho || (peor && peor.t <= t)) return;
      peor = { t, ux, uz, lat, W: forma.W + largo };
    };
    uno(yo, yo.forma);
    for (const c of city.cars) if (c.state !== "drive" && c.state !== "stunned") uno(c, c.shape || PLANTA);
    if (!peor) return (b.lado = 0), null;
    // (-uz, ux): la derecha del que viene. Para el lado en que ya está, salvo que ahí haya una pared.
    const nx = -peor.uz,
      nz = peor.ux,
      falta = (s) => peor.W + 0.6 - s * peor.lat,
      choca = (s) => (world.obstacles?.(b.x, b.z, 4) || []).some((o) => lejos(b.x + nx * s * falta(s), b.z + nz * s * falta(s), o) < o[4] + 0.3);
    if (!b.lado) {
      b.lado = sign(peor.lat) || 1;
      if (abs(peor.lat) < 0.7 && choca(b.lado) && !choca(-b.lado)) b.lado = -b.lado;
    }
    return { x: nx * b.lado, z: nz * b.lado };
  }
  /** Lo último: ningún auto lo toca. */
  salvar(b, yo, city) {
    const cap = () => {
      const s = sin(b.h) * (b.half - 0.2),
        c = -cos(b.h) * (b.half - 0.2);
      return [b.x - s, b.z - c, b.x + s, b.z + c, 0.34];
    };
    for (let n = 0; n < 4; n++) {
      let hubo = false;
      const uno = (q, forma) => {
        if (abs(q.x - b.x) + abs(q.z - b.z) > 16 || abs((q.lift || 0) - b.lift) > 2) return;
        const c = contact(q, cap(), forma);
        if (!c) return;
        hubo = true;
        // Para el costado del auto, no por delante (lo llevaría puesto).
        const rx = cos(q.h),
          rz = sin(q.h),
          lat = (b.x - q.x) * rx + (b.z - q.z) * rz;
        if (n < 2) {
          const s = sign(lat) || 1,
            falta = forma.W + 0.36 + (b.half - 0.2) * abs(sin(b.h - q.h)) - s * lat;
          b.x += rx * s * max(0.02, falta);
          b.z += rz * s * max(0.02, falta);
        } else {
          b.x -= c.nx * (c.depth + 0.02);
          b.z -= c.nz * (c.depth + 0.02);
        }
        b.susto = max(b.susto, 1.6);
        this.cuenta.corridos++;
      };
      uno(yo, yo.forma);
      for (const c of city.cars) uno(c, c.shape || PLANTA);
      if (!hubo) return;
    }
  }
  /** ¿Hay uno cruzando el nudo n, atravesado al que va para (fx, fz)? El auto que llega lo espera (city.js, mustYield). */
  cruza(n, box, fx, fz) {
    return this.lista.some((b) => b.v > 0.4 && hypot(b.x - n.x, b.z - n.z) < box && abs(sin(b.h) * fx - cos(b.h) * fz) < 0.8);
  }
  // Lo que cambia para el dibujo: el pie, el manubrio, la cabeza, la inclinación.
  pose(b, dt, { p, piso, bocina }) {
    const k = (s) => 1 - Math.exp(-dt / s),
      parado = b.v < (b.pie > 0.5 ? 0.8 : 0.45);
    b.pie = clamp(b.pie + (parado ? dt : -dt) / 0.32, 0, 1);
    b.dobla += (clamp(b.v > 0.4 ? atan2(1.05 * b.yaw, b.v) : 0.12 * b.pie, -0.6, 0.6) - b.dobla) * k(0.12);
    // A esta velocidad la bici se bambolea un poco con el pedaleo; en la curva se inclina lo que pide.
    b.rolido += (clamp((b.yaw * b.v) / 9.81, -0.35, 0.35) + 0.035 * sin(b.fase) * min(1, b.v / 2) * (1 - b.pie) + 0.1 * b.pie - b.rolido) * k(0.1);
    b.queja = max(0, b.queja - dt);
    const dx = p.x - b.x,
      dz = p.z - b.z,
      d = hypot(dx, dz);
    if (bocina && d < 25 && (sin(p.h) * -dx - cos(p.h) * -dz) / (d || 1) > 0.7) b.arrima = this.reloj + 4;
    let m = clamp(1.2 * b.yaw, -0.5, 0.5);
    // Te mira cuando lo asustaste, o de reojo cuando te le ponés al lado.
    if (d < 14 && (b.susto > 0 || b.queja > 0 || b.arrima > this.reloj)) m = clamp(atan2(sin(atan2(dx, -dz) - b.h), cos(atan2(dx, -dz) - b.h)), -1.3, 1.3);
    b.mira += (m - b.mira) * k(0.18);
    const s = sin(b.h) * 0.55,
      c = -cos(b.h) * 0.55,
      y1 = piso(b.x + s, b.z + c),
      y0 = piso(b.x - s, b.z - c),
      y = (y0 + y1) / 2;
    // El cordón se sube en un par de cuadros, no de golpe.
    b.y = b.listo ? b.y + (y - b.y) * k(abs(y - b.y) > 0.6 ? 0.001 : 0.045) : y;
    b.cabeceo += (clamp(Math.atan((y1 - y0) / 1.1), -0.3, 0.3) - b.cabeceo) * (b.listo ? k(0.06) : 1);
    b.listo = true;
  }
  /**
   * Un auto del tránsito (city.js, drive) que tiene un ciclista adelante: se corre a la izquierda y lo pasa con más de un metro de aire; si no puede
   * (viene alguien de frente, uno a la par), espera atrás. Devuelve la velocidad deseada; el corrimiento va en c.shiftTo.
   */
  pasar(city, c, r0, v0, me) {
    if (c.kind === "bici" || !this.lista.length) return v0;
    const e = r0.e,
      fx = e.ux * r0.dir,
      fz = e.uz * r0.dir,
      lw = e.w / (e.oneway ? 1 : 2) / e.lanes;
    let v = v0;
    for (const b of this.lista) {
      const dx = b.x - c.x,
        dz = b.z - c.z,
        rel = dx * fx + dz * fz;
      if (rel > 42 || rel < -(c.len + 1.5) || abs((b.lift || 0) - (c.lift || 0)) > 2 || sin(b.h) * fx - cos(b.h) * fz < 0.5) continue;
      // Dónde va respecto del centro del carril (+ a la izquierda).
      const lat = dx * fz - dz * fx + (c.lat ?? c.shift);
      if (lat > lw * 0.6 || lat < -lw - 1) continue;
      const s = lat + b.wid + c.wid + BICI.aire;
      if (s <= Math.max(0, c.shift) * 0.98 && c.shift < 0.05) continue;
      const tope = city.margen(r0) - c.wid,
        propio = lw / 2 - c.wid, // hasta acá, sin salir de su carril
        dv = max(2.5, min(v0, e.speed) - b.v),
        tarda = (max(0, rel) + c.len + 3) / dv,
        ya = c.pasa === b && c.shift > s * 0.6 && rel < c.half + 2;
      let puede = s <= tope;
      if (puede && s > propio && !ya) {
        if (!e.oneway && city.meeting(c, 160, me) < tarda + 2.5) puede = false;
        else if (city.alLado(c, b, me)) puede = false;
        // Que del otro lado no haya estacionados ni columnas.
        else if (city.world?.obstacles)
          for (const d of [4, max(6, rel)]) {
            const w = city.walk(c, d, {}),
              x = w.x + w.fz * (s - c.shift),
              z = w.z - w.fx * (s - c.shift);
            if (city.world.obstacles(x, z, 3).some((o) => !o.peaje && lejos(x, z, o) < o[4] + c.wid + 0.15)) puede = false;
          }
      }
      if (puede) {
        if (c.pasa !== b) (c.pasa = b), this.cuenta.pasadas++, s > propio && (c.signal = { side: -1, until: city.clock + 1.6 });
        c.shiftTo = max(c.shiftTo || 0, min(s, tope));
        // Mientras no terminó de abrirse no se le tira encima; ya abierto, lo pasa sin correr.
        v = min(v, c.shift > s - 0.35 ? b.v + 8 : b.v + 2 + max(0, rel - c.half - 3) * 0.35);
      } else if (rel > 0) {
        c.pasa = null;
        v = min(v, b.v + max(0, rel - c.half - 5) * 0.4);
      }
    }
    if (c.pasa && !this.lista.includes(c.pasa)) c.pasa = null;
    return v;
  }
}
// Distancia de un punto al eje de una cápsula.
function lejos(x, z, [a, b, c, d]) {
  const vx = c - a,
    vz = d - b,
    t = clamp(((x - a) * vx + (z - b) * vz) / (vx * vx + vz * vz || 1), 0, 1);
  return hypot(x - a - vx * t, z - b - vz * t);
}
