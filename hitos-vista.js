// Los lugares hechos a mano en la escena: baja el modelo de la zona al acercarse, lo arma de a ratos (3 ms por cuadro),
// compila antes de mostrar, cambia entre el completo y el de lejos y lo suelta al alejarse. Lejos de todos no cuesta nada.
import * as T from "three";
import { nuevoKit } from "./hitos-kit.js";

const MODELOS = {
  "caba-centro": () => import("./hitos/caba-centro-modelos.js"),
  "puerto-madero": () => import("./hitos/puerto-madero-modelos.js"),
  "caba-norte": () => import("./hitos/caba-norte-modelos.js"),
  "centro-litoral": () => import("./hitos/centro-litoral-modelos.js"),
  "cuyo-noa": () => import("./hitos/cuyo-noa-modelos.js"),
  "patagonia-nea": () => import("./hitos/patagonia-nea-modelos.js"),
  escobar: () => import("./hitos/escobar-modelos.js"),
  aeroparque: () => import("./hitos/aeroparque-modelos.js"),
};
const respiro = () => new Promise((r) => setTimeout(r, 0));

export class HitosVista {
  constructor(scene, compile) {
    this.scene = scene;
    this.compile = compile;
    this.vivos = new Map(); // Hito → { root, cerca, lejos } o { cargando }
    this.t = 0;
  }
  update(dt, world, camera) {
    if (world !== this.world) {
      for (const h of [...this.vivos.keys()]) this.soltar(h);
      this.world = world;
    }
    if ((this.t -= dt) > 0 || !world?.hitos?.length) return;
    this.t = 0.25;
    for (const h of world.hitos) {
      const d = Math.hypot(h.x - camera.position.x, h.z - camera.position.z),
        v = this.vivos.get(h),
        ver = h.ficha.radio;
      if (!v) {
        if (d < ver + 250 && !this.armando) this.armar(h, world);
      } else if (v.root) {
        if (d > ver + 700) this.soltar(h);
        else {
          const cerca = d < (h.ficha.cerca ?? 160) + (v.cerca.visible ? 25 : 0);
          v.root.visible = d < ver;
          v.cerca.visible = cerca;
          v.lejos.visible = !cerca;
        }
      }
    }
  }
  async armar(h, world) {
    // Recién con el suelo de su tesela.
    if (!world.tile(h.x, h.z)) return;
    const v = { cargando: true };
    this.vivos.set(h, v);
    this.armando = true;
    try {
      const pasos = (await MODELOS[h.ficha.zona]()).default[h.ficha.id];
      if (!pasos) throw Error("sin modelo: " + h.ficha.id);
      const base = h.ficha.nivel ?? world.height(h.x, h.z), // nivel: el del agua, en los puentes grandes
        kit = nuevoKit(h, (x, z) => world.height(...h.punto(x, z)) - base);
      let t = performance.now();
      for (const _ of pasos(kit))
        if (performance.now() - t > 3) {
          await respiro();
          t = performance.now();
        }
      const root = new T.Group(),
        cerca = new T.Group(),
        lejos = new T.Group();
      cerca.add(...kit.cerca.mallas(true));
      const m = kit.lejos.mallas(false);
      if (m.length) lejos.add(...m);
      root.name = h.ficha.nombre;
      root.position.set(h.x, base, h.z);
      root.rotation.y = -h.h;
      root.scale.setScalar(h.k);
      root.add(cerca, lejos);
      root.updateMatrixWorld(true);
      for (const o of [root, cerca, lejos]) o.matrixAutoUpdate = false;
      await this.compile?.(root)?.catch?.(() => {});
      if (this.vivos.get(h) !== v || world !== this.world || world.dead) return this.tirar(root);
      Object.assign(v, { root, cerca, lejos, cargando: false });
      root.visible = false;
      this.scene.add(root);
    } catch (e) {
      console.warn("lugar", h.ficha.id, e); // queda anotado: no se reintenta en este mundo
    } finally {
      this.armando = false;
    }
  }
  tirar(root) {
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      if (o.userData.cartel) o.material.map.dispose(), o.material.dispose();
    });
  }
  soltar(h) {
    const v = this.vivos.get(h);
    this.vivos.delete(h);
    if (!v?.root) return;
    this.scene.remove(v.root);
    this.tirar(v.root);
  }
}
