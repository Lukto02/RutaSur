// Partículas del auto propio: humo de cubierta, tierra, agua que levantan las ruedas, chispas, vidrios
// y pedazos de los choques, y el vapor del motor roto. Un solo dibujo instanciado (carteles que miran a
// la cámara) y la cuenta en la CPU: son pocas (MAX) y viven poco.
import * as T from "three";
import { cine } from "../graficos/cine.js";
import { humoCine } from "../graficos/cine-autos.js";

export const MAX = 700;
// drag: freno del aire (1/s); g: gravedad (m/s², negativa sube); grow: m/s de tamaño; fade: 1 se borra de
// a poco, 0 desaparece al final; shape 3: gota estirada; 4: lámina de agua que se rompe; bounce: rebota en el piso; streak: se estira con la velocidad (s).
export const KINDS = {
  humo: { life: [0.9, 1.9], size: [0.35, 0.6], grow: 1.3, drag: 1.8, g: -0.5, alpha: 0.3, color: [0.85, 0.86, 0.88], shape: 0 },
  tierra: { life: [1.3, 3.4], size: [0.3, 0.65], grow: 1.25, drag: 1.5, g: -0.08, alpha: 0.34, color: [0.62, 0.5, 0.36], shape: 0 },
  terron: { life: [0.5, 1.1], size: [0.015, 0.05], grow: 0, drag: 0.5, g: 9.8, alpha: 1, color: [0.35, 0.27, 0.19], shape: 2, bounce: 0.25 },
  agua: { life: [0.3, 0.65], size: [0.2, 0.4], grow: 1.6, drag: 2.5, g: 5, alpha: 0.2, color: [0.85, 0.9, 0.95], shape: 0 },
  // El agua que levanta una rueda en un vado: gotas que caen y una cortina más blanca.
  gota: { life: [0.45, 1], size: [0.006, 0.016], grow: 0, drag: 0.35, g: 9.8, alpha: 0.5, color: [0.82, 0.88, 0.92], shape: 3, streak: 0.018 },
  cortina: { life: [0.35, 0.75], size: [0.12, 0.3], grow: 1.2, drag: 0.9, g: 9.8, alpha: 0.9, color: [0.9, 0.95, 0.98], shape: 4, streak: 0.03 },
  // Llamarada del escape: el núcleo y el resplandor alrededor.
  fuego: { life: [0.05, 0.12], size: [0.07, 0.13], grow: 1.6, drag: 5, g: -1, alpha: 0.95, color: [7, 2.6, 0.55], shape: 0, glow: true },
  brillo: { life: [0.05, 0.09], size: [0.4, 0.6], grow: 2, drag: 3, g: 0, alpha: 0.3, color: [3, 1, 0.25], shape: 0, glow: true },
  vapor: { life: [1.2, 2.4], size: [0.2, 0.35], grow: 0.7, drag: 1.2, g: -1.6, alpha: 0.22, color: [0.9, 0.9, 0.92], shape: 0 },
  chispa: { life: [0.25, 0.8], size: [0.012, 0.022], grow: 0, drag: 0.6, g: 9.8, alpha: 1, color: [9, 4.2, 1.1], shape: 1, streak: 0.028, bounce: 0.4, glow: true },
  vidrio: { life: [0.9, 1.8], size: [0.015, 0.04], grow: 0, drag: 0.4, g: 9.8, alpha: 0.85, color: [0.75, 0.9, 0.9], shape: 2, bounce: 0.3, queda: 0.55 },
  pedazo: { life: [2.5, 5], size: [0.025, 0.08], grow: 0, drag: 0.5, g: 9.8, alpha: 1, color: [0.06, 0.06, 0.065], shape: 2, bounce: 0.35, queda: 0.8 },
};

