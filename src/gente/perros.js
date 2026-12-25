// Los perros del barrio: duermen en la vereda o contra el cordón, caminan un rato por la cuadra, huelen, se sientan y se vuelven a echar. Cuando
// venís se levantan y se corren. Lógica pura (perros.test.js); se ven con el cuerpo de los de la ruta (perros-dibujo.js).
//
// Como todos, siempre se salvan: miran a los autos, trotan a la vereda, y si aun así uno los tocara, se los corre ese mismo paso.
import { contact } from "../fisica/collide.js";
import { abre, cadencia } from "../rutas/animales.js";

const { abs, sin, cos, hypot, min, max, sign, atan2, PI } = Math;
const clamp = (x, a, b) => max(a, min(b, x)),
  giro = (d) => atan2(sin(d), cos(d)),
  LARGO = 0.42, // medio
  RADIO = 95;
const PLANTA = { A: 2.2, W: 0.9, rr: 0.3 },
  PELOS = [0x9a6a3c, 0x3f3732, 0xd9c8a8, 0x6b4a30, 0xb58a55, 0x34302e, 0xe6dfd2];

/** Calles de barrio: con casas, tranquilas y a nivel. */
export const deBarrio = (e) => !e.rural && !e.ramp && !e.high && !e.dead && !e.metro && !e.shut && e.rank < 2.5 && e.speed < 50 / 3.6 && e.len > 30 && !e.seg?.bridge && !e.seg?.tunnel;

