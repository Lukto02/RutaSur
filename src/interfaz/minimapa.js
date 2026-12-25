// El minimapa: agua, verde y calles por importancia, dibujados una vez en un lienzo con el norte arriba y vueltas a dibujar sólo al alejarse o
// cuando llega una tesela. Trazarlas enteras once veces por segundo costaba 10 a 20 ms cada vez: un tirón fijo al
// manejar. Ahora cada cuadro del minimapa es una imagen girada (main.js, mini) y se puede dibujar mucho más seguido.
const SIDE = 1536, // px
  SCALE = 1.25, // px por metro: entran 614 m para cada lado; el minimapa llega a ver 470
  MOVE = 110, // metros que se aleja del centro antes de rehacerlo
  SLICE = 1.5; // ms por llamada
// Apagados: encima van el camino, el destino, la policía y los talleres, que son lo que hay que ver primero.
export const PALETA = { fondo: "#1e2122", borde: "#101213", verde: "#2b4030", agua: "#1f4c68", tierra: "#857358" };
// De la menos a la más importante: [color, ancho en metros].
const CALLES = [
  ["#4a5051", 5], // de servicio, internas, huellas
  ["#6b7273", 7], // de barrio
  ["#a0a6a4", 9], // avenidas y rutas provinciales; ramas de autopista
  ["#dadbd5", 12], // avenidas grandes y rutas nacionales
  ["#ffffff", 14], // autopistas
];
const CLASE = { motorway: 4, trunk: 3, primary: 3, secondary: 2, tertiary: 2, minor: 1 };
/** Qué tan importante es un tramo de calle (world.js), de 0 a 4. */
export function nivel(r) {
  if (r.private || r.pasillo) return 0;
  const n = CLASE[r[5]] ?? 0;
  return r.ramp ? Math.min(n, 2) : n;
}

const trazo = (ctx, ring, x, z) => {
  ring.forEach((p, i) => (i ? ctx.lineTo(p[0] - x, p[1] - z) : ctx.moveTo(p[0] - x, p[1] - z)));
  ctx.closePath();
};

export class Calles {
  constructor(canvas = () => document.createElement("canvas")) {
    [this.front, this.back] = [0, 1].map(() => {
      const c = canvas();
      c.width = c.height = SIDE;
      // En la placa: lienzos.js los pide en la CPU, que para uno que sólo se muestra es más lento.
      return { c, ctx: c.getContext("2d", { willReadFrequently: false }), x: 0, z: 0, sign: null };
    });
    this.job = null;
  }
  /** Lo pone al día alrededor de (x, z), de a ratitos; lo primero que hay, de una vez. */
  update(world, x, z, now = () => performance.now()) {
    let sign = world.x + "/" + world.z;
    for (const [k, t] of world.tiles) sign += "|" + k + ":" + t.roads.length;
    const far = Math.hypot(x - this.front.x, z - this.front.z),
      fresh = this.front.sign === sign && far < MOVE;
    if (!this.job && !fresh) this.job = this.steps(world, x, z, sign);
    // Otro mundo, o se fue de lo dibujado: no se puede mostrar lo viejo.
    const whole = far > 230 || this.front.sign?.split("|")[0] !== sign.split("|")[0];
    if (whole && this.job && (this.back.sign !== sign || Math.hypot(x - this.back.x, z - this.back.z) > 230)) this.job = this.steps(world, x, z, sign);
    const until = now() + SLICE;
    while (this.job && (whole || now() < until)) if (this.job.next().done) this.job = null;
  }
  *steps(world, x, z, sign) {
    const { back } = this,
      { ctx } = back,
      half = SIDE / SCALE / 2;
    Object.assign(back, { x, z, sign });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, SIDE, SIDE);
    ctx.setTransform(SCALE, 0, 0, SCALE, SIDE / 2, SIDE / 2);
    ctx.lineCap = "round";
    // Una tesela trae unos 30 m de la vecina: se pisan y no queda línea en el borde.
    for (const t of world.tiles.values()) {
      ctx.fillStyle = PALETA.verde;
      ctx.beginPath();
      for (const { ring, box } of t.verdes || []) if (!box || (box[0] < x + half && box[1] > x - half && box[2] < z + half && box[3] > z - half)) trazo(ctx, ring, x, z);
      ctx.fill();
      yield;
      ctx.fillStyle = PALETA.agua;
      for (const { rings } of t.terrain?.agua?.polys || []) {
        ctx.beginPath();
        for (const ring of rings) trazo(ctx, ring, x, z);
        ctx.fill("evenodd"); // las islas
      }
      yield;
    }
    const levels = CALLES.map(() => []);
    let n = 0;
    for (const t of world.tiles.values())
      for (const r of t.roads) {
        if (++n % 2000 === 0) yield;
        if (r[6] > x + half || r[7] < x - half || r[8] > z + half || r[9] < z - half) continue;
        levels[nivel(r)].push(r);
      }
    // Primero el borde oscuro de todas y después cada tamaño encima: los cruces quedan limpios.
    for (const edge of [true, false])
      for (const [level, list] of levels.entries())
        for (let k = 0; k < list.length; k += 300) {
          const parte = list.slice(k, k + 300);
          // Las de tierra, aparte: en el campo es lo que separa una ruta de un camino.
          for (const tierra of edge ? [null] : [false, true]) {
            ctx.beginPath();
            for (const r of parte)
              if (tierra === null || !!r.dirt === tierra) {
                ctx.moveTo(r[0] - x, r[1] - z);
                ctx.lineTo(r[2] - x, r[3] - z);
              }
            ctx.strokeStyle = edge ? PALETA.borde : tierra ? PALETA.tierra : CALLES[level][0];
            ctx.lineWidth = CALLES[level][1] + (edge ? 4 : 0);
            ctx.stroke();
          }
          yield;
        }
    [this.front, this.back] = [back, this.front];
  }
  /** Las dibuja en un contexto en metros con el origen en (x, z). */
  draw(ctx, x, z) {
    const s = SIDE / SCALE;
    if (this.front.sign) ctx.drawImage(this.front.c, this.front.x - x - s / 2, this.front.z - z - s / 2, s, s);
  }
}
