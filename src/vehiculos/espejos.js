// Los espejos del auto propio, con la cámara de adentro: lo que hay atrás de verdad, dibujado a una textura desde cada espejo. Una sola textura con tres
// lugares (arriba el de adentro; abajo, el izquierdo y el derecho) y un espejo por vez, sólo los que están a la vista. Nadie ajusta un espejo a ojo:
// cada uno tiene la normal que hace falta para que, desde donde está sentado el que maneja, se vea para atrás.
import * as T from "three";

const LUGARES = [[0, 0.5, 1, 0.5], [0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5]],
  // La tangente de la mitad del ángulo que ve cada uno (a lo ancho, a lo alto) y cuánto se abre para afuera.
  MIRA = [[0.52, 0.16, 0], [0.4, 0.3, 0.13], [0.46, 0.34, 0.15]];
export const ESPEJO = {
  tEspejo: { value: null },
  espejoOn: { value: 0 },
  espejoN: { value: [0, 1, 2].map(() => new T.Vector3(0, 0, 1)) },
  // Hacia dónde mira la cámara de cada uno (x, z) y sus tangentes.
  espejoF: { value: [0, 1, 2].map(() => new T.Vector4(0, 1, 0.5, 0.5)) },
  // La luneta: medio ancho abajo y arriba, y de qué alto a qué alto; dónde está; y las butacas de adelante (x, alto, z).
  luneta: { value: new T.Vector4(0.6, 0.45, 1, 1.35) },
  lunetaZ: { value: 1.3 },
  cabezal: { value: new T.Vector3(0.33, 1.1, 0.4) },
  // El costado propio, que se ve en los de afuera: medio ancho, cintura, techo y cola.
  costado: { value: new T.Vector4(0.8, 1, 1.4, 2) },
  colorCostado: { value: new T.Color(0.5, 0.5, 0.5) },
};
export const ESPEJO_GLSL = `uniform sampler2D tEspejo;
uniform float espejoOn, lunetaZ;
uniform vec3 espejoN[3], cabezal, colorCostado;
uniform vec4 espejoF[3], luneta, costado;
vec3 leeEspejo(int i, vec3 r) {
  vec3 f = vec3(espejoF[i].x, 0.0, espejoF[i].y);
  float k = max(0.05, dot(r, f));
  vec2 q = clamp(0.5 + 0.5 * vec2(dot(r, vec3(-f.z, 0.0, f.x)), r.y) / (k * espejoF[i].zw), 0.004, 0.996);
  q *= 0.5;
  return texture2D(tEspejo, i == 0 ? vec2(q.x * 2.0, q.y + 0.5) : vec2(q.x + (i == 1 ? 0.0 : 0.5), q.y)).rgb;
}
vec3 espejoAdentro(vec3 p, vec3 deMas) {
  vec3 r = reflect(normalize(p - ojoI), espejoN[0]);
  if (r.z < 0.05) return vec3(0.0);
  vec3 q = p + r * ((lunetaZ - p.z) / r.z), s = p + r * ((cabezal.z - p.z) / r.z);
  float k = clamp((q.y - luneta.z) / (luneta.w - luneta.z), 0.0, 1.0), w = mix(luneta.x, luneta.y, k * k),
    x = 1.0 - smoothstep(w - 0.03, w, abs(q.x)), y = smoothstep(luneta.z, luneta.z + 0.025, q.y) * (1.0 - smoothstep(luneta.w - 0.025, luneta.w, q.y));
  vec3 afuera = leeEspejo(0, r), cielo = leeEspejo(0, normalize(vec3(0.0, 0.12, 1.0)));
  // Lo de adentro: el techo claro, los parantes y lo de abajo oscuro.
  vec3 dentro = cielo * mix(0.045, 0.16, smoothstep(luneta.z - 0.1, luneta.w + 0.1, q.y));
  vec3 c = mix(dentro, afuera * 0.88, x * y);
  float tapa = 1.0 - smoothstep(0.92, 1.03, max(length((vec2(abs(s.x) - cabezal.x, s.y - cabezal.y)) / vec2(0.135, 0.085)), 0.0));
  tapa = max(tapa, (1.0 - smoothstep(0.2, 0.225, abs(abs(s.x) - cabezal.x))) * (1.0 - smoothstep(cabezal.y - 0.13, cabezal.y - 0.11, s.y)));
  return mix(c, cielo * 0.06, tapa) * 0.9;
}
`;