export class Effects {
  constructor(scene, random = Math.random) {
    this.random = random;
    this.list = [];
    const g = (this.geometry = new T.InstancedBufferGeometry());
    g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    g.setIndex([0, 1, 2, 1, 3, 2]);
    const attr = (name, n) => {
      const a = new T.InstancedBufferAttribute(new Float32Array(MAX * n), n);
      a.setUsage(T.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    };
    this.at = attr("at", 4); // lugar y tamaño
    this.tone = attr("tone", 4); // color y opacidad
    this.way = attr("way", 4); // velocidad por el estirado (m) y forma + giro/100
    this.pie = attr("pie", 2); // el piso ahí (-2e9: brilla solo) y un número propio (sólo Ultra)
    g.instanceCount = 0;
    this.mesh = new T.Mesh(
      g,
      humoCine(new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader: `
attribute vec4 at, tone, way;
varying vec2 q;
varying vec4 col;
flat varying float form, semi;
void main(){
  q=position.xy; col=tone; form=floor(way.w); semi=fract(way.w);
  vec4 v=viewMatrix*vec4(at.xyz,1.);
  // Lo gaseoso se borra al acercarse a la cámara: el vapor del motor tapaba todo desde el capó.
  if(form==0.) col.a*=smoothstep(.8,4.5,-v.z);
  vec2 s=(viewMatrix*vec4(way.xyz,0.)).xy;
  float l=length(s),a=fract(way.w)*6.2832;
  // Chispas: a lo largo de lo que se mueven en la pantalla. Lo demás, girado lo que diga cada una.
  vec2 u=form==1.||form>2.5?(l>1e-4?s/l:vec2(1.,0.)):vec2(cos(a),sin(a));
  vec2 p=position.xy*at.w;
  if(form==1.||form>2.5) p.x=position.x*(at.w+l*.5);
  // Un vidrio de 3 cm a un palmo de la cámara era un azulejo en medio de la pantalla.
  if(form==2.) p*=vec2(1.,.55)*smoothstep(.7,3.5,-v.z);
  v.xy+=u*p.x+vec2(-u.y,u.x)*p.y;
  gl_Position=projectionMatrix*v;
  // El plano mira a la cámara y el piso lo cortaba en línea recta: para la profundidad, un radio más cerca.
  if(form==0.||form==4.){ vec4 cerca=projectionMatrix*vec4(v.xy,v.z+min(at.w,form==4.?.6:.35),1.); if(cerca.w>.1) gl_Position.z=cerca.z/cerca.w*gl_Position.w; }
}`,
        fragmentShader: `
varying vec2 q;
varying vec4 col;
flat varying float form, semi;
float azarA(vec2 p){ vec3 k=fract(vec3(p.xyx)*.1031); k+=dot(k,k.yzx+33.33); return fract((k.x+k.y)*k.z); }
float ruidoA(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(azarA(i),azarA(i+vec2(1.,0.)),f.x),mix(azarA(i+vec2(0.,1.)),azarA(i+1.),f.x),f.y); }
void main(){
  float r=dot(q,q),a=col.a;
  // Con margen y flat: interpolado, en algunas placas un 4 llega como 3,9999998 y salía el cuadrado entero.
  if(abs(form-3.)<.5) a*=smoothstep(1.,.25,r);
  // Lámina de agua: hilos a lo largo de la trayectoria que se cortan en gotas a medida que envejece.
  if(abs(form-4.)<.5){
    float n=ruidoA(q*vec2(1.7,2.4)+semi*91.)*.4+ruidoA(q*vec2(4.5,6.5)+semi*53.)*.35+ruidoA(q*vec2(11.,14.)+semi*17.)*.25;
    a=smoothstep(.0,.3,n*(1.-r*.8)-(.5-.36*a))*min(1.,a*1.5)*smoothstep(1.,.3,r)*.6;
  }
  if(form==0.) a*=smoothstep(1.,0.,r)*(.75+.25*sin(q.x*5.+col.a*40.)*sin(q.y*6.+col.a*23.));
  if(a<.004) discard;
  gl_FragColor=vec4(col.rgb,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      })),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.name = "efectos";
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  /** Una partícula. y0: el piso ahí (donde rebota). color: para los pedazos de chapa. */
  add(kind, x, y, z, vx, vy, vz, y0 = -1e9, scale = 1, color = null) {
    const K = KINDS[kind],
      r = this.random;
    // Lleno: se va la más vieja.
    if (this.list.length >= MAX) this.list.shift();
    const life = K.life[0] + (K.life[1] - K.life[0]) * r();
    this.list.push({ K, x, y, z, vx, vy, vz, y0, piso: y0 > -1e8 ? y0 : y - 0.14, id: r(), t: 0, life, size: (K.size[0] + (K.size[1] - K.size[0]) * r()) * scale, spin: r(), turn: (r() - 0.5) * (K.shape === 2 ? 3 : 0.15), color: color || K.color });
  }
  /** Llamarada de fuerza f en la boca del escape; back: hacia dónde sale [x, z]; vel: la del auto. */
  flame(f, x, y, z, back, vel) {
    const r = this.random;
    for (let i = 0, n = 3 + Math.round(6 * f); i < n; i++) {
      const v = (1.5 + 5 * f) * r();
      this.add("fuego", x, y, z, vel[0] + back[0] * v + (r() - 0.5) * 0.5, (r() - 0.4) * 0.5, vel[1] + back[1] * v + (r() - 0.5) * 0.5, -1e9, 0.6 + 0.7 * f);
    }
    this.add("brillo", x + back[0] * 0.15, y, z + back[1] * 0.15, vel[0], 0, vel[1], -1e9, 0.6 + 0.8 * f);
    if (f > 0.5) for (let i = 0; i < 2; i++) this.add("humo", x, y, z, vel[0] * 0.6 + back[0], 0.3, vel[1] * 0.6 + back[1], -1e9, 0.5, [0.35, 0.35, 0.37]);
  }
  /**
   * Un golpe a v m/s en (x, y, z), con la normal n = [nx, nz] hacia el auto y la velocidad del auto:
   * chispas a lo largo de la pared, pedazos y, si es fuerte, vidrios.
   */
  crash(v, x, y, z, n, vel, y0, paint = null, k = 1) {
    // k: cuánto larga (los niveles bajos, menos).
    const r = this.random,
      s = () => r() - 0.5,
      along = vel[0] * -n[1] + vel[1] * n[0],
      sx = -n[1] * along,
      sz = n[0] * along,
      slide = Math.abs(along);
    const sparks = k * Math.min(45, Math.round((v > 1.5 ? v * 2.2 : 0) + (slide > 4 ? slide * 0.35 : 0)));
    for (let i = 0; i < sparks; i++)
      this.add("chispa", x, y + s() * 0.4, z, sx * (0.4 + 0.5 * r()) + (n[0] * r() + s()) * (1.5 + v * 0.4), 0.5 + r() * (1.5 + v * 0.25), sz * (0.4 + 0.5 * r()) + (n[1] * r() + s()) * (1.5 + v * 0.4), y0);
    if (v > 4)
      for (let i = 0; i < k * Math.min(26, (v - 3) * 2.2); i++)
        this.add("pedazo", x + s() * 0.8, y + s() * 0.4, z + s() * 0.8, sx * 0.5 + n[0] * r() * v * 0.35 + s() * 4, 0.8 + r() * v * 0.28, sz * 0.5 + n[1] * r() * v * 0.35 + s() * 4, y0, 1, paint && r() < 0.45 ? paint : null);
    if (v > 6)
      for (let i = 0; i < k * Math.min(70, (v - 5) * 7); i++)
        this.add("vidrio", x + s() * 0.9, y + 0.15 + r() * 0.5, z + s() * 0.9, sx * 0.6 + n[0] * r() * v * 0.3 + s() * 5, 0.6 + r() * v * 0.25, sz * 0.6 + n[1] * r() * v * 0.3 + s() * 5, y0);
    // La nube de polvo, óxido y pintura que salta de golpe, y la que cae de abajo del auto.
    if (v > 5) for (let i = 0; i < k * Math.min(16, v * 0.9); i++) this.add("tierra", x + s(), y0 + 0.2 + r() * 0.5, z + s(), sx * 0.3 + n[0] * r() * 2 + s() * 4, 0.6 + r() * (1 + v * 0.06), sz * 0.3 + n[1] * r() * 2 + s() * 4, y0, 1.1 + v * 0.03, [0.55, 0.53, 0.5]);
  }
  /** Un vidrio que estalla en (x, y, z), a lo largo de `u` [x, z] (medio ancho `l`), con la velocidad del auto. */
  estalla(x, y, z, u, l, vel, y0, n = 40) {
    const r = this.random;
    for (let i = 0; i < n; i++) {
      const t = (r() * 2 - 1) * l;
      this.add("vidrio", x + u[0] * t, y + (r() - 0.5) * 0.35, z + u[1] * t, vel[0] * (0.55 + 0.4 * r()) + (r() - 0.5) * 3, r() * 1.8 - 0.3, vel[1] * (0.55 + 0.4 * r()) + (r() - 0.5) * 3, y0, 0.9);
    }
  }
  clear() {
    this.list.length = 0;
  }
  /** Mueve y sube las partículas. light: color de la luz del ambiente (lo que no brilla solo). */
  update(dt, light) {
    let n = 0;
    const { at, tone, way, pie } = this;
    this.list = this.list.filter((o) => {
      if ((o.t += dt) < o.life && !(o.quieto && o.K.queda)) return true;
      // Lo que cayó al piso queda ahí un rato (restos.js), si hay dónde.
      if (this.deja && o.K.queda && o.y < o.y0 + 0.06 && o.id < o.K.queda) this.deja(o.x, o.y0, o.z, o.size * 0.8, o.color);
      return false;
    });
    for (const o of this.list) {
      const K = o.K,
        f = Math.exp(-K.drag * dt);
      o.vx *= f;
      o.vz *= f;
      o.vy = o.vy * (K.g > 6 ? 1 : f) - K.g * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.z += o.vz * dt;
      o.size += K.grow * dt;
      o.spin += o.turn * dt;
      if (K.bounce && o.y < o.y0 + 0.02) {
        o.y = o.y0 + 0.02;
        o.vy = Math.abs(o.vy) < 0.6 ? 0 : -o.vy * K.bounce;
        o.vx *= 0.6;
        o.vz *= 0.6;
        o.turn *= 0.5;
        o.quieto = o.vy === 0 && Math.abs(o.vx) + Math.abs(o.vz) < 0.15;
      }
      const k = o.t / o.life,
        a = K.shape === 0 ? K.alpha * Math.min(1, k * 8) * (1 - k) ** 1.4 : K.shape === 4 ? K.alpha * (1 - k) : K.alpha * Math.min(1, (1 - k) * 4),
        L = K.glow ? [1 - 0.5 * k, (1 - k) * 0.9 + 0.1, 1 - k] : light;
      at.setXYZW(n, o.x, o.y, o.z, o.size);
      tone.setXYZW(n, o.color[0] * L[0], o.color[1] * L[1], o.color[2] * L[2], a);
      const q = K.streak || 0;
      if (cine.on) pie.setXY(n, K.glow ? -2e9 : o.piso, o.id);
      way.setXYZW(n, o.vx * q, o.vy * q, o.vz * q, K.shape + (((o.spin % 1) + 1) % 1) * 0.999);
      n++;
    }
    this.mesh.visible = n > 0;
    this.geometry.instanceCount = n;
    if (n) for (const a of [at, tone, way]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, 4 * n);
      a.needsUpdate = true;
    }
    if (n && cine.on) {
      pie.clearUpdateRanges();
      pie.addUpdateRange(0, 2 * n);
      pie.needsUpdate = true;
    }
  }
}

/**
 * Sacudida de la cámara: `hit` la carga (0 a 1) y `offset` da el corrimiento, que se apaga solo. Con `lado` y `frente` (hacia dónde lo
 * empujó el golpe, en los ejes del auto) la cámara primero sigue de largo para el otro lado y vuelve una sola vez: eso es lo que da peso;
 * el temblor solo parecía un celular vibrando.
 */
export class Shake {
  constructor() {
    this.k = 0;
    this.t = 0;
    this.golpe = null;
  }
  hit(v, lado = 0, frente = 0) {
    this.k = Math.min(1, this.k + v);
    if ((lado || frente) && v > 0.25 && !(this.golpe?.t < 0.12)) this.golpe = { t: 0, v: Math.min(1, v), lado, frente };
  }
  offset(dt) {
    this.t += dt;
    this.k = Math.max(0, this.k - dt * 1.7);
    const a = this.k * this.k,
      n = (f, s) => Math.sin(this.t * f + s) * 0.6 + Math.sin(this.t * f * 1.73 + s * 2.1) * 0.4;
    let e = 0;
    const g = this.golpe;
    if (g) {
      g.t += dt;
      e = g.v * Math.sin(Math.min(1, g.t / 0.42) ** 0.6 * Math.PI) * Math.exp(-2.5 * g.t);
      if (g.t > 0.42) this.golpe = null;
    }
    if (a < 1e-5 && !this.golpe) return null;
    return {
      x: n(41, 0) * 0.13 * a - (g ? g.lado * e * 0.35 : 0),
      y: n(47, 2) * 0.11 * a - e * 0.06,
      z: g ? g.frente * e * 0.55 : 0,
      roll: n(37, 4) * 0.035 * a + (g ? g.lado * e * 0.05 : 0),
      pitch: n(43, 1) * 0.025 * a - (g ? Math.abs(g.frente) * e * 0.025 : 0),
    };
  }
}

/** Joystick (Gamepad API, disposición estándar) → { steer, gas, frena, mano, bocina, camara, rearma, mapa }. */
export function readPad(pad) {
  if (!pad?.connected) return null;
  const b = (i) => pad.buttons[i]?.value ?? +!!pad.buttons[i]?.pressed,
    raw = pad.axes[0] || 0,
    m = Math.max(0, (Math.abs(raw) - 0.1) / 0.9);
  // Curva suave en el medio; cruceta como teclado.
  const steer = b(14) ? -1 : b(15) ? 1 : Math.sign(raw) * m ** 1.5;
  return { steer, gas: b(7), frena: b(6), mano: b(0) > 0.5, bocina: b(1) > 0.5, camara: b(3) > 0.5, rearma: b(2) > 0.5, mapa: b(8) > 0.5, pausa: b(9) > 0.5, accion: b(12) > 0.5 };
}
