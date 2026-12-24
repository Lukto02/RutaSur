// Motores grabados: public/sonido/motores.bin trae los ciclos de motores de verdad (survey/sonido-banco.py lo arma;
// grabaciones, autores y licencias en creditos.html). Lo usa sintesis.js, en el worklet o en node.
//
// El motor del juego gira con una fase en ciclos (dos vueltas de cigüeñal). Cada capa lee su banco por esa fase: el
// ciclo k de la grabación ocupa exactamente un ciclo del motor, así las vueltas son las del auto y el timbre, el que
// tenía el motor de verdad cerca de esas vueltas. Mientras la grabación siga pareciéndose en vueltas se la sigue de
// corrido; si no, se pasa a otro lugar con un fundido de uno o más ciclos enteros, con los cilindros alineados: no hay lazo.
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

// ADPCM (IMA): cuatro bits por muestra.
const PASOS = [7];
while (PASOS[PASOS.length - 1] < 32767) PASOS.push(Math.min(32767, Math.max(PASOS[PASOS.length - 1] + 1, Math.floor(PASOS[PASOS.length - 1] * 1.1))));
PASOS.length = 89;
const INDICE = [-1, -1, -1, -1, 2, 4, 6, 8];

/** Los bancos de un motores.bin. Se descomprime de a poco (`avanzar`), para no cortar el audio al cargar. */
export class Bancos {
  constructor(buffer) {
    const dv = new DataView(buffer);
    if (dv.getUint32(0, false) !== 0x52534d31) throw new Error("motores.bin: formato desconocido");
    const largo = dv.getUint32(4, true),
      crudo = new Uint8Array(buffer, 8, largo);
    // TextDecoder no existe en el AudioWorklet de todos los navegadores; la cabecera es ASCII.
    let txt = "";
    for (let i = 0; i < largo; i += 4096) txt += String.fromCharCode.apply(null, crudo.subarray(i, i + 4096));
    const cab = JSON.parse(txt);
    this.sr = cab.sr;
    this.bytes = new Uint8Array(buffer, 8 + largo);
    this.lista = [];
    this.b = {};
    for (const nombre in cab.bancos) {
      const o = cab.bancos[nombre],
        marcas = [],
        rpm = [],
        ok = [];
      for (const t of o.tramos) {
        for (let i = 0; i < t.m.length; i++) {
          marcas.push(t.m[i]);
          const L = t.m[i + 1] - t.m[i];
          rpm.push(i + 1 < t.m.length ? (120 * cab.sr) / L : 0);
          // Usable de comienzo: bien seguido y con su vecino también (el fundido dura dos ciclos como poco).
          ok.push(i + 2 < t.m.length && t.q[i] === "1" && t.q[i + 1] === "1" && t.m[i] >= 2 ? 1 : 0);
        }
      }
      // Hasta qué marca se puede leer desde cada una: el final de su tramo.
      const fin = new Int32Array(marcas.length);
      let k = 0;
      for (const t of o.tramos) {
        for (let i = 0; i < t.m.length; i++) fin[k + i] = k + t.m.length - 1;
        k += t.m.length;
      }
      const orden = [];
      for (let i = 0; i < marcas.length; i++) if (ok[i]) orden.push(i);
      orden.sort((a, b) => rpm[a] - rpm[b]);
      const banco = { nombre, sr: cab.sr, de: o.de, n: o.n, x: new Int16Array(o.n + 4), marcas: Float64Array.from(marcas), rpm: Float32Array.from(rpm), fin, orden, min: rpm[orden[0]], max: rpm[orden[orden.length - 1]], listo: false };
      this.b[nombre] = banco;
      this.lista.push(banco);
    }
    this.i = this.n = this.pred = this.ind = 0;
  }
  get listo() {
    return this.i >= this.lista.length;
  }
  /** Descomprime hasta `n` muestras más. */
  avanzar(n) {
    while (n > 0 && !this.listo) {
      const o = this.lista[this.i],
        by = this.bytes,
        hasta = Math.min(o.n, this.n + n);
      n -= hasta - this.n;
      let pred = this.pred,
        ind = this.ind;
      for (let k = this.n; k < hasta; k++) {
        const v = by[o.de + (k >> 1)],
          c = k & 1 ? v >> 4 : v & 15,
          p = PASOS[ind];
        let d = p >> 3;
        if (c & 4) d += p;
        if (c & 2) d += p >> 1;
        if (c & 1) d += p >> 2;
        pred += c & 8 ? -d : d;
        pred = pred > 32767 ? 32767 : pred < -32768 ? -32768 : pred;
        ind += INDICE[c & 7];
        ind = ind < 0 ? 0 : ind > 88 ? 88 : ind;
        o.x[k] = pred;
      }
      this.pred = pred;
      this.ind = ind;
      this.n = hasta;
      if (hasta === o.n) {
        o.listo = true;
        this.i++;
        this.n = this.pred = this.ind = 0;
      }
    }
    if (this.listo) this.bytes = null;
  }
}

