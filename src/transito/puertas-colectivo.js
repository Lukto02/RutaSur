// Las puertas del colectivo abiertas en la parada (colectivos.js, `c.puertas`). El modelo es una malla sola: con la chapa de cada puerta, recortada
// (puerta-patrulla.js `recorte`), se arman las hojas, que pliegan de a dos paneles contra el marco; abajo queda el vano, con los escalones, el
// pasamanos y la luz del salón pintados. Sólo los que tienen las puertas abiertas cerca de la cámara; si no hay ninguno no se dibuja nada.
import * as T from "three";
import { recorte } from "../policia/puerta-patrulla.js";

// Vanos del O 405 (m, con la trompa a -z y del lado derecho): adelante, junto al chofer, y la del medio, por donde se baja.
// Los otros traen los suyos (`model.vanos`, urbanos.js).
export const VANOS = [
  { z0: -5.16, z1: -4.24, y0: 0.2, y1: 2.66 },
  { z0: 0.5, z1: 1.83, y0: 0.34, y1: 2.38 },
];
const LUGARES = 3,
  LEJOS = 55;

/**
 * Las hojas de un vano: dos, cada una de dos paneles. Devuelve por panel { z0, z1, base, signo, libre } (base: el marco; libre: es el de la punta).
 * `pliega(P, k)`: dónde queda el panel con la puerta abierta k (0 a 1): { x, z, giro } de su borde del lado del marco.
 */
export function hojas({ z0, z1 }) {
  const a = (z1 - z0) / 4;
  return [
    { z0, z1: z0 + a, base: z0, signo: 1, a, libre: false },
    { z0: z0 + a, z1: z0 + 2 * a, base: z0, signo: 1, a, libre: true },
    { z0: z0 + 2 * a, z1: z0 + 3 * a, base: z1, signo: -1, a, libre: true },
    { z0: z0 + 3 * a, z1, base: z1, signo: -1, a, libre: false },
  ];
}
export function pliega(P, k) {
  // Suave al arrancar y al llegar; cerrada, los dos paneles en línea; abierta, uno contra el otro, asomando 30 cm.
  const g = k * k * (3 - 2 * k) * 1.38,
    punta = { x: Math.sin(g) * P.a, z: P.base + P.signo * Math.cos(g) * P.a };
  // El primero gira en el marco; el otro, en la punta del primero, para el otro lado (la suya vuelve al plano de la chapa).
  return P.libre ? { ...punta, giro: -P.signo * g } : { x: 0, z: P.base, giro: P.signo * g };
}

// Lo que se ve por el vano: escalones con el filo amarillo, el piso, los asientos de enfrente, las ventanillas y el pasamanos.
function salon(medio) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const g = c.getContext("2d"),
    caja = (color, x, y, w, h) => ((g.fillStyle = color), g.fillRect(x, y, w, h));
  const f = g.createLinearGradient(0, 0, 0, 256);
  f.addColorStop(0, "#8d8f8c");
  f.addColorStop(0.12, "#5b5e5e");
  f.addColorStop(0.7, "#33373a");
  f.addColorStop(1, "#1c1f21");
  g.fillStyle = f;
  g.fillRect(0, 0, 128, 256);
  caja("#e9ead9", 0, 6, 128, 5); // el tubo de luz del cielorraso
  caja("#6d8794", 6, 40, 52, 62); // las ventanillas de enfrente
  caja("#6d8794", 66, 40, 56, 62);
  caja("#2b4a63", 8, 104, 34, 50); // respaldos
  caja("#2b4a63", 76, 104, 34, 50);
  caja("#223a4e", 8, 146, 38, 22);
  caja("#223a4e", 76, 146, 38, 22);
  const pasos = medio ? [[178, 24], [206, 24], [234, 22]] : [[186, 34], [222, 34]];
  for (const [y, h] of pasos) {
    caja("#3d4144", 0, y, 128, h);
    caja("#24282a", 0, y + h * 0.55, 128, h * 0.45);
    caja("#d6b01f", 0, y, 128, 3);
  }
  caja("#d9a916", medio ? 61 : 100, 20, 5, 175); // el pasamanos
  if (!medio) caja("#1a1c1e", 0, 120, 26, 70), caja("#c9ccc8", 4, 128, 16, 22); // la máquina de la tarjeta
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

