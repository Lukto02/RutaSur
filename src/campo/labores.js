// Máquinas trabajando en los lotes: cosechadora con un tractor y tolva al lado, sembradora o pulverizadora, según lo que toque ese mes
// (cultivos.js, `labor`). Van y vienen por adentro del lote, a lo largo del surco, con el reloj del juego; atrás levantan polvo.
import * as T from "three";
import { rainUniforms } from "../cielo/rain.js";
import { nightUniforms } from "../cielo/daylight.js";
import { cosechadora, tolva, sembradora, pulverizadora, material } from "./campo-piezas.js";

/**
 * Vuelta de `largo` por `ancho` con las puntas redondas, alrededor de (0, 0) y a lo largo de x: posición y rumbo a `s` metros del comienzo.
 * Va por y = −ancho/2 hacia +x y vuelve por el otro lado.
 */
export function vuelta(largo, ancho, s) {
  const r = ancho / 2,
    recta = Math.max(0, largo - ancho),
    arco = Math.PI * r,
    total = 2 * (recta + arco);
  s = ((s % total) + total) % total;
  if (s < recta) return [s - recta / 2, -r, 0];
  s -= recta;
  if (s < arco) return [recta / 2 + r * Math.sin(s / r), -r * Math.cos(s / r), s / r];
  s -= arco;
  if (s < recta) return [recta / 2 - s, r, Math.PI];
  s -= recta;
  return [-recta / 2 - r * Math.sin(s / r), r * Math.cos(s / r), Math.PI + s / r];
}
const MODELO = { cosecha: cosechadora, tolva, siembra: sembradora, pulverizada: pulverizadora };
const geos = new Map();
const geo = (tipo, marca) => {
  const k = tipo + marca;
  if (!geos.has(k)) geos.set(k, MODELO[tipo](marca).geometria());
  return geos.get(k);
};
const PASO = { cosecha: 1.7, tolva: 1.7, siembra: 2.1, pulverizada: 4.6 }; // m/s
const MEDIDA = { cosecha: [3, 4.6], tolva: [4.2, 1.6], siembra: [4.6, 3], pulverizada: [3, 1.6] }; // medio largo y medio ancho del choque

let polvo = null;
function materialPolvo() {
  if (polvo) return polvo;
  polvo = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), tierra: { value: new T.Color(0.42, 0.35, 0.26) }, noche: nightUniforms.night, mojado: rainUniforms.wet },
    fog: true,
    vertexShader: `attribute vec4 nube; varying vec2 vQ; varying float vA;
#include <fog_pars_vertex>
void main(){ vQ=position.xy; vA=nube.w; vec4 mvPosition=viewMatrix*vec4(nube.xyz,1.); mvPosition.xy+=position.xy*(2.8+6.5*nube.w); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform vec3 tierra; uniform float noche,mojado; varying vec2 vQ; varying float vA;
#include <common>
#include <fog_pars_fragment>
void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float a=(1.-r)*(1.-r)*(1.-vA)*.24*(1.-mojado);
 gl_FragColor=vec4(tierra*mix(1.25,.05,noche),a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`,
  });
  polvo.userData.local = false;
  return polvo;
}
const NUBES = 14;