// Una muestra entre dos de la grabación, con la cúbica de Hermite (lineal apagaría los agudos).
function leer(x, p) {
  const i = p | 0,
    f = p - i,
    a = x[i - 1] || 0,
    b = x[i],
    c = x[i + 1],
    d = x[i + 2],
    m = 0.5 * (c - a),
    u = b - c,
    w = m + u,
    q = w + 0.5 * (d - b) + u;
  return (((q * f - (w + q)) * f + m) * f + b) * 3.0517578125e-5;
}

// Cuánto puede estirarse la grabación hacia arriba antes de pasar a "golpes sueltos" (ver Capa).
const ESTIRA = 1.22;

/** Una capa: un banco leído por la fase del motor. `tono` corre el timbre (0,9: un motor más grande y grave). */
export class Capa {
  constructor(sr, az, banco, tono = 1) {
    this.sr = sr;
    this.az = az;
    this.b = banco;
    this.tono = tono;
    this.k = -1; // ciclo de la grabación que suena
    this.g = [0, 1, 2, 3, 4, 5].map(() => ({ on: false, k: 0, u: 0, n: 1, p: 0, r: 1, a: 0 }));
    this.sig = 0;
    this.vistos = [-99, -99, -99, -99]; // de dónde salieron los últimos
    this.cuarto = 0;
    this.H = 1;
  }
  // De dónde seguir para estas vueltas: de corrido si sirve; si no, al azar entre los parecidos.
  elegir(rpm, H, seguir = true) {
    const b = this.b,
      meta = clamp(rpm / this.tono, b.min * 1.01, b.max * 0.99);
    if (seguir && this.k >= 0) {
      const k = this.k + this.H;
      if (k + this.H + H <= b.fin[this.k] && Math.abs(b.rpm[k + H] / meta - 1) < 0.05 && Math.abs(b.rpm[k] / meta - 1) < 0.05) return (this.k = k);
    }
    const o = b.orden;
    let lo = 0,
      hi = o.length;
    for (let a = 0, z = hi; a < z; ) {
      const m = (a + z) >> 1;
      if (b.rpm[o[m]] < meta * 0.97) lo = a = m + 1;
      else z = m;
    }
    for (let a = lo, z = o.length; a < z; ) {
      const m = (a + z) >> 1;
      if (b.rpm[o[m]] <= meta * 1.03) a = m + 1;
      else hi = z = m;
    }
    if (hi - lo < 8) {
      lo = Math.max(0, Math.min(lo, hi) - 4);
      hi = Math.min(o.length, lo + 12);
    }
    let k = o[lo];
    for (let i = 0; i < 8; i++) {
      const c = o[lo + Math.floor(this.az.u() * (hi - lo))];
      if (c + this.H + H > b.fin[c]) continue;
      k = c;
      if (!this.vistos.some((v) => Math.abs(v - c) < 3)) break;
    }
    if (k + this.H + H > b.fin[k]) k = b.fin[k] - this.H - H;
    this.vistos.shift();
    this.vistos.push(k);
    return (this.k = k);
  }
  /**
   * Una muestra. fase: ciclos del motor (crece sin parar); d: cuánto creció en esta muestra; rpm: las del motor.
   * Fuera de lo grabado (un diésel arriba de 2000) no se estira más: se largan los encendidos sueltos de la
   * grabación, cada uno con su timbre, al ritmo de las vueltas.
   */
  muestra(d, rpm) {
    const b = this.b,
      gs = this.g;
    this.sig -= d;
    if (this.sig <= 0) {
      const tope = b.max * this.tono * ESTIRA;
      if (rpm > tope) {
        // Un encendido (un cuarto de ciclo a cada lado), con la velocidad apenas corrida.
        this.sig += 0.25;
        let g = null;
        for (let i = 0; i < gs.length; i++) if (!gs[i].on) g = gs[i];
        if (g) {
          const k = this.cuarto % 4 === 0 || this.k < 0 ? this.elegir(rpm, 1, false) : this.k,
            L = b.marcas[k + 1] - b.marcas[k],
            r = (b.sr / this.sr) * this.tono * (rpm / tope) ** 0.4 * (1 + 0.01 * this.az.n());
          g.on = true;
          g.modo = 1;
          g.p = Math.max(2, b.marcas[k] + ((this.cuarto % 4) / 4 - 0.15) * L);
          g.r = r;
          g.u = 0;
          g.n = (L * 0.5) / r;
          const encima = (g.n * rpm) / 30 / this.sr;
          g.a = (0.92 + 0.16 * this.az.u()) / Math.max(1, (0.5 * encima) ** 0.75);
        }
        this.cuarto++;
      } else {
        const H = Math.max(1, Math.round((rpm / 120) * 0.05));
        this.sig += H;
        let g = null;
        for (let i = 0; i < gs.length; i++) if (!gs[i].on) g = gs[i];
        if (g) {
          g.k = this.elegir(rpm, H);
          g.on = true;
          g.modo = 0;
          // Sube mientras baja el anterior y baja mientras sube el que sigue: juntos suman siempre 1.
          g.u = 0;
          g.a = this.H;
          g.n = this.H + H;
          this.H = H;
        }
      }
    }
    let y = 0;
    const m = b.marcas;
    for (let i = 0; i < gs.length; i++) {
      const g = gs[i];
      if (!g.on) continue;
      if (g.modo) {
        const t = g.u / g.n;
        if (t >= 1 || g.p > b.n - 3) {
          g.on = false;
          continue;
        }
        // Entra rápido (el golpe del encendido) y se apaga más lento.
        const s = t < 0.3 ? t / 0.3 : (1 - t) / 0.7,
          v = s * s * (3 - 2 * s);
        y += leer(b.x, g.p) * v * g.a;
        g.p += g.r;
        g.u++;
      } else {
        g.u += d;
        if (g.u >= g.n) {
          g.on = false;
          continue;
        }
        const c = g.u | 0,
          k = g.k + c,
          p = m[k] + (g.u - c) * (m[k + 1] - m[k]),
          s = g.u < g.a ? g.u / g.a : (g.n - g.u) / (g.n - g.a);
        y += leer(b.x, p) * s * s * (3 - 2 * s);
      }
    }
    return y;
  }
}

