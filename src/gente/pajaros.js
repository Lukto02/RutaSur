// Pájaros en el piso que levantan vuelo cuando pasa un auto, suena una bocina o hay un choque: palomas en las veredas y las calles de la
// ciudad, gaviotas en la costa, y en la banquina del campo cotorras, tordos, teros de a dos y algún carancho. Los jotes (y las gaviotas) planean en
// círculos, altos, y ni se enteran. Una bandada cerca y otra más adelante; aparecen a 70 m, cuando todavía no se ven.
// Acá la simulación (sin three); el dibujo, abajo de todo, es una sola malla por instancias con el aleteo en el sombreador.
import * as T from "three";

const { hypot, min, max, abs, sin, cos, PI } = Math;
const clamp = (x, a, b) => max(a, min(b, x));
// tipo: qué plumaje le toca en el sombreador (PLUMAJE).
export const ESPECIES = {
  paloma: { talla: 1, colores: [0x7d858f, 0x8b9099, 0x5d636c, 0xa9a59c, 0x6d747e], de: [7, 15] },
  cotorra: { talla: 0.85, colores: [0x5d8f2c, 0x679a33, 0x568527], de: [6, 12] },
  tordo: { talla: 0.72, colores: [0x17181f, 0x1c1d25, 0x4a4038], de: [8, 16] },
  tero: { talla: 1.12, colores: [0x8d8578, 0x857d6f], de: [2, 3], tipo: 1, temple: 0.9 },
  carancho: { talla: 1.85, colores: [0x33261c, 0x3b2c20], de: [1, 3], tipo: 2, temple: 0.62 },
  gaviota: { talla: 1.45, colores: [0xeceeec], de: [4, 9], tipo: 3 },
  jote: { talla: 2.2, colores: [0x2b2520], de: [2, 4], tipo: 4 },
};
// Quién aparece en el campo, y con qué frecuencia.
const CAMPO = [["cotorra", 0.28], ["tordo", 0.26], ["tero", 0.26], ["carancho", 0.2]];
// Donde no hay árboles ni calor para el nido, la cotorra no vive: en la estepa y en la Puna salía una bandada verde cada tres.
const SIN_COTORRA = new Set(["estepa", "puna", "altosAndes", "bosque"]);
const TOPE = 36;

