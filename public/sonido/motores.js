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
  p208: { tono: 1.05, ral: "ralentiB", pasa: 2500, pk: [[330, 1.2, 2.5], [1500, 0.9, 3]], lp: 8500, cano: [2.6, 0.35], aire: 0.8, mec: 0.4, tiembla: 0.25, pop: 0.05 },
  // Carburador, varillas y escape cortito: rasposo, medio, con ruido de válvulas.
  r12: { tono: 1.0, ral: "ralentiC", pasa: 4700, pk: [[260, 1.2, 4], [900, 1, 4], [90, 0.8, -4]], lp: 5200, cano: [2.3, 0.75], aire: 0.9, mec: 1.2, tiembla: 1, pop: 0.6 },
  // Fire 1.3: chico, agudo y metálico.
  uno: { tono: 1.13, ral: "ralentiC", pasa: 3900, pk: [[420, 1.1, 4], [1900, 1, 4], [110, 0.7, -4]], lp: 7000, cano: [2.1, 0.55], aire: 0.6, mec: 1, tiembla: 0.7, pop: 0.3 },
  // 1.1 de varillas y escape cortito: finito y traqueteador.
  r4: { tono: 0.98, ral: "ralentiC", pasa: 4000, pk: [[230, 1.2, 4], [820, 1, 4], [90, 0.8, -4]], lp: 5000, cano: [1.9, 0.7], aire: 0.9, mec: 1.3, tiembla: 1.1, pop: 0.5 },
  // 1.6 de varillas y carburador: tranquilo, con ruido de válvulas.
  p404: { tono: 0.93, ral: "ralentiC", pasa: 4400, pk: [[140, 1, 4], [430, 1, 3], [1500, 0.8, -2]], lp: 4600, cano: [3.1, 0.8], aire: 0.8, mec: 0.9, tiembla: 0.9, pop: 0.5 },
  // 1.8 de dieciséis válvulas: lleno abajo, áspero arriba.
  argo: { tono: 1.02, ral: "ralentiB", pasa: 3000, pk: [[180, 1, 3], [900, 0.9, 2.5]], lp: 6800, cano: [2.7, 0.5], aire: 0.8, mec: 0.35, tiembla: 0.25, pop: 0.1 },
  // 1.6 de varillas a carburador: seco, más parejo que el del 12.
  r9: { tono: 1.0, ral: "ralentiC", pasa: 4200, pk: [[160, 1, 3], [700, 1, 3], [2000, 0.8, -2]], lp: 5200, cano: [2.9, 0.7], aire: 0.7, mec: 0.75, tiembla: 0.6, pop: 0.4 },
  // 2.0 de dieciséis válvulas, moderno y aislado.
  duster: { tono: 0.97, ral: "ralentiB", pasa: 4600, pk: [[130, 1, 3], [520, 1, 2]], lp: 5200, cano: [3.4, 0.7], aire: 0.8, mec: 0.4, tiembla: 0.3, pop: 0.2 },
  // 2.0 de ocho válvulas a inyección: lleno y parejo.
  p405: { tono: 0.92, ral: "ralenti", pasa: 3300, pk: [[170, 1, 2], [600, 1, 2], [1800, 0.9, 3.5]], lp: 6500, cano: [3.1, 0.55], aire: 0.7, mec: 0.45, tiembla: 0.4, pop: 0.15 },
  // 2.0 de aluminio con carburador doble: grave y lleno, ronco a fondo.
  fuego: { tono: 0.9, ral: "ralenti", pasa: 4000, pk: [[150, 1.1, 4], [480, 1.1, 3.5], [1700, 0.9, 2]], lp: 6000, cano: [3.0, 0.7], aire: 0.9, mec: 0.7, tiembla: 0.6, pop: 0.5 },
  // 1.3 de ocho válvulas a carburador: áspero y chillón arriba, con la chapa que acompaña.
  spazio: { tono: 1.09, ral: "ralentiC", pasa: 4200, pk: [[310, 1.1, 4], [1300, 1, 4], [120, 0.8, -3]], lp: 6000, cano: [2.2, 0.7], aire: 0.8, mec: 1.1, tiembla: 0.9, pop: 0.5 },
  // 1.8 de 16 válvulas, bien silenciado.
  corolla: { tono: 0.9, ral: "ralentiB", pasa: 2700, pk: [[210, 0.9, 2], [2200, 0.8, -4]], lp: 4800, cano: [3.2, 0.4], aire: 0.6, mec: 0.2, tiembla: 0.1, pop: 0.03, vol: 0.85 },
  // 2.8 turbodiésel.
  hilux: { diesel: true, tono: 1, ral: "ralentiD", bajo: "diesel", alto: "diesel", pasa: 1600, suelta: "diesel", pk: [[120, 0.9, 3], [1700, 0.9, 4]], lp: 6000, cano: [3.6, 0.5], aire: 0.8, mec: 1, tiembla: 0.3, silba: 0.45, pop: 0 },
  // 2.0 de varillas, carburador: hondo, tranquilo, ronco a fondo.
  p504: { tono: 0.86, ral: "ralenti", pasa: 4500, pk: [[120, 0.9, 4], [380, 1, 3], [1500, 0.8, -2]], lp: 4400, cano: [3.4, 0.9], aire: 0.8, mec: 0.7, tiembla: 0.9, pop: 0.6 },
  // Kangoo 1.6 de 8 válvulas: caja vacía que retumba.
  furgon: { tono: 0.95, ral: "ralentiC", pasa: 3300, pk: [[145, 1.6, 6.5], [700, 1, 2], [2300, 0.8, -4]], lp: 5000, cano: [3.0, 0.55], mec: 0.8, tiembla: 0.5, pop: 0.2 },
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
 * Estampidos de verdad, uno por uno (petardeos.bin, survey/petardeo-banco.mjs): de 15 a 50 ms, del más sordo al más filoso.
 * Ley mu de 8 bits; pesa 34 KB y se abre de una.
 */
