// Las banderas con viento (el de viento.js): izadas en un mástil o colgando de un asta inclinada. Cada lote de geometría que tenía la bandera como tres
// franjas quietas junta sus paños en una lista y al terminar los suma con `panos`: una malla por instancias, sin nada que calcular por cuadro.
import * as T from "three";
import { vientoUniforms } from "../cielo/viento.js";

const FRANJAS = [0x90c4ec, 0xfcfcf8, 0x90c4ec],
  COLUMNAS = 9;
let malla = null,
  material = null;
// El paño de 1 × 1: x de 0 (el mástil) a 1, y de 0 a -1. El sol, un disco apenas adelante de cada cara.
function geometria() {
  if (malla) return malla;
  const pos = [],
    col = [],
    c = new T.Color();
  const tri = (hex, ...v) => {
    c.set(hex);
    for (const p of v) pos.push(...p), col.push(c.r, c.g, c.b);
  };
  FRANJAS.forEach((hex, f) => {
    for (let k = 0; k < COLUMNAS; k++) {
      const a = k / COLUMNAS,
        b = (k + 1) / COLUMNAS,
        y0 = -(f + 1) / 3,
        y1 = -f / 3;
      tri(hex, [a, y0, 0], [b, y0, 0], [b, y1, 0], [a, y0, 0], [b, y1, 0], [a, y1, 0]);
    }
  });
  for (const s of [1, -1])
    for (let k = 0; k < 10; k++) {
      const p = (j) => [0.5 + 0.066 * Math.cos((j * Math.PI) / 5), -0.5 + 0.105 * Math.sin((j * Math.PI) / 5), 0.014 * s];
      tri(0xf2b632, [0.5, -0.5, 0.014 * s], p(k), p(k + 1));
    }
  malla = new T.BufferGeometry();
  malla.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  malla.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  malla.setAttribute("normal", new T.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  // Con aire: ondea y gira sin que la esfera de la malla la corte.
  malla.boundingSphere = new T.Sphere(new T.Vector3(0.2, -0.4, 0), 1.35);
  return malla;
}
// instanceColor no es un color: r = tipo (0 izada, 1 colgando de arriba), g = fase, b = 1 si gira con el viento.
const ONDA = `
 float pu=position.x, pv=-position.y, pk=clamp(aire.y,0.,3.4), pf=instanceColor.g*6.283, pt=aire.x, pcae=1./(1.+1.6*pk*pk), pdz, pdv=0.;
 float praf=.5+.5*sin(pt*.8+pf);
 float ppr=length(instanceMatrix[0].xyz)/max(.001,length(instanceMatrix[1].xyz));
 if(instanceColor.r<.5){
  // Izada: la onda corre del mástil a la punta y crece; con poco viento la punta se cae.
  float pa=pu*7.-pt*4.6+pf+pv*.9, pb=pu*3.2-pt*2.3+pf*1.7, pam=(.05+.035*pk)*(.7+.5*praf);
  pdz=pam*(sin(pa)*pu+.7*sin(pb)*pu); transformed.z+=pdz;
  transformed.x*=1.-.16*pcae-.05*pam*(1.+cos(pa))*4.;
  transformed.y-=pu*pu*ppr*(.55*pcae+.05*sin(pb));
  pdz=pam*(7.*cos(pa)*pu+sin(pa)+2.2*cos(pb)*pu);
 } else {
  // Colgando: la agarra el borde de arriba y se hamaca el de abajo.
  float pa=pu*5.-pt*3.1+pf-pv*2.2, pam=.05+.05*pk; pdz=pam*pv*(sin(pa)+.8*sin(pt*1.3+pf)); transformed.z+=pdz; transformed.y+=.25*pdz*pdz;
  pdv=pam*(sin(pa)+.8*sin(pt*1.3+pf)); pdz=pam*pv*5.*cos(pa);
 }`;
const GIRO = `
 if(instanceColor.b>.5){ float pg=.16*sin(pt*.37+pf)+.09*sin(pt*1.1+pf*2.); transformed.xz=mat2(cos(pg),sin(pg),-sin(pg),cos(pg))*transformed.xz; }`;
function tela() {
  if (material) return material;
  material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  material.name = "panos";
  material.onBeforeCompile = (s) => {
    s.uniforms.aire = vientoUniforms.aire;
    s.vertexShader =
      "uniform vec2 aire;\n" +
      s.vertexShader
        .replace("#include <color_vertex>", "vColor=vec4(color,1.);")
        .replace("#include <beginnormal_vertex>", `vec3 transformed=position; ${ONDA}\n vec3 objectNormal=normalize(vec3(-pdz,pdv,1.));`)
        .replace("#include <begin_vertex>", GIRO);
  };
  material.customProgramCacheKey = () => "panos";
  return material;
}
// Para dónde lleva las banderas el viento: lo mismo que a los pastos (viento.js).
export const SOTAVENTO = [0.908, 0.419];
/**
 * lista: { p: [x, y, z] (la punta de arriba del lado del mástil), w, h, u: [ux, uz] o [ux, uy, uz] hacia dónde sale (nada: para donde sopla),
 * cuelga: el borde fijo es el de arriba }. Devuelve la malla, o null si no hay ninguna.
 */
export function panos(lista, { sombra = true, far = 420 } = {}) {
  if (!lista?.length) return null;
  const m = new T.InstancedMesh(geometria(), tela(), lista.length),
    M = new T.Matrix4(),
    X = new T.Vector3(),
    Y = new T.Vector3(),
    Z = new T.Vector3(),
    c = new T.Color();
  lista.forEach(({ p, w, h, u, cuelga }, k) => {
    const [a, b, d] = !u ? [SOTAVENTO[0], 0, SOTAVENTO[1]] : u.length === 2 ? [u[0], 0, u[1]] : u,
      l = Math.hypot(a, b, d) || 1;
    X.set(a / l, b / l, d / l);
    Z.set(-X.z, 0, X.x).normalize();
    // El paño cae derecho aunque el asta esté inclinada.
    Y.set(0, 1, 0);
    M.makeBasis(X.multiplyScalar(w), Y.multiplyScalar(h), Z.multiplyScalar(w)).setPosition(...p);
    m.setMatrixAt(k, M);
    m.setColorAt(k, c.setRGB(cuelga ? 1 : 0, Math.abs(Math.sin(p[0] * 1.7 + p[2] * 2.3)), u ? 0 : 1));
  });
  m.castShadow = sombra;
  // Sin sombra encima: la que hace es la del paño quieto, y la onda la cruzaba con manchas.
  m.receiveShadow = false;
  m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
  m.name = "banderas";
  m.computeBoundingSphere();
  // La geometría es de todas las teselas.
  Object.assign(m.userData, { shared: true, cull: true, far });
  return m;
}