export class Pajaros {
  constructor({ random = Math.random } = {}) {
    this.r = random;
    this.lista = [];
    this.reloj = 0;
    this.miraEn = 1.5;
    this.ids = 0;
  }
  reset() {
    this.lista.length = 0;
  }
  entre(a, b) {
    return a + (b - a) * this.r();
  }
  /** ctx: { world, graph, p (el auto), hora, lluvia, ruido: bocina o choque de este cuadro }. */
  tick(dt, { world, graph, p, hora = 14, dia = hora > 6.8 && hora < 19.3, lluvia = 0, ruido = false }) {
    if (!(dt > 0) || !world || !graph || !p) return;
    if (world !== this.mundo) this.reset(), (this.mundo = world);
    this.reloj += dt;
    const v = hypot(p.vx, p.vz);
    if (this.reloj > this.miraEn) {
      this.miraEn = this.reloj + 1.2;
      this.lista = this.lista.filter((b) => !b.fin && hypot(b.x - p.x, b.z - p.z) < (b.planea ? 420 : 170));
      // De noche y con lluvia duermen.
      if (dia && lluvia < 0.3 && this.lista.length < TOPE - 16) this.bandada(world, graph, p, v);
    }
    const susta = 5 + v * 0.95;
    for (const b of this.lista) {
      if (b.planea) {
        this.planear(b, dt);
        continue;
      }
      const dx = b.x - p.x,
        dz = b.z - p.z,
        d = hypot(dx, dz);
      if (!b.vuela) {
        const viene = v > 1.2 && (dx * p.vx + dz * p.vz > 0 || d < 4);
        if ((viene && d < susta * b.temple) || (ruido && d < 38)) {
          // No salen todos juntos: el susto corre por la bandada.
          b.sale ??= this.reloj + 0.28 * this.r() * min(1, d / 14);
          for (const o of this.lista) if (o.grupo === b.grupo && !o.vuela) o.sale ??= this.reloj + 0.12 + 0.05 * hypot(o.x - b.x, o.z - b.z) + 0.2 * this.r();
        }
        if (b.sale !== undefined && this.reloj >= b.sale) this.levanta(b, dx / (d || 1), dz / (d || 1), v);
        else this.picotea(b, dt);
      } else this.volar(b, dt, p, v);
    }
  }
  bandada(world, graph, p, v) {
    if (this.r() > 0.55) return;
    const s = sin(p.h),
      c = -cos(p.h),
      lejos = this.entre(72, 120),
      lado = this.entre(-30, 30),
      x = p.x + s * lejos - c * lado,
      z = p.z + c * lejos + s * lado;
    if (!world.tile?.(x, z)) return;
    let e = null;
    for (const q of graph.near(x, z, 30)) if (!e && !q.high && !q.ramp && q.len > 14 && q.rank < 6) e = q; // near da un Set
    if (!e) return;
    const campo = !!e.rural,
      mar = !!world.aguaEn && [60, -60, 140, -140].some((d) => world.aguaEn(x - e.uz * d, z + e.ux * d)),
      alto = (campo || mar) && !this.lista.some((b) => b.planea) && this.r() < 0.5;
    if (alto) return this.termica(world, p.x + (x - p.x) * 2.6, p.z + (z - p.z) * 2.6, mar ? "gaviota" : "jote");
    let u = this.r();
    const bioma = world.tile(x, z).biome;
    if (campo && SIN_COTORRA.has(bioma?.base || bioma?.id)) u = CAMPO[0][1] + u * (1 - CAMPO[0][1]);
    const especie = mar && this.r() < 0.7 ? "gaviota" : campo ? CAMPO.find(([, q]) => (u -= q) < 0)?.[0] || "tordo" : "paloma",
      E = ESPECIES[especie],
      n = Math.floor(this.entre(...E.de)),
      m = this.r() < 0.5 ? 1 : -1,
      // En las calles chicas picotean en la calzada misma, contra el cordón; si no, en la vereda o la banquina.
      calle = !campo && e.w < 11 && this.r() < 0.55,
      o0 = m * (calle ? e.w / 2 - 1.5 : e.w / 2 + (campo ? 2.4 : 1.9)),
      t0 = clamp((x - e.ax) * e.ux + (z - e.az) * e.uz, 6, e.len - 6),
      grupo = ++this.ids;
    // La calle puede terminar antes: la bandada quedaba en la punta, a la vista del auto.
    if (hypot(e.ax + e.ux * t0 - p.x, e.az + e.uz * t0 - p.z) < 70) return;
    for (let k = 0; k < n && this.lista.length < TOPE; k++) {
      const t = t0 + this.entre(-2.6, 2.6),
        o = o0 + this.entre(-0.9, 0.9) * (calle ? 1 : 0.7),
        bx = e.ax + e.ux * t - e.uz * o,
        bz = e.az + e.uz * t + e.ux * o,
        base = world.height(bx, bz);
      this.lista.push({ id: ++this.ids, grupo, especie, tipo: E.tipo || 0, x: bx, z: bz, y: max(base, world.curb?.(bx, bz, base) ?? base) /* sin vereda da -Infinity: en el campo no se veía ninguno */, h: this.entre(0, 6.28), talla: E.talla * this.entre(0.9, 1.1), color: E.colores[Math.floor(this.r() * E.colores.length)], temple: this.entre(0.8, 1.25) * (E.temple || 1), vuela: 0, fase: this.entre(0, 6), abre: 0, ladeo: 0, cabeceo: 0, pica: 0, gesto: this.entre(0, 9) });
    }
    void v;
  }
  /** Unos cuantos girando en una corriente de aire, a 35 a 80 m. Lejos (187 m o más): ahí son un punto y no se nota que aparecen. */
  termica(world, x, z, especie) {
    const E = ESPECIES[especie],
      piso = world.height(x, z),
      n = Math.floor(this.entre(E.de[0], min(5, E.de[1]))),
      gira = this.r() < 0.5 ? 1 : -1;
    for (let k = 0; k < n && this.lista.length < TOPE; k++)
      this.lista.push({ id: ++this.ids, grupo: -1, especie, tipo: E.tipo, planea: { x, z, y: piso + this.entre(35, 80), radio: this.entre(18, 46), a: this.entre(0, 6.28), gira, v: this.entre(8, 11) }, x, y: piso + 50, z, h: 0, talla: E.talla * this.entre(0.92, 1.08), color: E.colores[0], vuela: 1, fase: 0, abre: 1, bate: 0, ladeo: -0.38 * gira, cabeceo: 0, pica: 0 });
  }
  planear(b, dt) {
    const g = b.planea;
    g.a += (g.gira * g.v * dt) / g.radio;
    // La corriente los corre de a poco con el viento, y cada tanto dan dos aletazos.
    g.x += 0.8 * dt;
    b.x = g.x + sin(g.a) * g.radio;
    b.z = g.z - cos(g.a) * g.radio;
    b.y = g.y + 2.5 * sin(g.a * 0.5 + b.id);
    b.h = g.a + (g.gira * PI) / 2;
    const bate = sin(this.reloj * 0.45 + b.id * 1.7) > 0.93 ? 0.8 : 0;
    b.bate += (bate - b.bate) * min(1, dt * 4);
    b.fase += dt * 13 * min(1, b.bate * 2);
  }
  picotea(b, dt) {
    // Un rato picotea, un rato mira, y cada tanto da unos pasitos.
    b.gesto -= dt;
    if (b.gesto <= 0) {
      b.hace = this.r() < 0.55 ? "pica" : this.r() < 0.6 ? "anda" : "mira";
      b.gesto = this.entre(0.6, 2.4);
      if (b.hace === "anda") b.meta = b.h + this.entre(-1.4, 1.4);
    }
    const meta = b.hace === "pica" ? max(0, sin(this.reloj * 7 + b.id)) : 0;
    b.pica += (meta - b.pica) * min(1, dt * 14);
    if (b.hace === "anda") {
      b.h += clamp(b.meta - b.h, -4 * dt, 4 * dt);
      b.x += sin(b.h) * 0.32 * dt;
      b.z -= cos(b.h) * 0.32 * dt;
    }
  }
  levanta(b, ux, uz, v) {
    const a = Math.atan2(ux, -uz) + this.entre(-0.9, 0.9),
      k = this.entre(5, 7.5) + min(4, v * 0.18);
    Object.assign(b, { vuela: 1e-3, pica: 0, vx: sin(a) * k * 0.55, vz: -cos(a) * k * 0.55, vy: this.entre(3.4, 4.8), rumbo: a, k, gira: this.entre(-0.5, 0.5) });
  }
  volar(b, dt, p, v) {
    b.vuela += dt;
    // Suben a los aletazos y después se van en una curva amplia, planeando de a ratos.
    const t = b.vuela,
      sube = t < 1.6 ? 4.2 : t < 5 ? 1.5 : 0.4,
      s = 1 - Math.exp(-dt * 2.2);
    b.rumbo += b.gira * dt * min(1, t);
    b.vx += (sin(b.rumbo) * b.k * 1.35 - b.vx) * s;
    b.vz += (-cos(b.rumbo) * b.k * 1.35 - b.vz) * s;
    b.vy += (sube - b.vy) * (1 - Math.exp(-dt * 3));
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    const h = Math.atan2(b.vx, -b.vz),
      d = h - b.h - 2 * PI * Math.round((h - b.h) / (2 * PI));
    b.h += clamp(d, -9 * dt, 9 * dt);
    b.ladeo += (clamp(-d * 1.6 - b.gira * 0.5, -0.8, 0.8) - b.ladeo) * min(1, dt * 6);
    b.cabeceo = Math.atan2(b.vy, hypot(b.vx, b.vz)) * 0.7;
    b.abre = min(1, t * 7);
    const planea = t > 2.6 && sin(t * 1.3 + b.id) > 0.35;
    b.bate = (b.bate ?? 1) + ((planea ? 0.08 : t < 1.6 ? 1 : 0.7) - (b.bate ?? 1)) * min(1, dt * 5);
    b.fase += (dt * (t < 1.6 ? 46 : 34)) / max(1, b.talla) ** 1.4; // los grandes, más despacio
    // Nunca adentro de un auto: por arriba del techo.
    if (abs(b.x - p.x) < 3 && abs(b.z - p.z) < 3) {
      const a = (b.x - p.x) * sin(p.h) - (b.z - p.z) * cos(p.h),
        l = (b.x - p.x) * cos(p.h) + (b.z - p.z) * sin(p.h),
        techo = (p.y ?? b.y - 2) + 1.75;
      if (abs(a) < 2.6 + v * 0.02 && abs(l) < 1.15 && b.y < techo) b.y = techo;
    }
    if (t > 9) b.fin = true;
  }
}