export class Petardos {
  constructor(buffer) {
    const dv = new DataView(buffer);
    if (dv.getUint32(0, false) !== 0x52535031) throw new Error("petardeos.bin: formato desconocido");
    const largo = dv.getUint32(4, true),
      crudo = new Uint8Array(buffer, 8, largo);
    let txt = "";
    for (let i = 0; i < largo; i++) txt += String.fromCharCode(crudo[i]);
    const cab = JSON.parse(txt),
      by = new Uint8Array(buffer, 8 + largo);
    this.sr = cab.sr;
    this.golpes = cab.golpes.map((g) => {
      const x = new Float32Array(g.n + 4);
      let e = 0;
      for (let i = 0; i < g.n; i++) {
        const q = by[g.de + i] - 128;
        x[i + 1] = (Math.sign(q) * (256 ** (Math.abs(q) / 127) - 1)) / 255;
        e += x[i + 1] ** 2;
      }
      // Parejos en energía, no en pico: uno de 50 ms sonaba el doble que uno de 15.
      return { x, n: g.n, brillo: g.brillo, k: Math.min(1, 3.2 / Math.sqrt(e)) };
    });
    this.vistos = [];
  }
  /** Uno parecido a `brillo` (0 sordo a 1 filoso) que no haya sonado recién. */
  elegir(az, brillo) {
    const N = this.golpes.length;
    let i = 0;
    for (let k = 0; k < 6; k++) {
      i = clamp(Math.floor((brillo + 0.5 * (az.u() + az.u() - 1)) * N), 0, N - 1);
      if (!this.vistos.includes(i)) break;
    }
    this.vistos.push(i);
    if (this.vistos.length > 9) this.vistos.shift();
    return this.golpes[i];
  }
}

/**
 * Un petardeo: nafta que se prende en el caño. Con petardeos.bin, un golpe grabado (o dos encimados: uno solo no alcanza para que
 * no se repitan), corrido de tono según el caño, más el golpe de aire en el pecho. Hasta que llega el archivo, sintetizado: una
 * onda en N (sube en décimas de milisegundo y chupa) que rebota en el caño, los modos de la chapa, un chasquido y la cola.
 * Acá va seco: lo que devuelve la calle lo pone Calle (calle.js). `sordo`: por el silenciador (los de fábrica) o la distancia.
 */
