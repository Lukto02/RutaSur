import * as T from "three";
import { soltar } from "../graficos/soltar.js";
import { materialCentro } from "./centro-muros.js";
import { closest } from "../fisica/physics";
import { buildZone, relativo } from "./district-zone";
import { HITOS, Hito } from "../hitos/hitos.js";
import { pisoPeatonal } from "./centro-suelo.js";
const origin = { value: new T.Vector2(1e7, 1e7) };
const horizonMap = { value: null };
const horizonFunctions = `
 uniform vec2 districtOrigin;
 uniform sampler2D heightAtlas;
 vec3 districtLight(vec2 xz,float height){
   vec2 loc=(xz-districtOrigin)/3072.;
   if(max(abs(loc.x),abs(loc.y))>.443)return vec3(1.);
   vec3 sampleH=texture2D(heightAtlas,loc+.5).rgb;
   float occ=sampleH.g*(1.-smoothstep(0.,13.,height));
   float shade=smoothstep(-.8,1.6,sampleH.r*127.5-height-1.45);
   // La sombra horneada de los edificios es para lo lejano: hasta ~170 m (baja) o 300 m (alta)
   // dibuja la sombra el sol de verdad (main.js) y con las dos juntas la calle de Córdoba (co1)
   // quedaba azul oscura, en doble sombra.
   float near=smoothstep(130.,230.,distance(xz,cameraPosition.xz));
   shade*=near;
   // La oclusión del cañón de edificios también, a un tercio cerca: oscurecía al sol y a la sombra
   // por igual y el asfalto de co1 daba 145 al sol y 80 azulado a la sombra (foto: ~170 y ~150).
   // Cerca ya la pone la oclusión de post.js (SAO).
   occ*=mix(.3,1.,near);
   return (1.-occ*.53)*mix(vec3(1.),vec3(.43,.52,.69),shade);
 }
`;
export function addAtlas(shader) {
  shader.uniforms.heightAtlas = horizonMap;
  shader.uniforms.districtOrigin = origin;
  shader.fragmentShader = horizonFunctions + shader.fragmentShader;
}
const architecture = materialCentro(addAtlas);
let dataset;
// Huellas de los lugares a mano que caen en el distrito, en metros relativos al Obelisco: [x, z, cos, sen, medio ancho, medio
// fondo] por rectángulo; los círculos van como cuadrados inscriptos en el radio.
export function lotesDeHitos(lista = HITOS) {
  const out = [];
  for (const f of lista) {
    const [x, z] = relativo(f.lat, f.lon);
    if (!buildZone(x, z)) continue;
    for (const q of new Hito(f, { x, z, k: 1 }).lotes) out.push(q.x, q.z, q.c ?? 1, q.s ?? 0, q.hw ?? q.r * 0.89, q.hd ?? q.r * 0.89);
  }
  return new Float32Array(out);
}
const CLIP = new Set(["motorway", "trunk", "primary", "secondary", "tertiary", "minor"]);
export class District {
  constructor(scene, mx, mz) {
    this.root = new T.Group();
    this.root.position.set(mx, 22, mz);
    this.parts = new Map();
    scene.add(this.root);
    this.x = Infinity;
    this.z = Infinity;
  }
  get active() {
    return !!this.worker;
  }
  async start(x, z) {
    if (this.worker || this.dead) return;
    dataset ??= fetch("/nueve/blocks.json")
      .then((r) => {
        if (!r.ok) throw Error("Ciudad " + r.status);
        return r.json();
      })
      .catch((e) => {
        dataset = null;
        throw e;
      });
    const rows = await dataset;
    if (!horizonMap.value) {
      // Sin pérdida: son alturas, no una foto (los mismos píxeles que el .png, con un tercio menos para bajar).
      const tex = new T.TextureLoader().load("/nueve/horizon.webp");
      tex.flipY = false;
      horizonMap.value = tex;
    }
    if (this.dead || this.worker) return;
    const worker = (this.worker = new Worker(
      new URL("./district.worker.js", import.meta.url),
      { type: "module" },
    ));
    worker.onmessage = ({ data }) => {
      if (this.dead) return;
      if (data.ready) {
        this.busy = false;
        this.shadowDirty = true;
        return;
      }
      const { id, position, skin, normal, color, indices, lod, edges } = data;
      const old = this.parts.get(id);
      if (old) {
        old.mesh.removeFromParent();
        old.mesh.geometry.dispose();
        this.parts.delete(id);
      }
      if (!lod) return;
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(position, 3));
      geo.setAttribute("skin", new T.BufferAttribute(skin, 4));
      geo.setIndex(new T.BufferAttribute(indices, 1));
      geo.setAttribute("normal", new T.BufferAttribute(normal, 4, true));
      geo.setAttribute("tono", new T.BufferAttribute(color, 4, true));
      geo.computeBoundingSphere();
      const mesh = new T.Mesh(geo, architecture);
      mesh.name = "Centro · " + id + " · LOD " + lod;
      mesh.castShadow = lod >= 3;
      mesh.receiveShadow = lod > 1;
      soltar(mesh);
      this.root.add(mesh);
      this.parts.set(id, { mesh, edges });
    };
    worker.onerror = (e) => {
      console.warn(e.message);
      this.busy = false;
    };
    // Lo que ocupa cada lugar hecho a mano (hitos.js): ahí el distrito no pone edificios.
    this.root.add(pisoPeatonal());
    const lotes = lotesDeHitos();
    worker.postMessage({ lotes }, [lotes.buffer]);
    for (const data of this.waiting || []) worker.postMessage({ roads: data }, [data.buffer]);
    for (const data of this.lugares || []) worker.postMessage({ terrenos: data }, [data.buffer]);
    this.waiting = this.lugares = null;
    this.update(x, z, rows);
  }
  // Calles a nivel de una tesela cargada (world.js): el worker corre las paredes que las pisan
  // (district.worker.js clipRing). Medio ancho más la vereda (2,8 m en world.js; 2,6 deja la fachada
  // al borde). Sin service (entradas a cocheras, que van debajo de los edificios), sendas ni puentes.
  roads(list) {
    const X0 = this.root.position.x,
      Z0 = this.root.position.z,
      out = [];
    for (const r of list) {
      if ((r.bridge && r[5] !== "motorway") || !CLIP.has(r[5])) continue;
      const x = (r[0] + r[2]) / 2 - X0,
        z = (r[1] + r[3]) / 2 - Z0;
      if (Math.abs(x) > 1420 || Math.abs(z) > 1420) continue;
      out.push(r[0] - X0, r[1] - Z0, r[2] - X0, r[3] - Z0, r[4] / 2 + 2.6);
    }
    if (!out.length) return;
    const data = new Float32Array(out);
    if (this.worker) this.worker.postMessage({ roads: data }, [data.buffer]);
    else (this.waiting ??= []).push(data);
  }
  // Talleres y estaciones: el distrito no los conocía y quedaban tapados por los edificios (taller de la Av. Santa Fe).
  terrenos(list) {
    const X0 = this.root.position.x,
      Z0 = this.root.position.z,
      out = [];
    for (const s of list) {
      const x = s.x - X0,
        z = s.z - Z0;
      if (!(s.aw > 0) || s.c == null || Math.abs(x) > 1420 || Math.abs(z) > 1420) continue;
      out.push(x, z, s.c, s.s, s.aw + 0.2, s.ad + 0.2);
    }
    if (!out.length) return;
    const data = new Float32Array(out);
    if (this.worker) this.worker.postMessage({ terrenos: data }, [data.buffer]);
    else (this.lugares ??= []).push(data);
  }
  update(x, z, rows) {
    origin.value.set(this.root.position.x, this.root.position.z);
    x -= this.root.position.x;
    z -= this.root.position.z;
    if (!this.worker || this.busy || Math.hypot(this.x - x, this.z - z) < 72)
      return;
    this.busy = true;
    this.x = x;
    this.z = z;
    this.worker.postMessage({ x, z, rows });
  }
  cull(x, z, radius) {
    for (const { mesh } of this.parts.values()) {
      const { center, radius: r } = mesh.geometry.boundingSphere,
        d = Math.hypot(center.x + this.root.position.x - x, center.z + this.root.position.z - z);
      mesh.visible = d < radius + r;
      // Todas las manzanas tienen la posición de la raíz y three.js no las ordenaba: las de atrás se pintaban enteras debajo de las de
      // adelante. De la más cercana a la más lejana y antes que el suelo; el cielo (-10) y el relieve (-5 a -1) siguen primero.
      mesh.renderOrder = -0.9 + Math.min(0.8, d * 4e-4);
    }
  }
  covers(x, z) {
    return (
      this.active &&
      buildZone(x - this.root.position.x, z - this.root.position.z)
    );
  }
  // Paredes de los edificios para los choques (collide.js), en coordenadas del mundo.
  obstacles(x, z, R, out) {
    const X0 = this.root.position.x,
      Z0 = this.root.position.z,
      r = 0.15;
    x -= X0;
    z -= Z0;
    for (const { mesh, edges } of this.parts.values()) {
      if (!edges.length) continue;
      const { center, radius } = mesh.geometry.boundingSphere;
      if (Math.abs(center.x - x) > radius + R + 1 || Math.abs(center.z - z) > radius + R + 1) continue;
      for (let k = 0; k < edges.length; k += 4) {
        const e = [edges[k], edges[k + 1], edges[k + 2], edges[k + 3]];
        if (x >= Math.min(e[0], e[2]) - R - r && x <= Math.max(e[0], e[2]) + R + r && z >= Math.min(e[1], e[3]) - R - r && z <= Math.max(e[1], e[3]) + R + r) out.push([e[0] + X0, e[1] + Z0, e[2] + X0, e[3] + Z0, r]);
      }
    }
  }
  hit(x, z) {
    x -= this.root.position.x;
    z -= this.root.position.z;
    for (const { mesh, edges } of this.parts.values()) {
      if (!edges.length) continue;
      const { center, radius } = mesh.geometry.boundingSphere;
      if (
        Math.abs(center.x - x) > radius + 2 ||
        Math.abs(center.z - z) > radius + 2
      )
        continue;
      for (let k = 0; k < edges.length; k += 4) {
        const a = edges[k],
          b = edges[k + 1],
          c = edges[k + 2],
          d = edges[k + 3];
        if (
          x < Math.min(a, c) - 1.1 ||
          x > Math.max(a, c) + 1.1 ||
          z < Math.min(b, d) - 1.1 ||
          z > Math.max(b, d) + 1.1
        )
          continue;
        if (closest(x, z, [a, b, c, d]).d < 1.1) return true;
      }
    }
    return false;
  }
  dispose() {
    this.dead = true;
    this.worker?.terminate();
    this.root.removeFromParent();
    this.root.children.forEach((o) => o.geometry.dispose());
    this.parts.clear();
  }
}
