// El clima regional en marcha: cada tanto mira dónde está el auto, qué mes y qué hora es, se lo cuenta a weather.js y pone lo que se
// ve (clima-vista.js) y lo que se siente. main.js lo llama desde pocos lugares; ver README, "Clima por región".
import * as T from "three";
import { climaUniforms, Neblina, neblina, Nevada, Volado } from "./clima-vista.js";
import { calorDe, cargarClima, climaEn, hayTabla } from "./clima-regional.js";
import { BANDA, mesActual } from "../terreno/geologia.js";
import { nieveUniforms, ponerNieve } from "../terreno/roca.js";
import { hojarasca } from "../vegetacion/especies.js";

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  smooth = (a, b, x) => ((x = clamp((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x));

/**
 * Lo que empuja el viento a un auto [x, z] en newtons: la diferencia con la resistencia del aire quieto, que ya está en rigid.js. De
 * costado un auto ofrece el triple. Con tope de 0,45 m/s²: se nota en el volante y se corrige con un toque. Parado, nada.
 */
export function empuje(p, [wx, wz], m, cda = 0.7) {
  const v = Math.hypot(p.vx, p.vz),
    ux = Math.sin(p.h),
    uz = -Math.cos(p.h),
    fuerza = (vx, vz) => {
      const a = vx * ux + vz * uz,
        l = -vx * uz + vz * ux,
        q = 0.6 * Math.hypot(vx, vz);
      return [q * a * cda, q * l * cda * 3];
    },
    [a1, l1] = fuerza(wx - p.vx, wz - p.vz),
    [a0, l0] = fuerza(-p.vx, -p.vz),
    k = smooth(4, 14, v),
    a = clamp(a1 - a0, -0.45 * m, 0.45 * m) * k,
    l = clamp(l1 - l0, -0.45 * m, 0.45 * m) * k;
  return [a * ux - l * uz, a * uz + l * ux];
}

// Con nieve en el piso: el asfalto queda en ~0,5 (nieve pisada con gomas comunes da 0,2 a 0,3; así frena largo pero se maneja).
const nevadas = new Map();
/** Las superficies de las cuatro ruedas (surface.js) con `k` de nieve encima (0 a 1). */
export function conNieve(s, k) {
  const n = Math.round(clamp(k, 0, 1) * 10);
  if (!n) return s;
  return s.map((o) => {
    const id = o.name + n;
    let q = nevadas.get(id);
    if (!q) {
      const t = n / 10,
        mu = o.dirt ? 0.78 : 0.56;
      nevadas.set(id, (q = { ...o, mu: o.mu * (1 - t * (1 - mu)), wetMu: o.wetMu + (1 - o.wetMu) * t, b: o.b * (1 - 0.25 * t), crr: o.crr * (1 + 0.6 * t), dust: o.dust * (1 - t) }));
    }
    return q;
  });
}

const TIERRA = new T.Color(0x9c8a6c);
// Dónde se levanta bruma del suelo a la madrugada, por bioma (biomes.js).
const HUMEDOS = { delta: 1, ibera: 1, chacoHumedo: 0.85, campos: 0.85, selva: 0.8, pampa: 0.75, costa: 0.5, yungas: 0.6, bosque: 0.6, espinal: 0.4 };
export class Clima {
  /** suelo(world, x, z): altura del piso. */
  constructor(scene, weather) {
    this.weather = weather;
    this.volado = new Volado(scene);
    this.nevada = new Nevada(scene);
    this.baja = new Neblina(scene);
    this.cada = 0;
    this.aire = null;
    this.calor = 0;
    this.tierra = [0.42, 0.34, 0.24];
    this.color = new T.Color();
    this.viento = null; // el p.push que puso esto (rigid.js)
    cargarClima().then(() => (this.cada = 0));
  }
  /** Lo habitual acá y ahora. */
  mira(world, x, z, hora) {
    const [lat, lon] = world.ll(x, z);
    this.lat = lat;
    this.alto = world.height(x, z);
    this.aire = climaEn(lat, lon, this.alto, mesActual(), hora);
    this.weather.region(this.aire, lat, lon);
    const t = world.tile(x, z);
    this.bioma = t?.biome?.tierra ?? this.bioma;
    // En la estepa pelada no hay de dónde.
    // Cada zona de ~10 km y cada mes tienen su azar: una mañana sí y otra no.
    this.humedo = HUMEDOS[t?.biome?.id] || 0;
    this.azar = (((Math.sin(Math.round(lat * 10) * 12.9 + Math.round(lon * 10) * 78.2 + mesActual() * 37.7) * 43758.5) % 1) + 1) % 1;
    this.hojas = t?.treeCells?.length ? hojarasca(mesActual() + 0.5, lat) : 0;
  }
  /** Terminó un viaje: el tiempo que toque en ese lugar, sin transición (todavía está el cartel). */
  llegar(world, x, z, hora) {
    this.mira(world, x, z, hora);
    this.tinte(1);
    this.weather.llegar();
    this.linea = null;
  }
  /** Eligieron otro mes: la nieve de la montaña y lo que puede venir. */
  mes(world, x, z, hora) {
    if (!world) return;
    this.nieveDelMes(world);
    this.mira(world, x, z, hora);
    // Que no siga nevando en enero.
    if (this.weather.auto && !(this.weather.pesos?.[this.weather.id] > 0)) this.weather.left = 0;
  }
  nieveDelMes(world) {
    const o = nieveUniforms.rocaO.value,
      [x, , z] = o.toArray(),
      [lat] = world.ll(0, 0);
    ponerNieve(lat, x, z);
    this.linea = nieveUniforms.nieveL.value;
  }
  tinte(k) {
    const c = this.color.setHex(this.bioma ?? 0x9c8a6c).lerp(TIERRA, 0.45),
      v = [c.r, c.g, c.b].map((x) => x * 1.35);
    this.tierra = this.tierra.map((x, i) => x + (v[i] - x) * k);
  }
  /** Un relámpago de la tormenta que se ve en el horizonte. */
  relampago() {
    climaUniforms.rayo.value = 1;
    climaUniforms.tormentaN.value = (climaUniforms.tormentaN.value + 1) % 997;
  }
  /** En cada cuadro. libre: false con el clima clavado en la dirección (capturas): sin nada que dependa del lugar. */
  cuadro(dt, { world, p, camera, light, hora, detalle = 1, techo = false, alto = 1080, vel, libre = true }) {
    const w = this.weather,
      s = w.state,
      u = climaUniforms;
    if ((this.cada -= dt) <= 0) {
      this.cada = 1.5;
      this.mira(world, p.x, p.z, hora);
      this.tinte(0.35);
    }
    const f = w.frente;
    if (f) {
      const a = (f.rumbo * Math.PI) / 180;
      // Encima del auto ya no hay nada que mirar en el horizonte: manda el cielo cerrado.
      u.tormenta.value.set(Math.sin(a), -Math.cos(a), smooth(40, 34, f.d) * smooth(5, 8, f.d) * (1 - s.fog) * (1 - 0.8 * s.polvo), f.d);
    } else u.tormenta.value.z = 0;
    u.rayo.value = Math.max(0, u.rayo.value - dt * 3.2);
    const calor = techo || !this.aire || !libre ? 0 : calorDe(this.aire.temp + 4 * (1 - s.cloud), light.dir.y, { cloud: s.cloud, wet: w.wet, viento: s.viento, fog: s.fog, polvo: s.polvo });
    this.calor += (calor - this.calor) * Math.min(1, dt / 3);
    u.pisoClima.value.set(this.calor < 0.02 ? 0 : this.calor, w.manto < 0.02 ? 0 : w.manto);
    u.pisoCielo.value.setRGB(...light.sky.horizon);
    // Nevando, la línea de nieve del mes baja hasta el auto y después vuelve.
    this.linea ??= nieveUniforms.nieveL.value;
    const arriba = this.alto + 1.5 * BANDA,
      m = w.manto;
    nieveUniforms.nieveL.value = m < 0.02 ? this.linea : Math.min(this.linea, m < 0.2 ? this.linea + (arriba - this.linea) * (m / 0.2) : arriba - 3 * BANDA * smooth(0.2, 0.9, m));
    const soplo = (this.soplo = w.soplo());
    u.soplo.value = s.viento;
    const luz = light.fog,
      c = this.color.setRGB(...this.tierra),
      dia = (0.35 + 0.65 * light.day) * (1 - light.night) * (1 - 0.5 * s.cloud);
    c.setRGB(c.r * dia * 1.1 + luz.r * 0.25, c.g * dia * 1.1 + luz.g * 0.25, c.b * dia * 1.1 + luz.b * 0.25);
    // Con el piso mojado o nevado no se levanta tierra.
    const suelta = 1 - Math.min(1, 1.5 * Math.max(w.wet, w.manto));
    this.volado.update(dt, camera, { soplo, viento: techo ? 0 : s.viento * suelta, polvo: techo ? 0 : s.polvo * suelta, suelo: (x, z) => world.height(x, z), color: c, detalle, hojas: techo ? 0 : (this.hojas || 0) * suelta });
    this.baja.update(dt, camera, techo ? 0 : neblina(hora, this.humedo || 0, s.viento, this.azar || 0) * (1 - s.fog) * (1 - Math.min(1, s.rain || 0)), { soplo, suelo: (x, z) => world.height(x, z), light, detalle });
    this.nevada.update(dt, camera, techo ? 0 : w.nevando || 0, soplo, vel, light, alto, detalle);
  }
  /** Antes de la física: el viento en p.push (rigid.js), si no lo está usando el agua o la grúa. */
  empuja(p) {
    if (p.push && p.push !== this.viento) return;
    if (this.weather.state.viento < 0.15 || p.mojado) return void (p.push = this.viento = null);
    const [x, z] = empuje(p, this.weather.soplo(), p.spec?.m || 1100, p.spec?.cda);
    p.push = this.viento = [x, 0, z];
  }
  piso(s) {
    return this.weather.manto > 0.05 ? conNieve(s, this.weather.manto) : s;
  }
  /** Con agua, viento o tormenta encima refresca. */
  get temp() {
    const s = this.weather.state;
    return this.aire.temp - 6 * s.storm - 2.5 * Math.min(1, s.rain) - 2 * s.nieve + 2 * (this.weather.zonda ? s.polvo : 0);
  }
  get texto() {
    return this.weather.nombre + (hayTabla() && this.aire ? ` · ${Math.round(this.temp)}°` : "");
  }
}