export class Puertas {
  constructor(root) {
    this.root = root;
    this.juegos = new Map(); // el grupo de fleet.js (una carrocería) → sus hojas y sus vanos
    this.m = new T.Matrix4();
    this.r = new T.Matrix4();
    this.color = new T.Color();
  }
  arma(g) {
    if (this.juegos.has(g)) return this.juegos.get(g);
    const geo = g.mesh.geometry,
      costado = ([a, b, c]) => {
        const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
          ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
          nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        return nx > 0.5 * Math.hypot(nx, ny, nz);
      },
      L = { n: 0, hay: false, paneles: [], vanos: [] },
      pone = (malla) => {
        malla.frustumCulled = false;
        malla.visible = false;
        malla.count = 0;
        malla.name = "puerta del colectivo";
        this.root.add(malla);
        return malla;
      };
    for (const [n, V] of (g.model.vanos || VANOS).entries()) {
      let x = 0;
      for (const P of hojas(V)) {
        const chapa = recorte(geo, [[0, 1, 0.9], [1, 1, V.y0], [1, -1, V.y1], [2, 1, P.z0], [2, -1, P.z1]], [0, 0, 0], costado);
        if (!chapa) continue;
        chapa.computeBoundingBox();
        x = Math.max(x, chapa.boundingBox.max.x);
        // El borde del lado del marco, en el origen: ahí gira.
        const eje = P.libre ? P.base + P.signo * P.a : P.base;
        chapa.translate(-chapa.boundingBox.max.x, 0, -eje);
        for (const [k, v] of [["brake", [0, 0, 0, 1]], ["dent", [0, 0, 0, 0]]]) if (geo.attributes[k]) chapa.setAttribute(k, new T.InstancedBufferAttribute(Float32Array.from({ length: 4 * LUGARES }, (_, i) => v[i % 4]), 4));
        const malla = pone(new T.InstancedMesh(chapa, g.mesh.material, LUGARES)),
          // Por dentro, chapa gris: plegada se ve el revés.
          q = new T.BufferGeometry();
        q.setAttribute("position", chapa.attributes.position);
        q.setAttribute("normal", chapa.attributes.normal);
        malla.setColorAt(0, this.color.setRGB(1, 1, 1));
        malla.castShadow = malla.receiveShadow = true;
        L.paneles.push({ P, malla, x: chapa.boundingBox ? x : 0, forro: pone(new T.InstancedMesh(q, (this.forro ||= new T.MeshLambertMaterial({ color: 0x6a6f72, side: T.BackSide })), LUGARES)) });
      }
      if (!x) continue;
      const vano = new T.PlaneGeometry(V.z1 - V.z0, V.y1 - V.y0).rotateY(Math.PI / 2).translate(x, (V.y0 + V.y1) / 2, (V.z0 + V.z1) / 2),
        material = new T.MeshBasicMaterial({ map: salon(n === 1), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -10 });
      L.vanos.push(pone(new T.InstancedMesh(vano, material, LUGARES)));
    }
    this.juegos.set(g, L);
    return L;
  }
  /** Después de city.draw. cars: los del tránsito; ojo: { x, z } de la cámara; noche: 0 a 1 (de noche, el salón prendido se ve más). */
  update(cars, ojo, noche = 0) {
    let total = 0;
    for (const L of this.juegos.values()) L.n = 0;
    for (const c of cars) {
      if (c.kind !== "bus" || !(c.puertas > 0.004) || total >= LUGARES || !c.slot?.g?.model || Math.abs(c.x - ojo.x) > LEJOS || Math.abs(c.z - ojo.z) > LEJOS) continue;
      const g = c.slot.g,
        L = this.arma(g),
        n = L.n++;
      total++;
      g.mesh.getMatrixAt(c.slot.i, this.m);
      g.mesh.getColorAt(c.slot.i, this.color);
      for (const { P, malla, x, forro } of L.paneles) {
        const q = pliega(P, c.puertas);
        this.r.makeRotationY(q.giro).setPosition(x + 0.012 + q.x, 0, q.z);
        this.r.premultiply(this.m);
        malla.setMatrixAt(n, this.r);
        forro.setMatrixAt(n, this.r);
        malla.setColorAt(n, this.color);
      }
      for (const v of L.vanos) v.setMatrixAt(n, this.m);
    }
    const luz = 0.55 + 0.75 * noche;
    for (const L of this.juegos.values()) {
      if (!L.n && !L.hay) continue;
      L.hay = L.n > 0;
      for (const m of [...L.paneles.flatMap((p) => [p.malla, p.forro]), ...L.vanos]) {
        m.count = L.n;
        m.visible = L.hay;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
      for (const v of L.vanos) v.material.color.setScalar(luz);
    }
  }
}