/**
 * El carácter de cada auto (id de physics.js). ral: ralentí; bajo y alto: a fondo, y a qué vueltas pasa de uno a otro;
 * suelta: reteniendo; tono: tamaño del motor (menos de 1, más grave); pk: [Hz, Q, dB]...; lp: lo más agudo que deja
 * pasar; cano: largo del escape (m) y cuánto se oye; aire: admisión; mec: válvulas e inyectores; tiembla: ralentí
 * desparejo; pop: cuánto tosen al soltar los de fábrica (los de carburador).
 */
const BASE = { ral: "ralentiB", bajo: "nafta8", alto: "nafta16", pasa: 2900, suelta: "suelta16", tono: 1, pk: [], lp: 7000, cano: [2.8, 0.5], aire: 0.5, mec: 0.5, tiembla: 0.5, pop: 0.15, vol: 1 };
export const AUTOS = {
  // 1.6 de 8 válvulas: grueso, algo ronco en el medio.
  gol: { tono: 0.94, ral: "ralenti", pasa: 3300, pk: [[165, 1, 3], [520, 1.1, 3]], lp: 6000, cano: [2.9, 0.6], mec: 0.5, tiembla: 0.5 },
  // 1.6 de 16 válvulas: más fino y parejo, sube cantando.
  p208: { tono: 1.05, ral: "ralentiB", pasa: 2500, pk: [[330, 1.2, 2.5], [1500, 0.9, 3]], lp: 8500, cano: [2.6, 0.35], aire: 0.8, mec: 0.4, tiembla: 0.25 },
  // Carburador, varillas y escape cortito: rasposo, medio, con ruido de válvulas.
  r12: { tono: 1.0, ral: "ralentiC", pasa: 4700, pk: [[260, 1.2, 4], [900, 1, 4], [90, 0.8, -4]], lp: 5200, cano: [2.3, 0.75], aire: 0.9, mec: 1.2, tiembla: 1, pop: 0.6 },
  // Fire 1.3: chico, agudo y metálico.
  uno: { tono: 1.13, ral: "ralentiC", pasa: 3900, pk: [[420, 1.1, 4], [1900, 1, 4], [110, 0.7, -4]], lp: 7000, cano: [2.1, 0.55], aire: 0.6, mec: 1, tiembla: 0.7, pop: 0.3 },
  // 1.8 de 16 válvulas, bien silenciado.
  corolla: { tono: 0.9, ral: "ralentiB", pasa: 2700, pk: [[210, 0.9, 2], [2200, 0.8, -4]], lp: 4800, cano: [3.2, 0.4], aire: 0.6, mec: 0.2, tiembla: 0.1, vol: 0.85 },
  // 2.8 turbodiésel.
  hilux: { diesel: true, tono: 1, ral: "ralentiD", bajo: "diesel", alto: "diesel", pasa: 1600, suelta: "diesel", pk: [[120, 0.9, 3], [1700, 0.9, 4]], lp: 6000, cano: [3.6, 0.5], aire: 0.8, mec: 1, tiembla: 0.3, silba: 0.45, pop: 0 },
  // 2.0 de varillas, carburador: hondo, tranquilo, ronco a fondo.
  p504: { tono: 0.86, ral: "ralenti", pasa: 4500, pk: [[120, 0.9, 4], [380, 1, 3], [1500, 0.8, -2]], lp: 4400, cano: [3.4, 0.9], aire: 0.8, mec: 0.7, tiembla: 0.9, pop: 0.6 },
  // Kangoo 1.6 de 8 válvulas: caja vacía que retumba.
  furgon: { tono: 0.97, ral: "ralentiC", pasa: 3300, pk: [[145, 1.6, 6], [700, 1, 2]], lp: 5000, cano: [3.0, 0.55], mec: 0.8, tiembla: 0.5, pop: 0.2 },
};
AUTOS.hilux4x4 = AUTOS.hilux;
export const deAuto = (nombre, diesel) => ({ ...BASE, ...(AUTOS[nombre] || (diesel ? AUTOS.hilux : AUTOS.p208)) });

