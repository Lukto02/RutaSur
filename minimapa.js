// Las calles del minimapa, dibujadas una vez en un lienzo con el norte arriba y vueltas a dibujar sólo al alejarse o
// cuando llega una tesela. Trazarlas enteras once veces por segundo costaba 10 a 20 ms cada vez: un tirón fijo al
// manejar. Ahora cada cuadro del minimapa es una imagen girada (main.js, mini) y se puede dibujar mucho más seguido.
const SIDE = 1536, // px
  SCALE = 1.25, // px por metro: entran 614 m para cada lado; el minimapa llega a ver 470
  MOVE = 110, // metros que se aleja del centro antes de rehacerlo
  SLICE = 1.5; // ms por llamada
const INK = "#0c0d0e",
  FILL = ["#565c5e", "#8d9493", "#cfd1cc"],
  WIDE = [7, 10, 14];
const wide = (w) => (w >= 13 ? 2 : w >= 9.5 ? 1 : 0);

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
    const levels = [[], [], []];
    let n = 0;
    for (const t of world.tiles.values())
      for (const r of t.roads) {
        if (++n % 2000 === 0) yield;
        if (r[6] > x + half || r[7] < x - half || r[8] > z + half || r[9] < z - half) continue;
        levels[wide(r[4])].push(r);
      }
    // Primero el borde oscuro de todas y después cada tamaño encima: los cruces quedan limpios.
    for (const edge of [true, false])
      for (const [level, list] of levels.entries())
        for (let k = 0; k < list.length; k += 300) {
          ctx.beginPath();
          for (const r of list.slice(k, k + 300)) {
            ctx.moveTo(r[0] - x, r[1] - z);
            ctx.lineTo(r[2] - x, r[3] - z);
          }
          ctx.strokeStyle = edge ? INK : FILL[level];
          ctx.lineWidth = WIDE[level] + (edge ? 5 : 0);
          ctx.stroke();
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
