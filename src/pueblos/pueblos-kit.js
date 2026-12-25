// Geometría de los centros de los pueblos: una sola malla con todo lo de una celda (color por vértice y la "materia" en un
// atributo) y un solo material. Anda en node: las pruebas cuentan triángulos sin navegador.
//
// Ejes del marco (`en`), en metros: x a la derecha del que sale por el frente, y arriba, -z hacia el frente (como hitos.js).
// o = { mat, foco, giro }: mat, una de MAT; foco, 0 a 1, cuánto lo iluminan los reflectores de noche; giro, grados sobre su eje.
import { panos } from "../barrios/panos.js";
import * as T from "three";
import { NIGHT } from "../vehiculos/models.js";
import { nightUniforms } from "../cielo/daylight.js";
import { rainUniforms } from "../cielo/rain.js";

export const MAT = { liso: 0, revoque: 1, ladrillo: 2, piedra: 3, tabla: 4, chapa: 5, teja: 6, vidrio: 7, luz: 8, verde: 9, baldosa: 10 };
const RAD = Math.PI / 180;

export class Obra {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.mat = [];
    this.idx = [];
    this.en(0, 0, 0, 0);
    this.lin = new Map();
  }
  get triangulos() {
    return this.idx.length / 3;
  }
  /** Desde acá todo va en este marco: origen y rumbo (radianes, como hitos.js: hacia dónde mira -z). */
  en(x, y, z, h, k = 1) {
    this.o = [x, y, z];
    this.c = Math.cos(h) * k;
    this.s = Math.sin(h) * k;
    this.k = k;
    return this;
  }
  /** Lo que haga f, girado (grados, horario visto de arriba) alrededor de (x, z). */
  girado(x, z, grados, f) {
    const antes = [this.o, this.c, this.s],
      [X, Z] = this.mundo(x, z),
      a = grados * RAD,
      c = Math.cos(a),
      s = Math.sin(a);
    this.o = [X, this.o[1], Z];
    [this.c, this.s] = [this.c * c - this.s * s, this.s * c + this.c * s];
    f(this);
    [this.o, this.c, this.s] = antes;
    return this;
  }
  mundo(x, z) {
    return [this.o[0] + x * this.c - z * this.s, this.o[2] + x * this.s + z * this.c];
  }
  tinta(hex) {
    let c = this.lin.get(hex);
    if (!c) {
      const C = new T.Color(hex);
      this.lin.set(hex, (c = [C.r, C.g, C.b]));
    }
    return c;
  }
  v(x, y, z, nx, ny, nz, c, m, f) {
    this.pos.push(this.o[0] + x * this.c - z * this.s, this.o[1] + y * this.k, this.o[2] + x * this.s + z * this.c);
    this.nor.push((nx * this.c - nz * this.s) / this.k, ny, (nx * this.s + nz * this.c) / this.k);
    this.col.push(c[0], c[1], c[2]);
    this.mat.push(m, f);
    return this.pos.length / 3 - 1;
  }
  /** Polígono convexo plano, en sentido antihorario visto de afuera. */
  cara(pts, color, { mat = 0, foco = 0 } = {}) {
    const [a, b] = pts,
      d = pts[pts.length - 1];
    let nx = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]),
      ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]),
      nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
    const L = Math.hypot(nx, ny, nz) || 1,
      c = this.tinta(color);
    nx /= L;
    ny /= L;
    nz /= L;
    let n0 = 0;
    pts.forEach((p, k) => {
      const n = this.v(p[0], p[1], p[2], nx, ny, nz, c, mat, foco);
      if (!k) n0 = n;
    });
    for (let k = 2; k < pts.length; k++) this.idx.push(n0, n0 + k - 1, n0 + k);
    return this;
  }
  /** Caja apoyada en y, con centro en (x, z). Sin la cara de abajo salvo `abajo`. */
  caja(x, y, z, w, h, d, color, o = {}) {
    const a = (o.giro || 0) * RAD,
      c = Math.cos(a),
      s = Math.sin(a),
      P = (u, v, t) => [x + (u * c * w) / 2 - (v * s * d) / 2, y + t * h, z + (u * s * w) / 2 + (v * c * d) / 2],
      q = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
    for (let k = 0; k < 4; k++) {
      const [u, v] = q[k],
        [p, r] = q[(k + 1) % 4];
      this.cara([P(u, v, 0), P(p, r, 0), P(p, r, 1), P(u, v, 1)], color, o);
    }
    this.cara(q.map(([u, v]) => P(u, v, 1)), o.tapa ?? color, o);
    if (o.abajo) this.cara(q.map(([u, v]) => P(u, v, 0)).reverse(), color, o);
    return this;
  }
  /** Perfil girado [[radio, y], ...] de abajo hacia arriba. o.lados (12), o.facetas: caras planas. */
  torno(x, y, z, perfil, color, { lados = 12, facetas = false, giro = 0, mat = 0, foco = 0 } = {}) {
    const c = this.tinta(color),
      g = giro * RAD;
    for (let k = 1; k < perfil.length; k++) {
      const [r0, y0] = perfil[k - 1],
        [r1, y1] = perfil[k],
        dy = y1 - y0,
        L = Math.hypot(dy, r0 - r1) || 1,
        nr = dy / L,
        ny = (r0 - r1) / L;
      const base = this.pos.length / 3;
      for (let i = 0; i <= lados; i++) {
        const a = g + (i / lados) * 2 * Math.PI,
          C = Math.cos(a),
          S = Math.sin(a);
        if (!facetas) {
          this.v(x + C * r0, y + y0, z + S * r0, C * nr, ny, S * nr, c, mat, foco);
          this.v(x + C * r1, y + y1, z + S * r1, C * nr, ny, S * nr, c, mat, foco);
        } else if (i) {
          const p = g + ((i - 1) / lados) * 2 * Math.PI,
            A = [Math.cos(p), Math.sin(p)];
          const q = [[x + C * r0, y + y0, z + S * r0], [x + A[0] * r0, y + y0, z + A[1] * r0]];
          if (r1 > 1e-4) q.push([x + A[0] * r1, y + y1, z + A[1] * r1], [x + C * r1, y + y1, z + S * r1]);
          else q.push([x, y + y1, z]);
          if (r0 < 1e-4) q.shift();
          this.cara(q, color, { mat, foco });
        }
      }
      if (!facetas)
        for (let i = 0; i < lados; i++) {
          const n = base + i * 2;
          this.idx.push(n, n + 1, n + 3, n, n + 3, n + 2);
        }
    }
    return this;
  }
  cilindro(x, y, z, r0, r1, h, color, o = {}) {
    const perfil = [[r0, 0], [r1, h]];
    if (r1 > 0.05 && !o.hueco) perfil.push([0, h]);
    return this.torno(x, y, z, perfil, color, { lados: 8, ...o });
  }
  /** Caño de sección cuadrada de a a b. */
  barra(a, b, r, color, o = {}) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      L = Math.hypot(...d) || 1;
    let u = Math.hypot(d[0], d[2]) < 1e-5 ? [1, 0, 0] : [-d[2], 0, d[0]];
    const l = Math.hypot(...u);
    u = u.map((q) => (q / l) * r);
    const v = [(d[1] * u[2] - d[2] * u[1]) / L, (d[2] * u[0] - d[0] * u[2]) / L, (d[0] * u[1] - d[1] * u[0]) / L],
      e = [u, v, u.map((q) => -q), v.map((q) => -q)],
      S = (p, k) => [p[0] + e[k][0], p[1] + e[k][1], p[2] + e[k][2]];
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      this.cara([S(a, k), S(b, k), S(b, n), S(a, n)].reverse(), color, o);
    }
    return this;
  }
  /** Techo a dos aguas con la cumbrera a lo largo de z; tímpanos con `pared` (color y materia). */
  dosAguas(x, y, z, w, h, d, color, { alero = 0.4, mat = MAT.teja, foco = 0, pared, matPared = MAT.revoque, focoPared = foco, frente = alero } = {}) {
    const W = w / 2,
      D = d / 2,
      e = alero,
      b = (-h * e) / W;
    for (const s of [1, -1]) {
      const q = [[x + s * (W + e), y + b, z + D + e], [x + s * (W + e), y + b, z - D - frente], [x, y + h, z - D - frente], [x, y + h, z + D + e]];
      this.cara(s > 0 ? q : q.reverse(), color, { mat, foco });
      // El canto y la cara de abajo del alero.
      const t = q.map(([a, c, g]) => [a, c - 0.12, g]);
      this.cara(t.reverse(), color, { mat: 0, foco: foco * 0.5 });
      const f = s > 0 ? [[x + W + e, y + b, z - D - frente], [x, y + h, z - D - frente]] : [[x, y + h, z - D - frente], [x - W - e, y + b, z - D - frente]];
      this.cara([...f.map(([a, c, g]) => [a, c - 0.14, g]).reverse(), ...f].reverse(), color, { mat: 0, foco });
    }
    if (pared != null) {
      this.cara([[x - W, y, z + D], [x + W, y, z + D], [x, y + h - 0.02, z + D]], pared, { mat: matPared, foco: focoPared });
      this.cara([[x + W, y, z - D], [x - W, y, z - D], [x, y + h - 0.02, z - D]], pared, { mat: matPared, foco: focoPared });
    }
    return this;
  }
  /** Techo a cuatro aguas (o pirámide si w = d). */
  cuatroAguas(x, y, z, w, h, d, color, { alero = 0.4, mat = MAT.teja, foco = 0 } = {}) {
    const W = w / 2 + alero,
      D = d / 2 + alero,
      cx = Math.max(0, W - D),
      cz = Math.max(0, D - W),
      A = [x - W, y, z + D],
      B = [x + W, y, z + D],
      C = [x + W, y, z - D],
      E = [x - W, y, z - D],
      p = [x - cx, y + h, z + cz],
      q = [x + cx, y + h, z - cz],
      o = { mat, foco };
    if (cx > 0) this.cara([A, B, q, p], color, o).cara([C, E, p, q], color, o).cara([B, C, q], color, o).cara([E, A, p], color, o);
    else if (cz > 0) this.cara([B, C, q, p], color, o).cara([E, A, p, q], color, o).cara([A, B, p], color, o).cara([C, E, q], color, o);
    else for (const [a, b] of [[A, B], [B, C], [C, E], [E, A]]) this.cara([a, b, p], color, o);
    return this.cara([[x - W, y - 0.02, z - D], [x + W, y - 0.02, z - D], [x + W, y - 0.02, z + D], [x - W, y - 0.02, z + D]], color, { mat: 0, foco });
  }
  /** Contorno de un vano de ancho w y alto h: "recto", "medio" (medio punto) u "ojiva". Puntos [u, v] desde el medio de abajo. */
  static vano(w, h, forma, n = 6) {
    const r = w / 2,
      out = [[-r, 0], [r, 0]];
    if (forma === "medio") for (let k = 0; k <= n; k++) out.push([r * Math.cos((k / n) * Math.PI), h - r + r * Math.sin((k / n) * Math.PI)]);
    else if (forma === "ojiva") {
      const f = w * 0.95,
        m = Math.max(2, n >> 1);
      for (let k = 0; k <= m; k++) out.push([r - r * (k / m) ** 1.7, h - f + f * Math.sin(((k / m) * Math.PI) / 2)]);
      for (let k = m - 1; k >= 0; k--) out.push([-r + r * (k / m) ** 1.7, h - f + f * Math.sin(((k / m) * Math.PI) / 2)]);
    } else out.push([r, h], [-r, h]);
    return out;
  }
  /**
   * Abertura sobre una pared: marco que sobresale y paño (vidrio, puerta o hueco oscuro). lado: hacia dónde mira la pared, en grados
   * (0: el frente; 90: la derecha del que sale; 180: atrás). (x, y, z): el medio del borde de abajo, sobre la pared.
   */
  abertura(x, y, z, w, h, { forma = "recto", marco = 0xe8e2d2, ancho = 0.14, pano = 0x26323a, mat = MAT.vidrio, foco = 0, lado = 0, sale = 0.09, umbral = false } = {}) {
    const a = lado * RAD,
      c = Math.cos(a),
      s = Math.sin(a),
      // u: a la derecha de quien mira la pared de frente; f: hacia afuera.
      P = (u, v, f) => [x - u * c + f * s, y + v, z - u * s - f * c],
      q = Obra.vano(w, h, forma),
      e = Obra.vano(w + ancho * 2, h + ancho, forma),
      // De noche, la mitad de las ventanas con luz: cada una entera.
      prende = (Math.abs(Math.round(x * 7) * 31 + Math.round(y * 5) * 17 + Math.round(z * 7) * 13 + lado) % 7) / 6;
    this.cara(q.map(([u, v]) => P(u, v, 0.03)), pano, { mat, foco: mat === MAT.vidrio ? prende : foco });
    if (ancho > 0)
      for (let k = umbral ? 0 : 1; k < q.length; k++) {
        const n = (k + 1) % q.length;
        this.cara([P(...q[k], sale), P(...e[k], sale), P(...e[n], sale), P(...q[n], sale)], marco, { foco });
        this.cara([P(...e[k], 0), P(...e[n], 0), P(...e[n], sale), P(...e[k], sale)], marco, { foco });
        this.cara([P(...q[k], sale), P(...q[n], sale), P(...q[n], 0.03), P(...q[k], 0.03)], marco, { foco });
      }
    return this;
  }
  /** Pared con arcos abiertos de lado a lado: ancho w sobre x, espesor d; arcos de medio punto [[x, ancho, alto], ...]. */
  arqueria(x, y, z, w, h, d, arcos, color, o = {}) {
    const n = 6,
      F = z - d / 2,
      B = z + d / 2;
    let u = x - w / 2;
    for (const [ax, aw, ah] of arcos) {
      const x0 = x + ax - aw / 2;
      if (x0 - u > 0.02) this.caja((u + x0) / 2, y, z, x0 - u, h, d, color, o);
      const r = aw / 2,
        A = [];
      for (let k = 0; k <= n; k++) A.push([x + ax - r * Math.cos((k / n) * Math.PI), y + ah - r + r * Math.sin((k / n) * Math.PI)]);
      for (let k = 0; k < n; k++) {
        const [p, q] = A[k],
          [s, t] = A[k + 1];
        this.cara([[s, t, F], [p, q, F], [p, y + h, F], [s, y + h, F]], color, o);
        this.cara([[p, q, B], [s, t, B], [s, y + h, B], [p, y + h, B]], color, o);
        this.cara([[p, q, F], [s, t, F], [s, t, B], [p, q, B]], color, o);
      }
      this.cara([[x0, y + h, B], [x0 + aw, y + h, B], [x0 + aw, y + h, F], [x0, y + h, F]], color, o);
      u = x0 + aw;
    }
    if (x + w / 2 - u > 0.02) this.caja((u + x + w / 2) / 2, y, z, x + w / 2 - u, h, d, color, o);
    return this;
  }
  /** Cruz latina de alto h. */
  cruz(x, y, z, h, color = 0x3a3631, o = {}) {
    const g = h * 0.07;
    return this.caja(x, y, z, g, h, g, color, o).caja(x, y + h * 0.62, z, h * 0.55, g, g, color, { ...o, abajo: true });
  }
  /** La malla terminada (coordenadas del mundo), o null. */
  malla(sombra = true) {
    if (!this.idx.length) return null;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute("normal", new T.BufferAttribute(new Int8Array(this.nor.map((q) => Math.round(q * 127))), 3, true));
    g.setAttribute("color", new T.BufferAttribute(new Uint8Array(this.col.map((q) => Math.round(Math.sqrt(Math.min(1, q)) * 255))), 3, true));
    g.setAttribute("materia", new T.BufferAttribute(new Uint8Array(this.mat.map((q, k) => (k % 2 ? Math.round(q * 255) : q * 20))), 2, true));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    const m = new T.Mesh(g, material());
    m.castShadow = m.receiveShadow = sombra;
    m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
    if (this.panos) m.add(panos(this.panos, { sombra }));
    return m;
  }
}