export class Perros {
  constructor({ random = Math.random } = {}) {
    this.r = random;
    this.max = 4;
    this.lista = [];
    this.estorbos = []; // los que están en la calzada (city.js frena por ellos)
    this.eventos = []; // ladridos { x, z }
    this.reloj = this.miraEn = 0;
    this.paseos = 2; // cuántos más, de paseo con alguien
    this.cuenta = { corridos: 0 };
  }
  reset() {
    this.lista.length = this.estorbos.length = 0;
    this.miraEn = 0;
  }
  /** ctx: { world, graph, p, cars, bocina, ojo: { x, z, fx, fz }, piso(x, z), forma } */
  tick(dt, ctx) {
    const { world, p } = ctx;
    if (!(dt > 0) || !world || !p || !ctx.graph) return;
    if (world !== this.mundo) this.reset(), (this.mundo = world);
    this.reloj += dt;
    if (this.reloj >= this.miraEn) {
      this.miraEn = this.reloj + 0.9;
      this.reparte(ctx);
    }
    const a = this.antes || p,
      salta = hypot(p.x - a.x, p.z - a.z) > 20,
      n = clamp(Math.ceil(dt * 30 - 1e-6), 1, 6);
    // Sólo los autos de cerca de alguno.
    const cerca = (ctx.cars || []).filter((c) => this.lista.some((q) => abs(c.x - q.x) + abs(c.z - q.z) < 45));
    for (let k = 1; k <= n; k++) {
      const u = salta ? 1 : k / n,
        yo = { x: a.x + (p.x - a.x) * u, z: a.z + (p.z - a.z) * u, h: p.h, vx: p.vx, vz: p.vz, lift: p.lift || 0, shape: ctx.forma || PLANTA };
      if (salta) (yo.x = p.x), (yo.z = p.z);
      for (const q of this.lista) this.paso(q, dt / n, ctx, [yo, ...cerca]);
    }
    this.antes = { x: p.x, z: p.z };
    this.estorbos.length = 0;
    for (const q of this.lista) {
      if (abs(q.off) < q.e.w / 2 + 0.1) this.estorbos.push(q);
      const y = ctx.piso(q.x, q.z);
      q.y = q.listo ? q.y + (y - q.y) * (1 - Math.exp(-dt / 0.06)) : y;
      q.listo = true;
    }
  }
  // Uno de los que caminan solos saca al perro: aparece con él, fuera de la vista.
  pasear(gente, p, seVe) {
    if (!gente?.list || this.lista.filter((q) => q.duenio).length >= this.paseos) return;
    for (const a of gente.list) {
      const d = hypot(a.x - p.x, a.z - p.z);
      if (a.e !== "camina" || a.con || a.perro || a.huella || a.camino?.length || a.pose || !a.lado || a.ropa.bolsa || a.ropa.paraguas || a.ropa.baston || a.ropa.quien === "obrero" || d < 28 || d > RADIO || seVe(a.x, a.z)) continue;
      const q = this.perro(a.lado.e, a.x - sin(a.h) * 0.9, a.z + cos(a.h) * 0.9, a.lado.s, a.lado.s * (a.lado.e.w / 2 + 1.6), { duenio: a, h: a.h, que: "pasea", echado: 0, cabeza: 0, talla: 0.7 + 0.4 * this.r() });
      a.perro = q;
      a.ritmo = min(a.ritmo, 1.15);
      this.lista.push(q);
      return;
    }
  }
  reparte({ world, graph, p, ojo, gente }) {
    const seVe = (x, z) => {
      if (!ojo) return false;
      const dx = x - ojo.x,
        dz = z - ojo.z,
        d = hypot(dx, dz);
      return d < 90 && (dx * ojo.fx + dz * ojo.fz) / (d || 1) > 0.35;
    };
    this.lista = this.lista.filter((q) => {
      const d = hypot(q.x - p.x, q.z - p.z);
      return !(d > RADIO + 45 || (d > RADIO && !seVe(q.x, q.z)) || (q.e.dead && !seVe(q.x, q.z)));
    });
    this.pasear(gente, p, seVe);
    if (this.lista.filter((q) => !q.duenio).length >= this.max) return;
    const calles = [...graph.near(p.x, p.z, RADIO)].filter(deBarrio);
    if (!calles.length || this.lista.length >= calles.length) return;
    for (let k = 0; k < 6; k++) {
      const e = calles[Math.floor(this.r() * calles.length)],
        t = 10 + this.r() * (e.len - 20),
        s = this.r() < 0.5 ? 1 : -1,
        // Echado contra el cordón, del lado de la calle, uno de cada tres: el que hay que esquivar.
        calle = this.r() < 0.33,
        o = s * (e.w / 2 + (calle ? -0.55 : 0.9 + 0.7 * this.r())),
        x = e.ax + e.ux * t - e.uz * o,
        z = e.az + e.uz * t + e.ux * o,
        d = hypot(x - p.x, z - p.z);
      if (d < 28 || d > RADIO || seVe(x, z) || this.lista.some((q) => hypot(q.x - x, q.z - z) < 25) || world.district?.covers?.(x, z) || this.choca(world, x, z, 0.45)) continue;
      const echado = calle || this.r() < 0.6;
      this.lista.push(this.perro(e, x, z, s, o, { que: echado ? "echado" : "camina", echado: echado ? 1 : 0, cabeza: echado ? 1 : 0 }));
      return;
    }
  }
  perro(e, x, z, s, o, mas) {
    return {
        id: -5000 - Math.floor(this.r() * 1e6), e, x, z, y: 0, off: o, lado: s, h: this.r() * 2 * PI, v: 0, vx: 0, vz: 0, half: LARGO, wid: 0.15, state: "animal", lift: 0, stuck: 0,
        hasta: this.reloj + 5 + 25 * this.r(), pelo: PELOS[Math.floor(this.r() * PELOS.length)], manto: this.r() < 0.3 ? 1 : this.r() < 0.2 ? 2 : 0, talla: 0.82 + 0.36 * this.r(),
        fase: this.r() * 6, trote: 0, cola: 0, colaT: this.r() * 6, mira: 0, sentido: this.r() < 0.5 ? 1 : -1, susto: 0, carril: 0.9 + 0.7 * this.r(), ...mas,
    };
  }
  choca(world, x, z, r) {
    return (world.obstacles?.(x, z, 2) || []).some((o) => cerca(x, z, o) < o[4] + r);
  }
  paso(q, dt, { world, bocina }, autos) {
    const { e } = q,
      nx = -e.uz,
      nz = e.ux;
    q.off = (q.x - e.ax) * nx + (q.z - e.az) * nz;
    const t = (q.x - e.ax) * e.ux + (q.z - e.az) * e.uz,
      peligro = this.mirar(q, autos, bocina);
    let wx = 0,
      wz = 0,
      vel = 0;
    if (peligro) {
      if (!(q.susto > 0) && this.r() < 0.5 && this.reloj > (q.ladraEn || 0)) this.eventos.push({ x: q.x, z: q.z }), (q.ladraEn = this.reloj + 9);
      q.susto = 1.4;
      [wx, wz, vel] = peligro;
    } else if ((q.susto = max(0, q.susto - dt)) > 0) {
      // Ya en la vereda, mira cómo pasa.
    } else if (q.duenio) {
      // Un poco adelante y al costado de quien lo lleva; si se queda oliendo, la correa lo trae.
      const a = q.duenio,
        lado = q.sentido,
        huele = sin(this.reloj * 0.4 + q.colaT * 0 + q.carril * 40) > 0.8,
        x = a.x + sin(a.h) * (huele ? -0.5 : 0.75) + cos(a.h) * 0.4 * lado,
        z = a.z - cos(a.h) * (huele ? -0.5 : 0.75) + sin(a.h) * 0.4 * lado,
        d = hypot(x - q.x, z - q.z);
      q.e = a.lado?.e || q.e;
      if (d > 0.12) [wx, wz, vel] = [x - q.x, z - q.z, min(4.5, a.v * 0.9 + d * 1.5)];
    } else if (abs(q.off) < e.w / 2 + 0.5 && !(q.que === "echado")) {
      // Quedó en la calle: termina de irse a su vereda.
      [wx, wz, vel] = [nx * q.lado, nz * q.lado, 1.6];
    } else if (this.reloj > q.hasta) {
      const u = this.r();
      if (q.que === "camina" || q.que === "corrido") (q.que = u < 0.4 ? "echado" : "huele"), (q.hasta = this.reloj + (q.que === "echado" ? 15 + 40 * this.r() : 2 + 3 * this.r()));
      else (q.que = "camina"), (q.hasta = this.reloj + 6 + 14 * this.r()), u < 0.3 && (q.sentido *= -1);
    } else if (q.que === "camina") {
      // Por la vereda, con un poco de ida y vuelta de costado; en la punta pega la vuelta.
      if (t < 7) q.sentido = 1;
      else if (t > e.len - 7) q.sentido = -1;
      const meta = q.lado * (e.w / 2 + q.carril + 0.25 * sin(this.reloj * 0.35 + q.fase * 0));
      [wx, wz, vel] = [e.ux * q.sentido + nx * clamp(meta - q.off, -0.8, 0.8), e.uz * q.sentido + nz * clamp(meta - q.off, -0.8, 0.8), 1.15 * q.talla];
    }
    // El dueño se fue, salió corriendo o quedó lejos: se suelta y sigue como cualquiera.
    const a = q.duenio;
    if (a && (a.borrar || a.oculto || a.perro !== q || !(a.e === "camina" || a.e === "espera" || a.e === "cruza") || hypot(a.x - q.x, a.z - q.z) > 4)) {
      if (a.pose === 15) a.pose = 0;
      a.perro = q.duenio = null;
      (q.que = "camina"), (q.hasta = this.reloj + 8);
    } else if (a && !a.pose) a.pose = 15; // POSE.correa
    if (peligro && q.que !== "corrido") (q.que = "corrido"), (q.hasta = this.reloj + 2.5 + 3 * this.r());
    // Se levanta antes de caminar: a las apuradas, en dos décimas.
    const quiereEchado = q.que === "echado" && !vel && q.susto <= 0;
    q.echado = clamp(q.echado + (quiereEchado ? dt / 0.9 : -dt / (peligro ? 0.22 : 0.7)), 0, 1);
    if (q.echado > 0.35) vel = 0;
    const l = hypot(wx, wz) || 1;
    // Rodea árboles, postes y tachos.
    if (vel > 0) {
      for (const o of world.obstacles?.(q.x, q.z, 1.6) || []) {
        const d = cerca(q.x, q.z, o, C) - o[4];
        if (d < 0.75 && d > -0.3) {
          const px = q.x - C.x,
            pz = q.z - C.z,
            m = hypot(px, pz) || 1,
            hacia = (wx * px + wz * pz) / (l * m);
          if (hacia < 0) {
            // Por el costado que menos lo desvía.
            const lado = sign(wx * -pz + wz * px) || 1,
              k = (0.75 - d) * 1.6;
            wx += (-pz / m) * lado * k * l + (px / m) * k * 0.6 * l;
            wz += (px / m) * lado * k * l + (pz / m) * k * 0.6 * l;
          }
        }
      }
    }
    const L = hypot(wx, wz) || 1,
      ax = (wx / L) * vel - q.vx,
      az = (wz / L) * vel - q.vz,
      m = hypot(ax, az),
      tope = (peligro ? 22 : 3.5) * dt,
      f = m > tope ? tope / m : 1;
    q.vx += ax * f;
    q.vz += az * f;
    q.x += q.vx * dt;
    q.z += q.vz * dt;
    // Quieto no puede meterse en nada: buscar obstáculos era casi todo lo que costaban.
    for (const o of (vel > 0 || hypot(q.vx, q.vz) > 0.01 ? world.obstacles?.(q.x, q.z, 1.2) : null) || []) {
      const d = cerca(q.x, q.z, o, C),
        falta = o[4] + 0.2 - d;
      if (falta > 0 && d > 1e-3) (q.x += ((q.x - C.x) / d) * falta), (q.z += ((q.z - C.z) / d) * falta);
    }
    q.v = hypot(q.vx, q.vz);
    if (q.v > 0.12) q.h += clamp(giro(atan2(q.vx, -q.vz) - q.h), -(2.5 + 2.5 * q.v) * dt, (2.5 + 2.5 * q.v) * dt);
    this.salvar(q, autos);
    // Para el dibujo: las patas van con lo que avanza.
    q.fase += cadencia("perro", q.v, q.talla) * dt;
    q.trote += (abre(q.v, 9) - q.trote) * min(1, dt * 10);
    const baja = q.que === "huele" ? 1 : quiereEchado ? 0.75 : 0;
    q.cabeza += ((q.susto > 0 ? -0.15 : baja) - q.cabeza) * min(1, dt * 4);
    // La cola se mueve cuando camina contento, y de a ratos echado.
    q.colaT += dt * 11;
    const menea = q.susto > 0 ? 0 : q.que === "camina" || q.duenio ? 0.8 : sin(this.reloj * 0.7 + q.talla * 40) > 0.75 ? 0.7 : 0;
    q.cola += (menea - q.cola) * min(1, dt * 3);
  }
  /** [x, z, velocidad] para correrse del primero que le pasa cerca, o null. Al de la calle le alcanza con volver a la vereda. */
  mirar(q, autos, bocina) {
    let peor = null;
    autos.forEach((a, i) => {
      const v = hypot(a.vx, a.vz);
      if (v < 1.2 || abs((a.lift || 0) - q.lift) > 2) return;
      const ux = a.vx / v,
        uz = a.vz / v,
        rx = q.x - a.x,
        rz = q.z - a.z,
        F = a.shape || PLANTA,
        along = rx * ux + rz * uz,
        lat = -rx * uz + rz * ux,
        t = max(0, along - F.A - 0.4) / v,
        ancho = F.W + 0.75 + min(0.5, 0.02 * max(0, along));
      if (along < -F.A - 0.5 || t > (bocina && i === 0 ? 3.4 : 2.3) || abs(lat) > ancho || (peor && peor.t <= t)) return;
      peor = { t, ux, uz, lat, W: F.W };
    });
    if (!peor) return (q.para = 0), null;
    const { e } = q,
      nx = -e.uz,
      nz = e.ux,
      enCalle = abs(q.off) < e.w / 2 + 0.4,
      paralelo = abs(peor.ux * e.ux + peor.uz * e.uz) > 0.7;
    // Trota si hay tiempo; si no, corre.
    const vel = clamp((peor.W + 1.4) / max(0.25, peor.t - 0.3), 2.2, 7);
    if (enCalle && paralelo && peor.lat * (peor.ux * e.ux + peor.uz * e.uz) * q.lado > -0.4) return [nx * q.lado, nz * q.lado, vel];
    q.para ||= sign(peor.lat) || 1;
    return [-peor.uz * q.para, peor.ux * q.para, vel];
  }
  salvar(q, autos) {
    for (let n = 0; n < 4; n++) {
      let hubo = false;
      for (const a of autos) {
        if (abs(a.x - q.x) + abs(a.z - q.z) > 16 || abs((a.lift || 0) - q.lift) > 2) continue;
        const s = sin(q.h) * LARGO,
          c = -cos(q.h) * LARGO,
          F = a.shape || PLANTA,
          k = contact(a, [q.x - s, q.z - c, q.x + s, q.z + c, 0.24], F);
        if (!k) continue;
        hubo = true;
        const rx = cos(a.h),
          rz = sin(a.h),
          lat = (q.x - a.x) * rx + (q.z - a.z) * rz;
        if (n < 2) {
          const d = sign(lat) || 1,
            falta = max(0.02, F.W + 0.26 + LARGO * abs(sin(q.h - a.h)) - d * lat);
          q.x += rx * d * falta;
          q.z += rz * d * falta;
        } else {
          q.x -= k.nx * (k.depth + 0.02);
          q.z -= k.nz * (k.depth + 0.02);
        }
        this.cuenta.corridos++;
      }
      if (!hubo) return;
    }
  }
}
const C = { x: 0, z: 0 };
// Distancia de un punto al eje de una cápsula; en `out`, el punto más cercano.
function cerca(x, z, [a, b, c, d], out = C) {
  const vx = c - a,
    vz = d - b,
    t = clamp(((x - a) * vx + (z - b) * vz) / (vx * vx + vz * vz || 1), 0, 1);
  out.x = a + vx * t;
  out.z = b + vz * t;
  return hypot(x - out.x, z - out.z);
}