// ---------- Dibujo ----------
// 30 cm de largo, mirando a -z. ala: 0 el cuerpo, ±(0 a 1) lo lejos que está del hombro en el ala; cab: 1 la cabeza, 2 la cola.
function malla() {
  // parte: 0 cuerpo (la panza sale de la normal), 1 cabeza, 2 pico, 3 pecho, 4 cola, 5 ala, 6 punta del ala, 7 patas.
  const p = [],
    ala = [],
    tono = [];
  let parte = 0;
  const tri = (a, b, c, w, k) => [a, b, c].forEach((q, i) => (p.push(...q), ala.push(...(Array.isArray(w[0]) ? w[i] : w)), tono.push(k, parte)));
  const tubo = (anillos, n, cab, k) => {
    for (let r = 0; r + 1 < anillos.length; r++)
      for (let i = 0; i < n; i++) {
        const q = (A, j) => [A[2] * cos((j * 2 * PI) / n), A[1] + A[3] * sin((j * 2 * PI) / n), A[0]],
          [A, B] = [anillos[r], anillos[r + 1]];
        tri(q(A, i), q(B, i), q(B, i + 1), [0, cab], k);
        tri(q(A, i), q(B, i + 1), q(A, i + 1), [0, cab], k);
      }
  };
  tubo([[-0.085, 0.115, 0.02, 0.02], [-0.05, 0.105, 0.05, 0.05], [0.02, 0.095, 0.052, 0.05], [0.09, 0.09, 0.028, 0.024], [0.11, 0.09, 0.0, 0.0]], 9, 0, 1);
  parte = 2;
  tubo([[-0.165, 0.166, 0.003, 0.003], [-0.142, 0.168, 0.008, 0.008]], 5, 1, 0.25);
  parte = 1;
  tubo([[-0.146, 0.17, 0.0, 0.0], [-0.135, 0.172, 0.022, 0.022], [-0.105, 0.17, 0.027, 0.027], [-0.09, 0.151, 0.031, 0.031]], 8, 1, 0.62);
  parte = 3;
  tubo([[-0.09, 0.151, 0.031, 0.031], [-0.07, 0.13, 0.036, 0.036], [-0.04, 0.105, 0.04, 0.04]], 8, 1, 0.62);
  parte = 4;
  tri([-0.02, 0.095, 0.08], [0.02, 0.095, 0.08], [0.045, 0.085, 0.2], [0, 2], 0.72);
  tri([-0.02, 0.095, 0.08], [0.045, 0.085, 0.2], [-0.045, 0.085, 0.2], [0, 2], 0.6);
  // El ala abierta: brazo y mano. La punta, más oscura.
  for (const s of [-1, 1]) {
    const P = [[s * 0.035, 0.12, -0.05, 0], [s * 0.17, 0.125, -0.075, 0.5], [s * 0.33, 0.12, -0.01, 1], [s * 0.17, 0.12, 0.05, 0.5], [s * 0.035, 0.115, 0.055, 0], [s * 0.27, 0.12, 0.045, 0.82]],
      T_ = (a, b, c, k) => tri(...[a, b, c].map((i) => P[i].slice(0, 3)), [a, b, c].map((i) => [s * (P[i][3] + 1e-3), 0]), k);
    (parte = 5), T_(0, 1, 3, 0.95), T_(0, 3, 4, 1), (parte = 6), T_(1, 2, 5, 0.42), T_(1, 5, 3, 0.7);
  }
  // Patas.
  parte = 7;
  for (const s of [-1, 1]) tri([s * 0.018, 0.06, 0.01], [s * 0.026, 0.06, 0.01], [s * 0.022, 0, 0], [0, 3], 0.5);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("ala", new T.Float32BufferAttribute(ala, 2));
  g.setAttribute("tono", new T.Float32BufferAttribute(tono, 2));
  g.computeVertexNormals();
  return g;
}
const ALAS = `attribute vec2 ala; attribute vec2 tono; attribute vec4 iAla; // fase, abiertas, picotea, cuánto bate; iTipo: el plumaje
attribute float iTipo;
vec3 pajaro(vec3 p){
  float w=abs(ala.x), s=sign(ala.x);
  if(w>0.){
    // Plegada: contra el cuerpo, la punta hacia la cola. Abierta: bate desde el hombro y la mano va atrasada.
    vec3 q=vec3(s*(.045+.012*w),.118-.02*w-.02*step(.02,p.z),mix(p.z*.5-.03,.13,w));
    float a=sin(iAla.x)*(.95*iAla.w+.05)+.12, b=sin(iAla.x-.9)*.75*iAla.w;
    float r=abs(p.x)-.035, d=min(r,.135), e=max(0.,r-.135);
    vec3 o=vec3(s*(.035+d*cos(a)+e*cos(a+b)),p.y+d*sin(a)+e*sin(a+b),p.z);
    return mix(q,o,iAla.y);
  }
  if(ala.y>.5&&ala.y<1.5){ float k=iAla.z*1.35, c=cos(k), t=sin(k); vec2 q=p.yz-vec2(.1,-.05); p.yz=vec2(.1,-.05)+vec2(q.x*c+q.y*t,q.y*c-q.x*t); }
  if(ala.y>1.5&&ala.y<2.5) p.x*=1.+.9*iAla.y;
  if(ala.y>2.5) p.y=mix(p.y,.07,iAla.y);
  return p;
}
`;
// El color de cada parte: la paloma y el tordo, de un tono; los demás, su plumaje. En lineal, sobre el color de la instancia.
const PLUMAJE = `
 { float q=tono.y+.5; vec3 c=vColor.rgb*tono.x; int t=int(iTipo+.5);
   #define EN(k) (q>k&&q<k+1.)
   if(t==1){ c=vColor.rgb; if(EN(0.)&&position.y<.088) c=vec3(.8); if(EN(3.)) c=vec3(.012); if(EN(1.)) c*=.8; if(EN(2.)||EN(7.)) c=vec3(.5,.06,.05); if(EN(4.)) c=vec3(.75)*step(position.z,.16)+.01; if(EN(6.)) c=vec3(.012); }
   if(t==2){ c=vColor.rgb*(EN(5.)?.85:1.); if(EN(1.)) c=position.y>.176?vec3(.01):vec3(.62,.5,.36); if(EN(3.)) c=vec3(.6,.49,.34); if(EN(2.)) c=vec3(.62,.2,.05); if(EN(6.)) c=mix(vColor.rgb,vec3(.6,.52,.4),.75); if(EN(4.)) c=position.z>.18?vec3(.02):vec3(.58,.5,.38); if(EN(7.)) c=vec3(.6,.38,.05); }
   if(t==3){ c=vColor.rgb; if(EN(5.)) c=vec3(.3,.33,.36); if(EN(6.)) c=abs(position.x)>.24?vec3(.015):vec3(.3,.33,.36); if(EN(2.)||EN(7.)) c=vec3(.65,.3,.04); }
   if(t==4){ c=vColor.rgb; if(EN(1.)) c=vec3(.15,.045,.04); if(EN(2.)) c=vec3(.6,.52,.42); if(EN(6.)) c=vec3(.1,.095,.09); }
   vColor.rgb=c; }`;
