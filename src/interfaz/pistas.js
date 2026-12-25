// Lo que el juego tiene y no se ve: una línea, una sola vez en la vida y cuando viene al caso (el taller, al pasar cerca de uno; las balizas,
// parado). De a una, separadas, y nunca mientras te persiguen, corrés o vas rápido. En main.js, showHud la llama 11 veces por segundo.
const CADA = 75, // segundos de manejo entre una y otra
  PRIMERA = 40; // y antes de la primera

// si(c): si viene al caso; ya(c): el que juega ya lo encontró solo; texto: con el teclado y, si se puede, con el joystick.
export const PISTAS = [
  { id: "camara", si: () => true, ya: (c) => c.cambioCamara, texto: ["Cámara · Con C pasás adentro del auto, atrás o arriba", "Cámara · Con Y pasás adentro del auto, atrás o arriba"] },
  { id: "taller", si: (c) => c.taller < 700, ya: (c) => c.enTaller, texto: ["Hay un taller cerca · Es la T del mapa: ahí se prepara el auto"] },
  { id: "balizas", si: (c) => c.parado > 5, ya: (c) => c.balizas, texto: ["Balizas · Se prenden y se apagan con U", null] },
  { id: "picadas", si: (c) => c.noche && c.anduvo > 90, ya: (c) => c.corrio, texto: ["Picadas · Parate al lado de otro en un semáforo y acelerá en vacío"] },
  { id: "caja", si: (c) => c.anduvo > 240, ya: (c) => c.caja !== "automatica", texto: ["Caja manual · Se elige en Ajustes, Manejo"] },
  { id: "conductores", si: (c) => c.anduvo > 420, ya: (c) => c.conductores !== "argentinos", texto: ["¿Mucho apurado suelto? · En Ajustes, Manejo, los conductores pueden ser prolijos"] },
  { id: "viajes", si: (c) => c.anduvo > 600, ya: (c) => c.viaje, texto: ["Viajes · En el menú hay recorridos por todo el país, con sus paradas"] },
];

export class Pistas {
  constructor(vistas = [], guardar = () => {}) {
    this.vistas = new Set(vistas);
    this.guardar = guardar;
    this.anduvo = 0;
    this.parado = 0;
    this.falta = PRIMERA;
  }
  /** c: { v (m/s), tranquilo, mando, y lo que miran las pistas }. Devuelve el texto de la que toca, o null. */
  tick(dt, c) {
    if (this.vistas.size >= PISTAS.length) return null;
    if (c.v > 2) (this.anduvo += dt), (this.falta -= dt), (this.parado = 0);
    else this.parado += dt;
    let sale = null;
    for (const p of PISTAS) {
      if (this.vistas.has(p.id)) continue;
      const q = { ...c, anduvo: this.anduvo, parado: this.anduvo > 0 ? this.parado : 0 };
      if (p.ya(q)) this.vio(p.id);
      else if (!sale && this.falta <= 0 && c.tranquilo && c.v < 25 && p.si(q)) {
        const t = c.mando && p.texto.length > 1 ? p.texto[1] : p.texto[0];
        if (t) (sale = t), this.vio(p.id), (this.falta = CADA);
      }
    }
    return sale;
  }
  vio(id) {
    this.vistas.add(id);
    this.guardar([...this.vistas]);
  }
}