/** El motor de un auto: ralentí, a fondo (dos tomas según vueltas) y reteniendo, fundidos según vueltas y carga. */
export class MotorReal {
  /** barato: los del tránsito, con cruces cortos (casi siempre una sola capa sonando). */
  constructor(sr, az, bancos, auto, barato = false) {
    this.sr = sr;
    this.auto = auto;
    this.barato = barato;
    const c = (n, t = auto.tono) => new Capa(sr, az, bancos.b[n], t);
    this.ral = c(auto.ral, 1 + (auto.tono - 1) * 0.5);
    this.bajo = c(auto.bajo);
    this.alto = auto.alto === auto.bajo ? null : c(auto.alto);
    this.suelta = auto.suelta === auto.bajo ? null : c(auto.suelta);
    this.fase = 0;
    this.w = [1, 0, 0, 0];
    this.p = [1, 0, 0, 0];
  }
  // Cuánto de cada capa (una vez por bloque).
  bloque(rpm, carga) {
    const a = this.auto,
      e = (x, a, b) => {
        const t = clamp((x - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
      },
      ral = 1 - e(rpm, a.diesel ? 950 : 1050, a.diesel ? 1350 : this.barato ? 1400 : 1900),
      alto = this.alto ? e(rpm, a.pasa * 0.94, a.pasa * 1.06) : 0,
      // Por debajo de lo que se grabó soltando (1300 rpm) y a media carga siguen las otras.
      fondo = this.suelta ? (this.barato ? e(carga, 0.14, 0.2) : e(carga, 0.02, 0.5)) : 1,
      cruce = (t) => Math.sin((t * Math.PI) / 2);
    const g = cruce(1 - ral);
    this.p[0] = cruce(ral);
    this.p[1] = g * cruce(fondo) * cruce(1 - alto);
    this.p[2] = g * cruce(fondo) * cruce(alto);
    this.p[3] = g * cruce(1 - fondo);
  }
  muestra(rpm) {
    const d = rpm / 120 / this.sr,
      w = this.w,
      p = this.p;
    let y = 0;
    for (let i = 0; i < 4; i++) w[i] += (p[i] - w[i]) * 0.002;
    if (w[0] > 0.004) y += this.ral.muestra(d, rpm) * w[0];
    if (w[1] > 0.004) y += this.bajo.muestra(d, rpm) * w[1];
    if (this.alto && w[2] > 0.004) y += this.alto.muestra(d, rpm) * w[2];
    if (this.suelta && w[3] > 0.004) y += this.suelta.muestra(d, rpm) * w[3];
    return y;
  }
}

/** El caño: una guía de onda con la reflexión invertida de la punta abierta (los pulsos vuelven y arman las resonancias). */
export class Cano {
  constructor(sr, largo) {
    this.x = new Float32Array(4096);
    this.i = 0;
    this.y = 0;
    this.largo(sr, largo);
  }
  largo(sr, metros) {
    // Gas caliente: el sonido corre a ~480 m/s.
    this.n = Math.min(4000, Math.max(8, Math.round((2 * metros * sr) / 480)));
  }
  run(e, vuelve) {
    const s = this.x[(this.i - this.n) & 4095];
    this.y += (s - this.y) * 0.22;
    const v = e - vuelve * this.y;
    this.x[this.i] = v;
    this.i = (this.i + 1) & 4095;
    return v;
  }
}

/**
 * Un petardeo: nafta que se prende en el caño. Una onda en N (sube en décimas de milisegundo y chupa), que rebota en
 * el caño y le da el cuerpo grave; el chasquido, ruido de pocos milisegundos cortado en dos o tres; y la cola, el
 * fogonazo que se va y la calle que lo devuelve. Cada uno sale distinto. `sordo`: por el silenciador (los de fábrica).
 */
export class Estampido {
  constructor(sr, az) {
    this.sr = sr;
    this.az = az;
    this.t = 99;
    this.fin = 0;
    this.cano = new Cano(sr, 2);
    this.eco = new Float32Array(16384);
    this.ie = 0;
    this.gl = this.gr = 1;
    this.modos = [0, 1, 2].map(() => ({ c1: 0, c2: 0, k: 0, a: 0, b: 0 }));
    this.b1 = this.b2 = this.g1 = this.g2 = this.ch = this.ch2 = this.ch3 = this.co = this.sa = 0;
  }
  libre() {
    return this.t > this.fin;
  }
  disparar(f, a, largo = 2.6, sordo = 0, gl = 1, gr = 1) {
    const az = this.az,
      sr = this.sr;
    this.t = 0;
    this.a = a;
    this.gl = gl;
    this.gr = gr;
    this.sube = 0.00025 + 0.0005 * az.u() + 0.0012 * sordo;
    this.d1 = (0.0016 + 0.0016 * az.u()) * (0.8 + 0.5 * f) * (1 + sordo);
    this.d2 = this.d1 * (1.8 + az.u());
    this.cano.largo(sr, largo * (0.55 + 0.35 * az.u()));
    this.cano.x.fill(0);
    this.g1 = this.g2 = 0;
    this.ag = 1 - Math.exp((-2 * Math.PI * 150) / sr);
    this.vuelve = 0.5 + 0.25 * az.u();
    // El golpe de aire en el pecho: una resonancia de 55 a 95 Hz que dura unas pocas vueltas.
    const w = (2 * Math.PI * (52 + 42 * az.u())) / sr,
      r = Math.exp(-1 / ((0.016 + 0.018 * f) * sr));
    this.c1 = 2 * r * Math.cos(w);
    this.c2 = -r * r;
    this.k = (0.09 * Math.sin(w)) / (0.4 * this.d1 * sr);
    this.b1 = this.b2 = 0;
    // Lo que canta la chapa del caño y del silenciador: tres modos cortos, siempre en otro lugar.
    for (let i = 0; i < 3; i++) {
      const m = this.modos[i],
        hz = [210 + 170 * az.u(), 430 + 330 * az.u(), 900 + 900 * az.u()][i] * (1 - 0.35 * sordo),
        q = Math.exp(-1 / ([0.011, 0.006, 0.003][i] * (0.7 + 0.9 * az.u()) * sr)),
        o = (2 * Math.PI * hz) / sr;
      m.c1 = 2 * q * Math.cos(o);
      m.c2 = -q * q;
      m.k = ([0.75, 0.6, 0.34 * (1 - 0.7 * sordo)][i] * (0.6 + 0.7 * az.u()) * Math.sin(o)) / (0.12 * this.d1 * sr);
      m.a = m.b = 0;
    }
    this.chasq = (0.8 + 0.7 * az.u()) * (1 - 0.8 * sordo);
    this.tch = 0.0035 + 0.006 * az.u();
    this.ach = 1 - Math.exp((-2 * Math.PI * (1700 + 2300 * az.u()) * (1 - 0.75 * sordo)) / sr);
    // Uno a tres rebrotes del chasquido.
    this.reb = [0.004 + 0.008 * az.u(), 0.012 + 0.014 * az.u(), az.u() < 0.5 ? 0.028 + 0.02 * az.u() : 9];
    this.cola = 0.05 + 0.07 * f;
    this.nco = 0.1 + 0.12 * f;
    this.ecos = [0.017 + 0.01 * az.u(), 0.039 + 0.015 * az.u(), 0.071 + 0.03 * az.u(), 0.118 + 0.05 * az.u()].map((s) => Math.round(s * sr));
    this.eco.fill(0);
    this.fin = 0.55;
  }
  muestra() {
    const t = this.t;
    if (t > this.fin) return 0;
    this.t += 1 / this.sr;
    const az = this.az;
    // Onda en N.
    let n = 0;
    if (t < this.sube) n = t / this.sube;
    else if (t < this.sube + this.d1) n = 1 - ((t - this.sube) / this.d1) * 1.55;
    else if (t < this.sube + this.d1 + this.d2) n = -0.55 * (1 - (t - this.sube - this.d1) / this.d2);
    // El caño, sin lo de abajo de ~150 Hz: en una grabación de verdad ahí hay menos del 5 % y acá se comía el golpe.
    let c = this.cano.run(n, this.vuelve);
    this.g1 += (c - this.g1) * this.ag;
    c -= this.g1;
    this.g2 += (c - this.g2) * this.ag;
    c -= this.g2;
    const bom = this.c1 * this.b1 + this.c2 * this.b2 + n * this.k;
    this.b2 = this.b1;
    this.b1 = bom;
    let mod = 0;
    for (let i = 0; i < 3; i++) {
      const m = this.modos[i],
        v = m.c1 * m.a + m.c2 * m.b + n * m.k;
      m.b = m.a;
      mod += m.a = v;
    }
    // Chasquido.
    let e = Math.exp(-t / this.tch);
    for (let i = 0; i < 3; i++) if (t > this.reb[i]) e += (0.45 - 0.1 * i) * Math.exp(-(t - this.reb[i]) / (this.tch * 0.8));
    const r = az.n();
    this.ch += (r - this.ch) * this.ach;
    this.ch3 += (this.ch - this.ch3) * this.ach;
    this.ch2 += (this.ch3 - this.ch2) * 0.06;
    const chas = (this.ch3 - this.ch2) * e * this.chasq * 2.6;
    // Fogonazo: ruido grave que se apaga.
    this.co += (az.n() - this.co) * 0.07;
    const cola = this.co * this.nco * Math.exp(-t / this.cola) * (1 - Math.exp(-t / 0.004)) * 2.6;
    let y = Math.tanh((c * 0.42 + bom + mod + chas + cola) * 1.1);
    // La calle: cuatro rebotes, cada vez más apagados.
    const E = this.eco,
      q = this.ie;
    E[q] = y;
    let v = 0;
    for (let i = 0; i < 4; i++) v += E[(q - this.ecos[i]) & 16383] * (0.17 - 0.035 * i);
    this.sa += (v - this.sa) * 0.16;
    E[q] += this.sa * 0.5;
    this.ie = (q + 1) & 16383;
    const cierre = t > this.fin - 0.06 ? (this.fin - t) / 0.06 : 1;
    return (y + this.sa) * this.a * cierre;
  }
}
