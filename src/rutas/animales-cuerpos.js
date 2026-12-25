// Los cuerpos de los animales (public/animales/cuerpos.bin, hecho por survey/animales-cuerpos.mjs) y cómo se mueven: el mismo sombreador para los de la
// ruta (rutas-vida.js) y los perros del barrio (perros-dibujo.js). El archivo se pide cuando aparece el primero; mientras no está (o si no se puede
// leer) se dibujan los de siempre, armados por código en rutas-vida.js.
//
// Atributos: color; tinte (0 color propio, 1 el pelo, 2 ojo, 3 blanco en los "careta"); hueso [fase, y, z, giro], el eje sobre el que gira la pata, el
// cuello (giro: rad al bajar la cabeza) o la cola (9); dobla [y, z del pliegue, cuánto gira, cuánto se pliega]: todo gradual, sin cortes.
import * as T from "three";

export function leerAnimales(buf) {
  try {
    const n = new DataView(buf).getUint32(0, true);
    if (!(n > 20 && n < 1e5)) return null;
    const c = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
    if (c.v !== 1) return null;
    const de = ([o, l], A) => new A(buf, 4 + n + o, l),
      out = {};
    for (const [e, q] of Object.entries(c.especies)) {
      const nor = de(q.nor, Int8Array),
        col = de(q.col, Uint8Array),
        k = col.length / 4,
        rgb = new Float32Array(3 * k),
        tinte = new Float32Array(k);
      for (let i = 0; i < k; i++) {
        for (let j = 0; j < 3; j++) rgb[3 * i + j] = (col[4 * i + j] / 255) ** 2;
        tinte[i] = col[4 * i + 3];
      }
      const at = {
        position: new T.BufferAttribute(de(q.pos, Float32Array), 3),
        normal: new T.BufferAttribute(Float32Array.from({ length: 3 * k }, (_, i) => nor[4 * ((i / 3) | 0) + (i % 3)] / 127), 3),
        color: new T.BufferAttribute(rgb, 3),
        tinte: new T.BufferAttribute(tinte, 1),
        hueso: new T.BufferAttribute(de(q.hue, Float32Array), 4),
        dobla: new T.BufferAttribute(de(q.dob, Float32Array), 4),
      };
      out[e] = q.niveles.map((l) => {
        const g = new T.BufferGeometry();
        for (const [n, a] of Object.entries(at)) g.setAttribute(n, a);
        g.setIndex(new T.BufferAttribute(de(l, Uint16Array), 1));
        g.computeBoundingSphere();
        return g;
      });
    }
    return out;
  } catch {
    return null;
  }
}
let pedido = null,
  listos = null;
/** Las geometrías [cerca, lejos] de una especie, o null si todavía no están. La primera vez las pide. */
export function cuerpoFino(e) {
  if (!pedido && typeof document !== "undefined")
    pedido = fetch((import.meta.env?.BASE_URL || "/") + "animales/cuerpos.bin")
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((b) => (listos = b && leerAnimales(b)))
      .catch(() => null);
  return listos?.[e] || null;
}

/**
 * andar: fase, cuánto abren las patas (rad), cabeza (1 abajo), y todo lo demás en `extra`: echado (0 a 1), cola (de costado), manto (0 liso, 1 careta,
 * 2 manchado), cuánto baja el cuerpo echado (m; negativo: con las manos estiradas adelante, como los perros). dir: 1 para puntos, 0 para normales.
 */
export const ANIMAL_GLSL = /* glsl */ `
attribute float tinte;
attribute vec4 hueso;
attribute vec4 dobla;
attribute vec3 andar;
attribute vec4 extra;
void giraYZ(inout vec3 v, vec2 eje, float a, float dir){ float s=sin(a), c=cos(a); v.yz=mat2(c,s,-s,c)*(v.yz-dir*eje)+dir*eje; }
void animal(inout vec3 v, float dir){
  float A=andar.y, echado=extra.x;
  if(hueso.w>8.5){
    // La cola: menea y, al correr, se levanta.
    float w=dobla.z;
    giraYZ(v,hueso.yz,-(.55*smoothstep(.35,.75,A)+.08*sin(andar.x))*w+1.*echado*w,dir);
    float a=extra.y*w, s=sin(a), c=cos(a), z=v.z-dir*hueso.z;
    v=vec3(v.x*c+z*s,v.y,z*c-v.x*s+dir*hueso.z);
  } else if(abs(hueso.w)>.01) giraYZ(v,hueso.yz,(hueso.w*andar.z+.05*A*sin(2.*andar.x))*dobla.z,dir);
  else if(hueso.y>0.){
    bool atras=hueso.x>9.;
    float paso=1.-smoothstep(.34,.5,A), f=andar.x+hueso.x-(atras?10.-1.5708*paso:0.);
    float va=cos(f), gira=A*sin(f), alza=max(0.,va)*min(1.,A*2.6);
    // En el aire la mano se pliega para atrás y la pata, para adelante; el apoyo, derecho.
    float dobla1=(atras?.62:hueso.w>.0005?-1.1:-.95)*alza*(1.+.5*smoothstep(.45,.75,A));
    if(!atras) gira+=.22*alza; else gira+=.1*alza;
    gira=mix(gira,atras?1.35:1.5,echado); dobla1=mix(dobla1,atras?-.35:extra.w>0.?-2.5:0.,echado); // los de pezuña guardan las manos abajo del pecho
    giraYZ(v,dobla.xy,dobla1*dobla.w,dir);
    giraYZ(v,hueso.yz,gira*dobla.z,dir);
    if(dir>.5) v.x*=1.+.35*echado*dobla.z;
  }
  if(dir>.5) v.y+=.06*A*(abs(sin(andar.x))-.6)-abs(extra.w)*echado;
}
`;

