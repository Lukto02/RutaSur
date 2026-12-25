// Los autódromos en pantalla: el tablero de la vuelta (#lap) y el auto fantasma. La cuenta está en autodromo.js.
import * as T from "three";
import { Autodromo, tiempo, diferencia } from "./autodromo.js";
import { PRESETS, STOCK } from "../taller/tune.js";
import { clase, oculta, pon } from "../interfaz/ui.js";

// Con qué puesta a punto se hizo una marca.
const puesta = (t) => (!t ? "de fábrica" : (Object.entries(PRESETS).find(([, q]) => Object.keys(STOCK).every((k) => q[k] === t[k]))?.[0] || "a medida").toLowerCase());

// El fantasma: la forma del auto propio en un solo color, transparente. Usa sus mismas geometrías: cuando cambia el
// modelo se rehace.
class Fantasma {
  constructor(scene, car) {
    this.car = car;
    this.grupo = new T.Group();
    this.grupo.visible = false;
    this.grupo.rotation.order = "YXZ";
    this.material = new T.MeshBasicMaterial({ color: 0xd5fa48, transparent: true, opacity: 0.3, depthWrite: false });
    scene.add(this.grupo);
  }
  #armar() {
    this.de = this.car.userData.body;
    this.grupo.clear();
    const p = this.car.position.clone(),
      q = this.car.quaternion.clone(),
      cuerpo = this.de;
    this.car.position.set(0, 0, 0);
    this.car.quaternion.identity();
    this.car.updateMatrixWorld(true);
    // La chapa y las ruedas: sin la patente ni la sombra pintada.
    this.car.traverse((o) => {
      if (!o.isMesh || (o !== cuerpo && !o.castShadow)) return;
      const m = new T.Mesh(o.geometry, this.material);
      m.matrixAutoUpdate = false;
      m.matrix.copy(o.matrixWorld);
      this.grupo.add(m);
    });
    this.car.position.copy(p);
    this.car.quaternion.copy(q);
    this.car.updateMatrixWorld(true);
  }
  mostrar(g, piso) {
    this.grupo.visible = !!g && !!this.car.userData.body;
    if (!this.grupo.visible) return;
    if (this.de !== this.car.userData.body) this.#armar();
    const s = Math.sin(g.h),
      c = Math.cos(g.h),
      alto = (f, l) => piso(g.x + s * f + c * l, g.z - c * f + s * l);
    this.grupo.position.set(g.x, alto(0, 0) + 0.025, g.z);
    this.grupo.rotation.set(Math.atan((alto(1.3, 0) - alto(-1.3, 0)) / 2.6), -g.h, Math.atan((alto(0, 0.7) - alto(0, -0.7)) / 1.4));
    // Encimado con el propio casi no se ve, para no tapar.
    const d = Math.hypot(g.x - this.car.position.x, g.z - this.car.position.z);
    this.material.opacity = 0.04 + 0.28 * Math.min(1, Math.max(0, (d - 1.5) / 5));
  }
}

export class Autodromos {
  constructor({ scene, car, say, storage = globalThis.localStorage }) {
    this.crono = new Autodromo({ storage });
    this.fantasma = new Fantasma(scene, car);
    this.say = say;
  }
  /** Cada cuadro, después de mover el auto. piso(x, z): el terreno. */
  tick(dt, p, world, piso, ver = true, rally = null) {
    for (const q of world.pistas || []) this.crono.sumar(q.datos);
    this.crono.tick(dt, { p, world, say: this.say });
    this.fantasma.mostrar(ver ? rally?.ghost || this.crono.ghost : null, piso); // el mismo para los tramos de rally
  }
  /** El tablero: 11 veces por segundo alcanza. */
  hud() {
    const h = this.crono.hud;
    oculta("lap", !h?.circuito);
    if (!h?.circuito) return;
    const mal = h.estado === "anulada",
      dif = !mal && h.diferencia !== null;
    pon("lapName", h.circuito);
    pon("lapTime", h.estado === "salida" ? "Cruzá la meta" : tiempo(h.tiempo, 1));
    clase("lap", "mal", mal);
    pon("lapDelta", mal ? "Anulada: " + h.motivo : dif ? diferencia(h.diferencia) : "");
    clase("lapDelta", "gana", dif && h.diferencia < 0);
    clase("lapDelta", "pierde", dif && h.diferencia >= 0);
    pon("lapSplits", h.parciales.map((q, n) => `P${n + 1} ${tiempo(q.t, 1)}${q.diferencia === null ? "" : " " + diferencia(q.diferencia)}`).join(" · "));
    pon("lapBest", h.mejor ? `Mejor ${tiempo(h.mejor)} · ${puesta(h.puesta)}` : "Sin marca con este auto");
    pon("lapLast", h.ultima ? `Última ${tiempo(h.ultima.t)}${h.ultima.mal ? " · anulada" : ""}` : "");
  }
}

/** Las pistas en el minimapa (main.js, mini): los mosaicos traen las calles, pero no el trazado. */
export function trazarPistas(ctx, world, x, z) {
  for (const [borde, ancho] of [["#0c0d0e", 6], ["#f4f3ee", 0]])
    for (const q of world.pistas || []) {
      if (Math.hypot(q.x - x, q.z - z) > 2300) continue;
      for (const p of q.pistas) {
        ctx.beginPath();
        p.cortes.forEach((c, k) => (k % 4 && k < p.cortes.length - 1 ? null : k ? ctx.lineTo(c.x - x, c.z - z) : ctx.moveTo(c.x - x, c.z - z)));
        ctx.strokeStyle = borde;
        ctx.lineWidth = (p.tipo === "pista" ? 13 : 8) + ancho;
        ctx.stroke();
      }
    }
}