export class Labores {
  /** trabajos: [{ tipo, marca, x, z (centro), a (rumbo de la pasada), largo, ancho, fase }]. */
  constructor(group, trabajos, suelo) {
    this.suelo = suelo;
    this.lista = [];
    this.grupos = []; // lo que se colgó de la tesela
    for (const t of trabajos) {
      const piezas = [this.pieza(group, t, t.tipo, 0)];
      // La tolva acompaña a la par, del lado ya cosechado (adentro de la vuelta).
      if (t.tipo === "cosecha") piezas.push(this.pieza(group, t, "tolva", 7.6));
      const g = new T.InstancedBufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.setAttribute("nube", new T.InstancedBufferAttribute(new Float32Array(NUBES * 4), 4));
      g.instanceCount = NUBES;
      const nube = new T.Mesh(g, materialPolvo());
      nube.frustumCulled = false;
      nube.visible = false;
      nube.userData.sonda = false;
      nube.userData.pasto = true;
      group.add(nube);
      this.grupos.push(nube);
      this.lista.push({ t, piezas, nube });
    }
  }
  pieza(group, t, tipo, adentro) {
    const m = new T.Mesh(geo(tipo, t.marca), material());
    m.castShadow = m.receiveShadow = true;
    m.userData.shared = true; // la geometría es de todas las teselas
    m.matrixAutoUpdate = false;
    m.visible = false;
    // Fuera del recorte de World.cull (mira geometry.boundingSphere, que está en el origen): colgada de un grupo propio.
    const g = new T.Group();
    g.add(m);
    group.add(g);
    this.grupos.push(g);
    return { m, tipo, adentro, x: t.x, z: t.z, h: 0 };
  }
  // Dónde está algo a `s` metros de la vuelta de t, corrido `adentro` metros hacia el medio.
  lugar(t, s, adentro = 0) {
    const [u, v, h] = vuelta(t.largo, t.ancho, s),
      a = u + Math.sin(h) * -adentro,
      b = v + Math.cos(h) * adentro,
      c = Math.cos(t.a),
      n = Math.sin(t.a);
    return [t.x + a * c - b * n, t.z + a * n + b * c, t.a + h];
  }
  update(x, z, limite) {
    const reloj = rainUniforms.rainTime.value;
    for (const q of this.lista) {
      const d = Math.hypot(q.t.x - x, q.t.z - z),
        ve = d < Math.min(limite, 950) + q.t.largo / 2;
      for (const p of q.piezas) p.m.visible = ve;
      q.nube.visible = ve && d < 650 && rainUniforms.wet.value < 0.5;
      if (!ve) continue;
      const s = q.t.fase + reloj * PASO[q.t.tipo];
      for (const p of q.piezas) {
        [p.x, p.z, p.h] = this.lugar(q.t, s - (p.adentro ? 1 : 0), p.adentro);
        const c = Math.cos(p.h),
          n = Math.sin(p.h),
          y = (k) => this.suelo(p.x + c * k, p.z + n * k),
          a = y(3),
          b = y(-3);
        // La trompa del modelo mira a −z: hacia adelante es (c, n).
        p.m.matrix.makeBasis(new T.Vector3(-n, 0, c), new T.Vector3(0, 1, 0), new T.Vector3(-c, -(a - b) / 6, -n)).setPosition(p.x, (a + b) / 2, p.z);
      }
      if (!q.nube.visible) continue;
      const w = q.nube.geometry.attributes.nube,
        cada = 1.1;
      for (let k = 0; k < NUBES; k++) {
        // Cada nube nace atrás de la máquina y se queda donde nació, crece, sube y se la lleva el viento.
        const edad = ((reloj / cada + k) % NUBES) * cada,
          n = k + NUBES * Math.floor((reloj / cada + k) / NUBES),
          [px, pz] = this.lugar(q.t, q.t.fase + (reloj - edad) * PASO[q.t.tipo] - 5.5);
        w.setXYZW(k, px + edad * 0.9 + Math.sin(n * 7.1) * 2, this.suelo(px, pz) + 1 + edad * 0.24, pz + edad * 0.35 + Math.cos(n * 3.7) * 2, edad / (NUBES * cada));
      }
      w.needsUpdate = true;
    }
  }
  obstacles(x, z, R, out) {
    for (const q of this.lista)
      for (const p of q.piezas) {
        if (!p.m.visible || Math.abs(p.x - x) > R + 7 || Math.abs(p.z - z) > R + 7) continue;
        const [l, w] = MEDIDA[p.tipo],
          c = Math.cos(p.h),
          n = Math.sin(p.h),
          k = p.tipo === "tolva" ? -2.4 : 0;
        out.push([p.x + c * (l + k - w * 0.5), p.z + n * (l + k - w * 0.5), p.x - c * (l - k - w * 0.5), p.z - n * (l - k - w * 0.5), Math.min(w, 1.7)]);
        if (w > 2) out.push([p.x + c * l - n * (w - 0.4), p.z + n * l + c * (w - 0.4), p.x + c * l + n * (w - 0.4), p.z + n * l - c * (w - 0.4), 0.5]);
      }
  }
}