/** El pelo de cada uno en el sombreador: necesita ANIMAL_GLSL e instanceColor. `noche`: { value } de 0 a 1, para el brillo de los ojos. */
export function pelaje(noche) {
  const m = new T.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.vidaNoche = noche;
    s.vertexShader = (ANIMAL_GLSL + "varying float vOjo;\nvarying vec4 vManto;\nvarying vec3 vPelo;\n" + s.vertexShader)
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n animal(objectNormal,0.);")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n animal(transformed,1.);")
      // El pelo de la instancia sólo donde va (la cara, las pezuñas y la crin tienen su color).
      .replace("#include <color_vertex>", `vColor=vec4(color,1.);
 vPelo=vec3(1.);
 #ifdef USE_INSTANCING_COLOR
  vPelo=instanceColor.rgb;
 #endif
 { bool pinta=tinte>.5&&tinte<1.5||tinte>2.5, careta=tinte>2.5&&extra.z>.5&&extra.z<1.5;
   vManto=vec4(position,pinta&&!careta?1.:0.);
   if(careta) vColor.rgb*=vec3(.83,.79,.7);
   // Se tiñe acá y no en el pixel: multiplicando allá, a mitad de camino entre la crin (oscura, sin teñir) y el pelo (claro, teñido de oscuro) daba
   // claro, y todo el borde de la crin y del ojo salía punteado de blanco. vPelo: el mismo punto si le toca mancha blanca.
   vec3 propio=vColor.rgb, blanco=vec3(.8,.77,.7);
   vColor.rgb=propio*mix(vec3(1.),vPelo,vManto.w);
   vPelo=propio*mix(vec3(1.),blanco,vManto.w);
   vOjo=step(1.5,tinte)*step(tinte,2.5)+(extra.z>1.5?4.+4.*fract(float(gl_InstanceID)*.618):0.); }`);
    s.fragmentShader = `varying float vOjo;
varying vec4 vManto;
varying vec3 vPelo;
uniform float vidaNoche;
float gr(vec3 p){ return sin(p.x*1.7+3.*sin(p.z*.9))*sin(p.y*1.9+2.*sin(p.x*1.1))*sin(p.z*1.8+2.*sin(p.y*1.3)); }
` + s.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
 { vec3 q=vManto.xyz; float w=vManto.w, cerca=1.-smoothstep(.002,.012,fwidth(q.y)+fwidth(q.z));
   vec3 pelo=diffuseColor.rgb;
   // Manchado (holando, tobiano): blanco con manchas grandes, distintas en cada uno.
   if(vOjo>2.){ float s=floor(vOjo*8.); pelo=mix(vPelo,pelo,smoothstep(-.05,.05,gr(q*vec3(3.1,3.7,3.3)+s)+.28)); }
   // Mechones de tres tamaños: con el fino solo, a cinco metros ya no quedaba ninguno y el lomo parecía de plástico.
   float medio=1.-smoothstep(.012,.05,fwidth(q.y)+fwidth(q.z));
   pelo*=1.+.13*cerca*w*gr(vec3(q.x*70.,q.y*46.,q.z*30.))+.13*medio*w*gr(vec3(q.x*31.,q.y*24.,q.z*13.))+.09*w*gr(q*9.);
   diffuseColor.rgb=pelo; }`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.85, 1.0, 0.5) * 1.6 * step(.6,vOjo) * step(vOjo,1.5) * vidaNoche;");
  };
  m.customProgramCacheKey = () => "animal-pelo";
  return m;
}
/** Para el mapa de sombras. */
export function sombraAnimal() {
  const m = new T.MeshDepthMaterial();
  m.onBeforeCompile = (s) => (s.vertexShader = ANIMAL_GLSL + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n animal(transformed,1.);"));
  m.customProgramCacheKey = () => "animal-sombra";
  return m;
}
/** Una malla de instancias con el cuerpo `base` y sus dos atributos por animal. */
export function mallaAnimal(base, material, sombra, max, nombre) {
  const M = new T.InstancedMesh(new T.BufferGeometry(), material, max);
  M.geometry.setAttribute("andar", new T.InstancedBufferAttribute(new Float32Array(3 * max), 3).setUsage(T.DynamicDrawUsage));
  M.geometry.setAttribute("extra", new T.InstancedBufferAttribute(new Float32Array(4 * max), 4).setUsage(T.DynamicDrawUsage));
  vestirMalla(M, base);
  M.instanceMatrix.setUsage(T.DynamicDrawUsage);
  M.setColorAt(0, new T.Color(1, 1, 1));
  M.customDepthMaterial = sombra;
  M.name = nombre;
  M.castShadow = M.receiveShadow = true;
  M.frustumCulled = false; // pocos y juntos
  M.count = 0;
  M.visible = false;
  return M;
}
/** Le cambia el cuerpo (cuando llega el archivo). La geometría es propia por los atributos de instancia; los vértices, compartidos. */
export function vestirMalla(M, base) {
  const g = new T.BufferGeometry();
  for (const [k, a] of Object.entries(base.attributes)) g.setAttribute(k, a);
  g.setIndex(base.index);
  for (const k of ["andar", "extra"]) g.setAttribute(k, M.geometry.attributes[k]);
  M.geometry = g;
}