export class Estampido {
  constructor(sr, az) {
    this.sr = sr;
    this.az = az;
    this.t = 99;
    this.fin = 0;
    this.cano = new Cano(sr, 2);
    this.gl = this.gr = 1;
    this.modos = [0, 1, 2].map(() => ({ c1: 0, c2: 0, k: 0, a: 0, b: 0 }));
    this.capas = [0, 1].map(() => ({ g: null, p: 0, r: 1, a: 0, t: 0 }));
    this.b1 = this.b2 = this.g1 = this.g2 = this.ch = this.ch2 = this.ch3 = this.co = this.s1 = this.s2 = 0;
  }
  libre() {
    return this.t > this.fin;
  }
  /** espera: a cuántos segundos de ahora pega. banco: un Petardos, o null. */
  disparar(f, a, largo = 2.6, sordo = 0, gl = 1, gr = 1, espera = 0, banco = null) {
    const az = this.az,
      sr = this.sr;
    this.t = -espera;
    this.a = a;
    this.gl = gl;
    this.gr = gr;
    this.banco = banco;
    this.sube = 0.00025 + 0.0005 * az.u() + 0.0012 * sordo;
    this.d1 = (0.0016 + 0.0016 * az.u()) * (0.8 + 0.5 * f) * (1 + sordo);
    this.d2 = this.d1 * (1.8 + az.u());
    // El golpe de aire en el pecho: una resonancia de 55 a 95 Hz que dura unas pocas vueltas.
    const w = (2 * Math.PI * (52 + 42 * az.u())) / sr,
      r = Math.exp(-1 / ((0.012 + 0.014 * f) * sr));
    this.c1 = 2 * r * Math.cos(w);
    this.c2 = -r * r;
    this.k = (0.09 * Math.sin(w)) / (0.4 * this.d1 * sr);
    this.b1 = this.b2 = this.s1 = this.s2 = 0;
    // Dos polos: destapado apenas redondean el filo que agrega la saturación; tapado, bajan con lo que hay en el medio.
    this.as = 1 - Math.exp((-2 * Math.PI * 13000 * 0.055 ** sordo) / sr);
    if (banco) {
      const brillo = 0.42 + 0.35 * f - 0.3 * sordo,
        tono = (banco.sr / sr) * (2.6 / largo) ** 0.3,
        doble = az.u() < 0.35 + 0.35 * f;
      for (let i = 0; i < 2; i++) {
        const c = this.capas[i];
        c.g = i && !doble ? null : banco.elegir(az, brillo);
        c.r = tono * (0.8 + 0.42 * az.u()) * (i ? 1.1 : 1.08 - 0.2 * f);
        c.p = 0;
        c.a = (i ? 0.35 + 0.4 * az.u() : 1) * (az.u() < 0.5 ? -1 : 1) * (c.g?.k || 0);
        c.t = i ? 0.003 + 0.014 * az.u() : 0;
      }
      this.pecho = 0.12 + 0.3 * f;
      this.fuerza = 1.6 + 1.6 * f;
      this.fin = 0.09;
      return;
    }
    this.cano.largo(sr, largo * (0.55 + 0.35 * az.u()));
    this.cano.x.fill(0);
    this.g1 = this.g2 = 0;
    this.ag = 1 - Math.exp((-2 * Math.PI * 150) / sr);
    this.vuelve = 0.5 + 0.25 * az.u();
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
    this.cola = 0.03 + 0.04 * f;
    this.nco = 0.1 + 0.12 * f;
    this.fin = 0.3;
  }
  // Onda en N.
  onda(t) {
    if (t < this.sube) return t / this.sube;
    if (t < this.sube + this.d1) return 1 - ((t - this.sube) / this.d1) * 1.55;
    if (t < this.sube + this.d1 + this.d2) return -0.55 * (1 - (t - this.sube - this.d1) / this.d2);
    return 0;
  }
  muestra() {
    const t = this.t;
    if (t > this.fin) return 0;
    this.t += 1 / this.sr;
    if (t < 0) return 0;
    const n = this.onda(t),
      bom = this.c1 * this.b1 + this.c2 * this.b2 + n * this.k;
    this.b2 = this.b1;
    this.b1 = bom;
    let y;
    if (this.banco) {
      y = 0;
      for (let i = 0; i < 2; i++) {
        const c = this.capas[i];
        if (!c.g || t < c.t) continue;
        const k = c.p | 0;
        if (k >= c.g.n) {
          c.g = null;
          continue;
        }
        const x = c.g.x,
          q = c.p - k;
        // Cúbica entre muestras, como los motores: lineal apaga justo el chasquido.
        const p0 = x[k - 1] || 0,
          p1 = x[k],
          p2 = x[k + 1],
          p3 = x[k + 2],
          m = 0.5 * (p2 - p0),
          u = p1 - p2,
          w = m + u,
          z = w + 0.5 * (p3 - p1) + u;
        y += (((z * q - (w + z)) * q + m) * q + p1) * c.a;
        c.p += c.r;
      }
      y = Math.tanh((y + bom * this.pecho) * this.fuerza) / Math.tanh(this.fuerza);
    } else y = this.sintetico(t, n, bom);
    this.s1 += (y - this.s1) * this.as;
    y = this.s2 += (this.s1 - this.s2) * this.as;
    const cierre = t > this.fin - 0.03 ? (this.fin - t) / 0.03 : 1;
    return y * this.a * cierre;
  }
  sintetico(t, n, bom) {
    const az = this.az;
    // El caño, sin lo de abajo de ~150 Hz: en una grabación de verdad ahí hay menos del 5 % y acá se comía el golpe.
    let c = this.cano.run(n, this.vuelve);
    this.g1 += (c - this.g1) * this.ag;
    c -= this.g1;
    this.g2 += (c - this.g2) * this.ag;
    c -= this.g2;
    let mod = 0;
    for (let i = 0; i < 3; i++) {
      const m = this.modos[i],
        v = m.c1 * m.a + m.c2 * m.b + n * m.k;
      m.b = m.a;
      mod += m.a = v;
    }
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
    return Math.tanh((c * 0.42 + bom + mod + chas + cola) * 1.1);
  }
}