const FRAG = `uniform vec3 ojoI, lado;
varying vec3 vP;
${ESPEJO_GLSL}
void main() {
  int i = lado.x < 0.0 ? 1 : 2;
  vec3 r = reflect(normalize(vP - ojoI), espejoN[i]);
  vec3 c = leeEspejo(i, r) * 0.86;
  // El costado del auto: donde el rayo da contra la chapa antes de la cola.
  if (r.x * lado.x < -1e-4) {
    float t = (costado.x - abs(vP.x)) / (r.x * lado.x);
    vec3 q = vP + r * t;
    if (q.z < costado.w && q.y < costado.z) {
      vec3 luz = leeEspejo(i, normalize(vec3(lado.x * 0.5, 0.12, 1.0)));
      float vidrio = smoothstep(costado.y - 0.004, costado.y + 0.004, q.y);
      c = mix(colorCostado * (0.35 + 0.65 * smoothstep(0.2, costado.y, q.y)) * (0.25 + luz * 0.55) + luz * 0.05, luz * 0.22, vidrio) * 0.86;
    }
  }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Los triángulos del vidrio de cada espejo de afuera: lo que mira para atrás en la oreja que sale de la cintura, adelante de quien maneja. */
export function vidriosDe(g, c, P) {
  const p = g.attributes.position.array, rm = g.attributes.rm, out = [[], []], a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3();
  for (let t = 0; t < p.length; t += 9) {
    let x = 0, y = 0, z = 0, m = 9;
    for (let i = t; i < t + 9; i += 3) (x += p[i] / 3), (y += p[i + 1] / 3), (z += p[i + 2] / 3), (m = Math.min(m, Math.abs(p[i])));
    if (m < c.ancho + 0.045 || y < c.cintura - 0.14 || y > c.cintura + 0.34 || z < -c.zf - 0.25 || z > P.z - 0.05) continue;
    a.fromArray(p, t);
    b.fromArray(p, t + 3).sub(a);
    d.fromArray(p, t + 6).sub(a);
    b.cross(d);
    const l = b.length();
    if (l > 1e-9 && Math.abs(b.z) / l > 0.72) out[x < 0 ? 0 : 1].push([t / 9, z, l, !!rm && Math.abs(rm.getX(t / 3) - 0.16) < 0.01 && rm.getY(t / 3) > 0.9 && Math.abs(b.z) / l > 0.93]);
  }
  // De los que miran para atrás, los de la cara de atrás: la carcasa tiene otra adelante.
  // Casi todos los modelos traen el vidrio con su material (espejado): si está, es ése y nada más.
  return out.map((T_) => {
    const vidrio = T_.filter((q) => q[3]), L = vidrio.reduce((s, q) => s + q[2], 0) > 0.012 ? vidrio : T_;
    if (!L.length) return [];
    let fondo = Math.max(...L.map(([, z]) => z));
    // Con el material sabido, alrededor de donde está la mayor parte: en el 504 una moldura del mismo cromo, más atrás, se quedaba con el lugar.
    if (L === vidrio) { const O = [...L].sort((q, r) => q[1] - r[1]), mitad = O.reduce((t, q) => t + q[2], 0) / 2; let u = 0; for (const q of O) if ((u += q[2]) >= mitad) { fondo = q[1]; break; } }
    const cara = L.filter(([, z]) => L === vidrio ? Math.abs(z - fondo) < 0.05 : z > fondo - 0.075), area = cara.reduce((s, [, , l]) => s + l, 0);
    // Una astilla no es un espejo: ese queda con el vidrio del modelo.
    return area > 0.004 ? cara.map(([t]) => t) : [];
  });
}

export class Espejos {
  constructor(renderer, scene) {
    Object.assign(this, { renderer, scene, n: 0, lista: [], mallas: [], c: [new T.Vector3(), new T.Vector3(), new T.Vector3()] });
    this.camara = new T.PerspectiveCamera(50, 1, 0.3, 900);
    this.camara.matrixAutoUpdate = false;
    this.material = [-1, 1].map((s) => new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...ESPEJO, ojoI: { value: new T.Vector3() }, lado: { value: new T.Vector3(s, 0, 0) } }, vertexShader: "varying vec3 vP;\nvoid main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: FRAG }));
  }
  /** El auto cambió (o su interior): dónde está cada espejo y cómo queda ajustado. */
  auto(chapa, interior, c) {
    this.suelta();
    const { P } = interior, ojo = interior.ojos(new T.Vector3()), N = ESPEJO.espejoN.value, F = ESPEJO.espejoF.value, d = new T.Vector3();
    Object.assign(this, { chapa, interior, c_: c, largo: 0 });
    // Desde el ojo, el rayo que da en el medio del espejo tiene que salir para atrás: la normal es la bisectriz.
    const ajusta = (i, centro, sale) => { this.c[i].copy(centro); N[i].copy(sale.normalize()).sub(d.subVectors(centro, ojo).normalize()).normalize(); };
    ESPEJO.lunetaZ.value = P.luneta.z;
    ESPEJO.luneta.value.set(P.luneta.w0, P.luneta.w1, P.luneta.y0, P.luneta.y1);
    ESPEJO.cabezal.value.set(-P.x, P.y + 0.66, P.z + 0.27);
    ajusta(0, P.vidrio, new T.Vector3(0, (P.luneta.y0 + P.luneta.y1) / 2, P.luneta.z).sub(P.vidrio));
    F[0].set(0, 1, MIRA[0][0], MIRA[0][1]);
    const g = chapa.geometry;
    g.computeBoundingBox();
    this.tris = vidriosDe(g, c, P);
    ESPEJO.costado.value.set(P.flanco, c.cintura, c.techo - 0.05, g.boundingBox.max.z - 0.1);
    this.tris.forEach((L, k) => {
      const s = k ? 1 : -1, [tx, ty, abre] = MIRA[k + 1];
      F[k + 1].set(s * Math.sin(abre), Math.cos(abre), tx, ty);
      if (!L.length) return this.mallas.push(null);
      const q = new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(new Float32Array(9 * L.length), 3)), m = new T.Mesh(q, this.material[k]);
      m.name = "espejo";
      m.frustumCulled = false;
      m.visible = false;
      m.userData.sonda = false;
      this.mallas.push(m);
      chapa.add(m);
      this.copia(k);
      q.computeBoundingBox();
      ajusta(k + 1, q.boundingBox.getCenter(new T.Vector3()), new T.Vector3(s * 0.12, -0.05, 1));
    });
    this.version = g.attributes.position.version;
  }
  copia(k) {
    const p = this.chapa.geometry.attributes.position.array, q = this.mallas[k].geometry.attributes.position;
    this.tris[k].forEach((t, i) => { for (let j = 0; j < 9; j++) q.array[9 * i + j] = p[9 * t + j] + (j % 3 === 2 ? 0.0025 : 0); });
    q.needsUpdate = true;
  }
  suelta() {
    for (const m of this.mallas) m?.removeFromParent(), m?.geometry.dispose();
    this.mallas.length = 0;
    this.chapa = this.interior = null;
  }
  apaga() {
    if (!ESPEJO.espejoOn.value && !this.rt) return;
    ESPEJO.espejoOn.value = 0;
    ESPEJO.tEspejo.value = null;
    for (const m of this.mallas) if (m) m.visible = false;
    this.rt?.dispose();
    this.rt = null;
    this.lista.length = 0;
  }
  /** Lo que se dibuja: lo que puede verse para atrás. fuera: el auto propio y lo que va pegado a la cámara. */
  junta(p, atras, fuera) {
    const out = (this.lista = []), e = (this.esfera ||= new T.Sphere());
    const ve = (o) => {
      if (!o.visible) return;
      if (o.isLight) return void out.push(o);
      if (o.isMesh || o.isPoints || o.isLine) {
        if (o.isInstancedMesh && !o.count) return;
        const s = o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere;
        if (s && o.renderOrder > -5 && o.frustumCulled) {
          e.copy(s).applyMatrix4(o.matrixWorld);
          const d = e.center.sub(p), adelante = d.dot(atras);
          // Adelante del auto no se ve nada, y lo chico de lejos no se distingue.
          if (adelante < -e.radius - 2 || d.length() - e.radius > Math.min(420, 160 * e.radius)) return;
        }
        if (CHICO.test(o.name)) return;
        return void out.push(o);
      }
      for (const h of o.children) ve(h);
    };
    // Las luces de lo que queda afuera van igual: cuántas hay entra en la clave de cada programa. El faro cuelga del auto propio, y sin él se
    // compilaba de nuevo la escena entera al pasar adentro por primera vez (más de 30 s clavado).
    for (const o of this.scene.children) if (fuera.includes(o)) o.traverseVisible((l) => l.isLight && out.push(l)); else ve(o);
  }
  /** Una vez por cuadro, después de dibujar: refresca un espejo. fino: en Ultra, el doble de grande y sin saltear cuadros. */
  cuadro(camera, { on, fino, fuera }) {
    if (!on || !this.chapa) return this.apaga();
    const lado = fino ? 1024 : 768;
    if (this.rt?.width !== lado) {
      this.rt?.dispose();
      this.rt = new T.WebGLRenderTarget(lado, lado / 2, { type: T.HalfFloatType, samples: fino ? 4 : 0 });
      this.faltan = 3;
    }
    const { chapa, renderer, scene, camara } = this, M = chapa.matrixWorld, v = (this.v ||= new T.Vector3()), w = (this.w ||= new T.Vector3());
    const p = chapa.geometry.attributes.position;
    if (p.version !== this.version) {
      this.version = p.version;
      // Con la malla partida (choques.js) los triángulos son otros.
      if (this.largo && this.largo !== p.count) return this.auto(chapa, this.interior, this.c_);
      this.mallas.forEach((m, k) => m && this.copia(k));
    }
    this.largo = p.count;
    this.n++;
    if (!this.faltan && !fino && this.n % 2) return;
    // Cuáles se ven: el de adentro casi siempre; los de afuera, según para dónde se mire.
    const ve = this.c.map((c, i) => (i && !this.mallas[i - 1] ? false : (v.copy(c).applyMatrix4(M).project(camera), v.z < 1 && Math.abs(v.x) < 1.25 && Math.abs(v.y) < 1.25))),
      turno = [0, 1, 0, 2];
    let i = -1;
    for (let k = 1; k <= 4 && i < 0; k++) { const q = turno[((this.t || 0) + k) % 4]; if (ve[q] || this.faltan) (i = q), (this.t = ((this.t || 0) + k) % 4); }
    if (i < 0) return;
    const F = ESPEJO.espejoF.value[i], [x, y, a, h] = LUGARES[i];
    // La cámara, en el espejo, mirando para atrás.
    const z = w.set(-F.x, 0, -F.y), X = new T.Vector3(-F.y, 0, F.x);
    camara.matrix.makeBasis(X, new T.Vector3(0, 1, 0), z).setPosition(this.c[i]).premultiply(M);
    camara.matrixWorldNeedsUpdate = true;
    camara.updateMatrixWorld(true);
    const n = camara.near, f = camara.far;
    camara.projectionMatrix.makePerspective(-n * F.z, n * F.z, n * F.w, -n * F.w, n, f, camara.coordinateSystem);
    camara.projectionMatrixInverse.copy(camara.projectionMatrix).invert();
    const lugar = new T.Vector3().setFromMatrixPosition(camara.matrixWorld), atras = new T.Vector3(0, 0, 1).transformDirection(M);
    if (!this.lista.length || this.n - (this.junto || 0) > 12) this.junta(lugar, atras, fuera), (this.junto = this.n);
    const hijos = scene.children, auto = scene.matrixWorldAutoUpdate, antes = renderer.getRenderTarget(), limpia = renderer.autoClear;
    try {
      scene.children = this.lista.filter((o) => o.visible);
      scene.matrixWorldAutoUpdate = false;
      this.rt.viewport.set(x * lado, y * lado / 2, a * lado, h * lado / 2);
      this.rt.scissor.copy(this.rt.viewport);
      this.rt.scissorTest = true;
      renderer.setRenderTarget(this.rt);
      renderer.autoClear = false;
      renderer.clear();
      renderer.render(scene, camara);
    } finally {
      scene.children = hijos;
      scene.matrixWorldAutoUpdate = auto;
      renderer.autoClear = limpia;
      renderer.setRenderTarget(antes);
    }
    if (this.faltan) this.faltan--;
    if (!this.faltan) {
      ESPEJO.tEspejo.value = this.rt.texture;
      ESPEJO.espejoOn.value = 1;
      this.mallas.forEach((m, k) => { if (m) m.visible = true; });
    }
    v.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(new T.Matrix4().copy(M).invert());
    for (const m of this.material) m.uniforms.ojoI.value.copy(v);
  }
}
const CHICO = /animales|pasto|mata|yuyo|peat|huella|marca|gota|lluvia|efecto|hojas sueltas|papel|espejo/i;
