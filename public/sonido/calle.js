// Lo que devuelve la calle: las paredes de los costados, los edificios de más allá y el techo de un paso bajo nivel. Lo usa
// sintesis.js para lo que suena fuerte y seco (estampidos, bocina, choques) y un poco para el motor; sound.js le dice qué hay.
//
// Cada costado es una demora: el sonido va hasta la pared, vuelve, sigue de largo y rebota en la de enfrente (por eso una línea
// alimenta a la otra y entre dos medianeras se arma el aleteo). Lo demás, la cola, son cuatro demoras cruzadas.
const OIDO = 6; // m del caño al oído: contra eso se compara lo que recorre el rebote

export class Calle {
  constructor(sr) {
    this.sr = sr;
    let n = 1024;
    while (n < sr * 0.4) n *= 2;
    this.m = n - 1;
    this.A = new Float32Array(n);
    this.B = new Float32Array(n);
    this.i = 0;
    // [demora (muestras), adónde va, cuánto vuelve, adónde va]
    this.a = { d: 0.05 * sr, meta: 0.05 * sr, k: 0, km: 0, y: 0 };
    this.b = { d: 0.05 * sr, meta: 0.05 * sr, k: 0, km: 0, y: 0 };
    this.fdn = [0.0297, 0.0411, 0.0533, 0.0677].map((s) => ({ x: new Float32Array(Math.round(s * sr)), i: 0, y: 0, g: 0, s }));
    this.cola = this.colaM = 0;
    this.rt = 0.5;
    this.brillo = 0.3;
    this.ant = 0;
    this.l = this.r = 0;
    this.vivo = 0; // muestras que faltan para que no quede nada sonando
    this.set({});
  }
  /**
   * izq, der: [metros a la pared, cuánto devuelve 0..1]; cerrado: cuánto rodean los edificios, 0..1; tunel: 0..1 bajo techo.
   */
  set({ izq = [99, 0], der = [99, 0], cerrado = 0, tunel = 0 }) {
    for (const [o, [d, k]] of [[this.a, izq], [this.b, der]]) {
      const m = Math.min(Math.max(d, 1.2), 60);
      // Sin pared la demora se queda donde estaba: que se apague, no que se corra.
      if (k > 0.01) o.meta = Math.min(this.m - 4, ((2 * m) / 343) * this.sr);
      o.km = k > 0.01 ? (0.85 * k * OIDO) / Math.hypot(OIDO, 2 * m) : 0;
    }
    // Medido contra un auto que petardea en una calle de verdad (freesound 873008): 13 dB menos al décimo de segundo, 19 a los dos.
    this.colaM = 0.05 + 0.42 * cerrado + 0.42 * tunel;
    this.rt = 0.5 + 0.9 * cerrado + 1.2 * tunel;
    this.brillo = 0.45 + 0.1 * tunel;
    for (const f of this.fdn) f.g = 10 ** ((-3 * f.s) / this.rt);
  }
  lee(x, d) {
    const p = this.i - d,
      k = Math.floor(p),
      q = p - k;
    return x[k & this.m] * (1 - q) + x[(k + 1) & this.m] * q;
  }
  /** Una muestra de lo que suena; deja en l y r lo que vuelve. */
  run(x) {
    if (x > 1e-4 || x < -1e-4) this.vivo = this.sr * (0.8 + this.rt);
    if (this.vivo <= 0) {
      this.l = this.r = 0;
      return;
    }
    this.vivo--;
    const a = this.a,
      b = this.b;
    // La demora se corre de a poco (al pasar de una pared a un baldío): a lo sumo 1 %, que se oye como un tono que resbala y no como clics.
    for (let n = 0; n < 2; n++) {
      const o = n ? b : a,
        q = (o.meta - o.d) * 0.0004;
      o.d += q > 0.01 ? 0.01 : q < -0.01 ? -0.01 : q;
      o.k += (o.km - o.k) * 0.0002;
    }
    // El revoque y el aire se comen lo agudo.
    a.y += (this.lee(this.A, a.d) - a.y) * 0.34;
    b.y += (this.lee(this.B, b.d) - b.y) * 0.34;
    const va = a.y * a.k,
      vb = b.y * b.k;
    this.A[this.i] = x + vb * 0.8;
    this.B[this.i] = x + va * 0.8;
    this.i = (this.i + 1) & this.m;
    // La cola (matriz de Householder: cada una recibe la suma de todas menos lo suyo).
    this.cola += (this.colaM - this.cola) * 0.0002;
    const F = this.fdn;
    let s = 0;
    for (let k = 0; k < 4; k++) {
      const f = F[k];
      f.y += (f.x[f.i] * f.g - f.y) * this.brillo;
      s += f.y;
    }
    const e = (x + va + vb) * 0.5;
    for (let k = 0; k < 4; k++) {
      const f = F[k];
      f.x[f.i] = e + f.y - s * 0.5;
      if (++f.i >= f.x.length) f.i = 0;
    }
    this.l = va * 0.95 + vb * 0.3 + (F[0].y + F[2].y) * this.cola;
    this.r = vb * 0.95 + va * 0.3 + (F[1].y + F[3].y) * this.cola;
  }
}