let hecho;
/** El único material: la materia elige ladrillo, tejas, chapa, tablas…, por la posición, sin mapas de cada modelo. */
export function material() {
  if (hecho) return hecho;
  hecho = new T.MeshLambertMaterial({ vertexColors: true });
  hecho.name = "pueblos";
  let revoque, ladrillo;
  hecho.onBeforeCompile = (s) => {
    const cargar = (u, color) => {
      const t = new T.TextureLoader().load(u);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.anisotropy = 4;
      if (color) t.colorSpace = T.SRGBColorSpace;
      return { value: t };
    };
    Object.assign(s.uniforms, { pbRevoque: (revoque ??= cargar("/tex/revoque.jpg")), pbLadrillo: (ladrillo ??= cargar("/tex/ladrillo.jpg", true)), pbNoche: NIGHT, night: nightUniforms.night, wet: rainUniforms.wet });
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 materia; varying vec2 vMat; varying vec3 vPb; varying vec3 vPbN;")
      // El color viaja como raíz (8 bits alcanzan en lo oscuro).
      .replace("#include <color_vertex>", "#include <color_vertex>\n vColor.rgb*=vColor.rgb;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n vMat=vec2(floor(materia.x*12.75+.5),materia.y); vPb=position; vPbN=normal;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D pbRevoque,pbLadrillo; uniform float pbNoche,wet; varying vec2 vMat; varying vec3 vPb; varying vec3 vPbN;\nfloat pbH(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\nfloat pbN(vec2 p){vec2 i=floor(p),f=p-i;f*=f*(3.-2.*f);return mix(mix(pbH(i),pbH(i+vec2(1.,0.)),f.x),mix(pbH(i+vec2(0.,1.)),pbH(i+1.),f.x),f.y);}")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float pbM=floor(vMat.x+.5);
        {
          vec3 n=normalize(vPbN);
          float plano=step(.75,abs(n.y));
          vec2 lado=normalize(vec2(-n.z,n.x)+1e-5);
          vec2 uv=mix(vec2(dot(vPb.xz,lado),vPb.y),vPb.xz,plano);
          float dist=length(cameraPosition-vPb), cerca=1.-smoothstep(60.,150.,dist);
          float g=texture2D(pbRevoque,uv/9.+.37).r*2.;
          if(pbM<.5) diffuseColor.rgb*=mix(1.,.86+.14*g,cerca);
          else if(pbM<1.5){
            float f=texture2D(pbRevoque,uv/1.7).r*2.;
            float cho=texture2D(pbRevoque,vec2(uv.x*.35,uv.y*.02)).r;
            diffuseColor.rgb*=mix(1.,(.72+.2*f+.08*g)*(1.-.22*smoothstep(.45,.85,cho)*(1.-plano)),cerca);
          }
          else if(pbM<2.5){
            vec3 b=texture2D(pbLadrillo,uv/1.4).rgb;
            diffuseColor.rgb*=mix(vec3(1.),b/vec3(.30,.13,.085)*.92,.75*(1.-smoothstep(50.,130.,dist)))*(.85+.15*g);
          }
          else if(pbM<3.5){
            vec2 c=uv*vec2(1.7,2.6); c.x+=.5*mod(floor(c.y),2.)+.3*pbH(vec2(floor(c.y),3.));
            vec2 r=fract(c), e=min(r,1.-r);
            float junta=smoothstep(.02,.09,min(e.x*1.5,e.y));
            diffuseColor.rgb*=mix(1.,(.62+.62*pbH(floor(c)))*mix(.55,1.,junta),cerca);
          }
          else if(pbM<4.5){
            float t=plano>.5?uv.x*7.:uv.y*6.5;
            diffuseColor.rgb*=mix(1.,(.8+.3*pbH(vec2(floor(t),1.)))*mix(.6,1.,smoothstep(.03,.12,fract(t)))*(.85+.15*g),cerca);
          }
          else if(pbM<6.5){
            // Techos: la pendiente baja hacia donde mira la normal; las canaletas la siguen.
            float acr=dot(vPb.xz,lado), baja=dot(vPb.xz,normalize(n.xz+1e-5))/max(.2,abs(n.y));
            if(plano>.5&&length(n.xz)<.02){acr=vPb.x;baja=vPb.z;}
            if(pbM<5.5) diffuseColor.rgb*=mix(1.,.86+.2*sin(acr*36.)*(1.-smoothstep(18.,55.,dist))+.1*(g-1.),cerca);
            else {
              float fila=floor(baja*3.2);
              diffuseColor.rgb*=mix(1.,(.8+.22*sin(acr*27.)*(1.-smoothstep(20.,60.,dist)))*(.82+.36*pbH(vec2(floor(acr*4.3),fila)))*mix(.7,1.,smoothstep(0.,.25,fract(baja*3.2))),cerca);
            }
          }
          else if(pbM>9.5){
            // Baldosa de 40 cm con guarda oscura cada 3,2 m: el solado de la plaza de una ciudad.
            vec2 c=uv*2.5, e=min(fract(c),1.-fract(c));
            float fino=1.-smoothstep(14.,45.,dist), guarda=max(step(.875,fract(uv.x/3.2)),step(.875,fract(uv.y/3.2)));
            diffuseColor.rgb*=mix(1.,(.9+.18*pbH(floor(c)))*mix(.68,1.,smoothstep(.01,.05,min(e.x,e.y))),fino)*(1.-.24*guarda*cerca)*(.9+.1*g);
          }
          else if(pbM>8.5) {
            // Una copa o un seto, por matas; el césped de los canteros (plano), manchones y hebras sin cuadrícula.
            float mata=.72+.5*pbH(floor(uv*7.))*cerca+.25*(1.-cerca), claro=pbN(uv*.33)*.6+pbN(uv*1.1+7.)*.4;
            float hebra=mix(.5,pbN(uv*vec2(31.,47.))*.6+pbN(uv.yx*vec2(17.,71.)+3.)*.4,1.-smoothstep(5.,22.,dist));
            vec3 cesped=(.74+.3*claro+.42*(hebra-.5)+.12*(pbN(uv*6.)-.5)*cerca)*mix(vec3(.94,1.05,.9),vec3(1.12,1.02,.86),smoothstep(.45,.8,claro));
            diffuseColor.rgb*=mix(vec3(mata),cesped,plano);
          }
          if(pbM<6.5||pbM>8.5) diffuseColor.rgb*=1.-.2*wet;
        }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        if(pbM>6.5&&pbM<7.5){
          vec3 v=normalize(vPb-cameraPosition), n=normalize(vPbN);
          float fr=pow(1.-abs(dot(v,n)),3.);
          totalEmissiveRadiance+=(.04+.4*fr)*vec3(.32,.5,.85)*(1.-pbNoche);
          totalEmissiveRadiance+=vec3(1.,.66,.33)*pbNoche*.7*step(.45,vMat.y);
        }
        else if(pbM>7.5&&pbM<8.5) totalEmissiveRadiance+=diffuseColor.rgb*(.15+2.4*pbNoche);
        else totalEmissiveRadiance+=diffuseColor.rgb*vMat.y*pbNoche*.6*vec3(1.,.84,.62);`,
      )
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.2,.19,.17)*(1.-.97*pbNoche)*(1.-abs(normalize(vPbN).y));");
  };
  hecho.customProgramCacheKey = () => "pueblos";
  return hecho;
}