export class PajarosDibujo {
  constructor(scene) {
    const g = malla();
    this.ala = new T.InstancedBufferAttribute(new Float32Array(4 * TOPE), 4).setUsage(T.DynamicDrawUsage);
    g.setAttribute("iAla", this.ala);
    this.tipo = new T.InstancedBufferAttribute(new Float32Array(TOPE), 1).setUsage(T.DynamicDrawUsage);
    g.setAttribute("iTipo", this.tipo);
    const m = new T.MeshLambertMaterial({ side: T.DoubleSide });
    m.onBeforeCompile = (s) => {
      s.vertexShader = ALAS + s.vertexShader.replace("#include <begin_vertex>", "vec3 transformed=pajaro(position);").replace("#include <color_vertex>", "#include <color_vertex>\n" + PLUMAJE);
    };
    m.customProgramCacheKey = () => "pajaros";
    this.malla = new T.InstancedMesh(g, m, TOPE);
    this.malla.name = "pajaros";
    this.malla.frustumCulled = this.malla.castShadow = false;
    this.malla.receiveShadow = true;
    this.malla.count = 0;
    this.malla.visible = false;
    this.malla.setColorAt(0, new T.Color(1, 1, 1));
    this.m = new T.Matrix4();
    this.q = new T.Quaternion();
    this.e = new T.Euler(0, 0, 0, "YXZ");
    this.p = new T.Vector3();
    this.s = new T.Vector3();
    this.c = new T.Color();
    scene.add(this.malla);
  }
  update(lista, ojo) {
    let n = 0;
    for (const b of lista) {
      if (n >= TOPE || abs(b.x - ojo.x) > (b.planea ? 420 : 130) || abs(b.z - ojo.z) > (b.planea ? 420 : 130)) continue;
      this.q.setFromEuler(this.e.set(b.vuela ? b.cabeceo : 0, -b.h, b.ladeo || 0));
      this.malla.setMatrixAt(n, this.m.compose(this.p.set(b.x, b.y, b.z), this.q, this.s.setScalar(b.talla * 1.1)));
      this.malla.setColorAt(n, this.c.set(b.color));
      this.tipo.setX(n, b.tipo || 0);
      this.ala.setXYZW(n++, b.fase, b.abre, b.pica, b.bate ?? 1);
    }
    this.malla.count = n;
    this.malla.visible = n > 0;
    if (n) this.malla.instanceMatrix.needsUpdate = this.malla.instanceColor.needsUpdate = this.ala.needsUpdate = this.tipo.needsUpdate = true;
  }
}
