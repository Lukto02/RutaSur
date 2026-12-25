// Lo que se agrega con el juego andando (celdas del barrio y de casas, matas de campo.js) se muestra
// cuando su shader ya está compilado. Un material que aparecía por primera vez manejando se compilaba al
// dibujarlo: los yuyos (barrio.js) y las matas (campo.js) eran un cuadro de más de 400 ms cada uno (README, tanda 11).
//
// `compile` es renderer.compileAsync (main.js). La malla espera con las capas en cero y no con `visible`,
// que ya la manejan World.cull, parkedLod y el barrio: cada uno la pisaba en el cuadro siguiente.

import { soltar } from "./soltar.js";

// Lo que cambia el programa de un mismo material según la malla (three, WebGLPrograms.getParameters).
export function variant(mesh) {
  const a = mesh.geometry?.attributes || {};
  return [
    mesh.isInstancedMesh ? "i" : "",
    mesh.instanceColor ? "c" : "",
    a.color ? "v" + a.color.itemSize : "",
    a.uv ? "u" : "",
    a.uv1 ? "w" : "",
    a.normal ? "n" : "",
    a.tangent ? "t" : "",
  ].join("");
}
// Los programas del mapa de sombras: compileAsync sólo prepara el material de la malla, y el de su sombra se compilaba al
// dibujar la primera (casi 500 ms). Una malla sustituta por variante, con el material de sombra que le toca (el propio
// o uno como el que arma three en getDepthMaterial), para compilarla junto con el resto. `make`: () => MeshDepthMaterial.
const OTHER = { 0: 1, 1: 0, 2: 2 }; // three dibuja en la sombra la cara de atrás
export class Shadows {
  seen = new Set();
  // `luces`: con qué luces se compila (día, noche, perfil). Cambian la clave: sin esto, la segunda pasada no preparaba ninguna sombra.
  proxies(root, make, luces = "") {
    const out = [];
    root.traverse((o) => {
      if (!o.isMesh || !o.castShadow || !o.material) return;
      for (const m of [].concat(o.material)) {
        const cut = m.alphaTest > 0 && (m.map || m.alphaMap),
          own = o.customDepthMaterial,
          key = [luces, variant(o), own?.uuid, m.side, m.shadowSide, m.alphaTest > 0, m.map && (m.map.channel || 0) + m.map.colorSpace, !!m.alphaMap, !!cut].join();
        if (this.seen.has(key)) continue;
        this.seen.add(key);
        const d = own || make();
        d.side = m.shadowSide ?? OTHER[m.side];
        d.alphaTest = m.alphaTest;
        d.map = m.map || null;
        d.alphaMap = m.alphaMap || null;
        // Hereda todo de la malla (instancias, geometría) menos el material: clonarla copiaría las instancias.
        out.push(Object.create(o, { material: { value: d } }));
      }
    });
    return out;
  }
}
/** La escena como la ve el mapa de sombras de three: las mismas luces, sin niebla ni entorno (WebGLRenderer, _emptyScene). */
export const sinNiebla = (scene) => ({ isScene: true, fog: null, environment: null, background: null, overrideMaterial: null, traverseVisible: (f) => scene.traverseVisible(f) });
// compileAsync mira sólo el último programa de cada material: si lo usan mallas de dos variantes (con y sin
// instancias), la otra quedaba a medio compilar y trababa el cuadro en que se dibujaba. Se esperan todos.
// Y se les piden ya los uniforms (con el servidor de desarrollo, además el registro de errores): three lo hace en el
// primer dibujo de cada uno, y al llegar eran 46 programas y 0,7 s en el mismo cuadro. Acá van de a `slice` ms.
export async function allReady(programs, { wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), limit = 15000, slice = 8 } = {}) {
  const left = new Set(programs);
  let until = performance.now() + slice;
  for (let t = 0; left.size && t < limit; t += 15) {
    for (const p of left)
      if (p.isReady()) {
        left.delete(p);
        if (p.program) p.getUniforms?.();
        if (performance.now() > until) {
          await task();
          until = performance.now() + slice;
        }
      }
    if (left.size) await wait(15);
  }
  return left.size;
}
/**
 * Una malla por programa de `root`: las demás dan lo mismo. compileAsync prepara el material de cada malla (arma sus
 * parámetros y su clave aunque el programa exista), y una tesela tiene unas 900 mallas y 60 materiales.
 */
export function distinct(root) {
  const seen = new Map(),
    out = [];
  root.traverse((o) => {
    for (const m of [].concat(o.material || [])) {
      if (!seen.has(m)) seen.set(m, new Set());
      const key = [variant(o), o.castShadow, o.customDepthMaterial?.uuid].join();
      if (seen.get(m).has(key)) continue;
      seen.get(m).add(key);
      if (out.at(-1) !== o) out.push(o);
    }
  });
  return out;
}
/** Las texturas de los materiales de `root` que todavía no se subieron a la placa (`sent`: las ya vistas). */
export function newTextures(root, sent) {
  const out = [];
  root.traverse((o) => {
    for (const m of [].concat(o.material || []))
      for (const k of ["map", "alphaMap", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap", "bumpMap"]) {
        const t = m[k];
        // Sin versión no hay nada que subir (todavía no cargó la imagen).
        if (!t?.isTexture || t.isRenderTargetTexture || !t.version || sent.get(t) === t.version) continue;
        sent.set(t, t.version);
        out.push(t);
      }
  });
  // Las de los shaders propios (el cielo).
  root.traverse((o) => {
    for (const m of [].concat(o.material || []))
      for (const { value: t } of Object.values(m.uniforms || {}))
        if (t?.isTexture && !t.isRenderTargetTexture && t.version && t.image && sent.get(t) !== t.version) {
          sent.set(t, t.version);
          out.push(t);
        }
  });
  return out;
}
/** Por acá pasa todo lo que se agrega a la escena: es donde se avisa que sus arreglos se suelten al subirlos (soltar.js). */
export class Gate {
  // material → Map(variante → true si está listo, o la promesa que lo compila)
  known = new WeakMap();
  pending = new Set();
  ocultas = new WeakSet();
  states(mesh) {
    // La sombra tiene su programa (Shadows): la malla "gente sombra" comparte material y variante con la que se ve, y sin esto su
    // material de sombra se compilaba al dibujarla.
    const key = variant(mesh) + (mesh.castShadow ? "s" + (mesh.customDepthMaterial?.uuid || "") : "");
    return [].concat(mesh.material || []).map((m) => {
      if (!this.known.has(m)) this.known.set(m, new Map());
      return [this.known.get(m), key];
    });
  }
  // Ya compilado por otro lado (la tesela entera, en World.stream).
  mark(root, suelta = true) {
    if (suelta) soltar(root);
    root.traverse((o) => {
      if (o.material) for (const [map, key] of this.states(o)) map.set(key, true);
    });
  }
  // Esconde lo que todavía no tiene programa, lo compila y lo muestra. Si falla se muestra igual
  // (three lo compila al dibujar, como antes).
  hold(roots, compile, suelta = true) {
    if (suelta) roots.forEach(soltar);
    if (!compile) return;
    const fresh = [],
      waiting = [];
    for (const root of roots)
      root?.traverse((o) => {
        if (!o.material) return;
        const states = this.states(o);
        if (states.every(([map, key]) => map.get(key) === true)) return;
        waiting.push([o, states]);
        if (states.some(([map, key]) => !map.has(key))) fresh.push([o, states]);
        // Una por variante: la siguiente igual espera la misma compilación.
        for (const [map, key] of states) if (!map.has(key)) map.set(key, null);
      });
    if (!waiting.length) return;
    if (fresh.length) {
      // compile sólo recorre el objeto: alcanza con algo que se recorra como un grupo.
      const batch = { traverse: (f) => fresh.forEach(([o]) => f(o)), traverseVisible() {} };
      const job = Promise.resolve()
        .then(() => compile(batch))
        .catch(() => {})
        .then(() => {
          for (const [, states] of fresh) for (const [map, key] of states) map.set(key, true);
          this.pending.delete(job);
        });
      for (const [, states] of fresh) for (const [map, key] of states) if (map.get(key) === null) map.set(key, job);
      this.pending.add(job);
    }
    for (const [o, states] of waiting) {
      // Ya escondida por otro aviso: con un segundo, las capas "de antes" eran cero y no aparecía nunca más.
      if (this.ocultas.has(o)) continue;
      this.ocultas.add(o);
      const mask = o.layers.mask;
      o.layers.mask = 0;
      Promise.all(states.map(([map, key]) => map.get(key))).then(() => {
        this.ocultas.delete(o);
        o.layers.mask = mask;
      });
    }
  }
  // Al viajar: nada queda escondido cuando se saca el cartel de carga. `last`: lo que además tiene que estar
  // hecho para entonces (World: las texturas en la placa).
  last = null;
  async settled() {
    while (this.pending.size) await Promise.all(this.pending);
    await this.last?.();
  }
}

// Lo que otro módulo agrega a la escena por su cuenta con el juego andando: el relieve lejano (horizon.js) y las
// fotos de fachada (panorama.js) aparecen segundos después de viajar y sus dos shaders se compilaban al dibujar el
// primero, 0,5 a 0,9 s con el auto en marcha. Espera el primero de cada clase; si ya hay otro vivo igual, el programa
// existe y se muestra al momento (una foto recalibrada reemplaza a la anterior sin parpadear).
const MAPAS = ["map", "alphaMap", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap", "bumpMap", "envMap", "lightMap"];
// Lo que decide el programa de un material en una malla. De menos es un tirón (se dibuja sin compilar); de más, una espera de unos cuadros.
const clase = (m, o) =>
  [
    m.type,
    variant(o),
    MAPAS.map((k) => (m[k] ? 1 : 0)).join(""),
    m.side,
    m.fog,
    m.vertexColors,
    m.alphaTest > 0,
    m.flatShading,
    m.transparent,
    o.castShadow && (o.customDepthMaterial?.customProgramCacheKey() ?? "s"),
    m.defines ? JSON.stringify(m.defines) : "",
    m.isShaderMaterial ? m.vertexShader.length + "/" + m.fragmentShader.length + m.name : "",
    m.customProgramCacheKey(),
  ].join();
export class Arrivals {
  live = new Map();
  ready = new Set();
  contados = new WeakMap(); // material → sus claves ya anotadas: el mismo en cada auto que aparece no suma otro aviso
  seguidos = new WeakSet();
  /**
   * La regla para todo lo que llega con el juego andando: cualquier malla que se cuelgue de `scene`, a cualquier profundidad, espera su
   * programa y el de su sombra. Mirar sólo los hijos directos dejaba afuera a los grupos que entran vacíos y se llenan después: la gente
   * se compilaba al dibujar la primera persona, 11 s con el juego congelado (Cuesta de Miranda).
   * mundo(): { gate, compile, tiles } o nada; las teselas no van, World.stream ya las compiló. salvo(o): lo que se maneja solo (el auto propio).
   */
  vigila(scene, mundo, salvo = () => false) {
    const tesela = (w, o) => [...(w?.tiles?.values() || [])].some((t) => t.group === o),
      sigue = (root) =>
        root.traverse((o) => {
          if (this.seguidos.has(o)) return;
          this.seguidos.add(o);
          o.addEventListener("childadded", llega);
        }),
      llega = ({ child, target }) => {
        const w = mundo();
        if (salvo(child) || tesela(w, child)) return;
        sigue(child);
        // Lo colgado de un grupo puede cambiar sus vértices más adelante: ahí no se sueltan los arreglos (soltar.js).
        if (w?.compile) this.add(child, w.gate, w.compile, target === scene);
      };
    this.seguidos.add(scene);
    scene.addEventListener("childadded", llega);
    for (const o of scene.children) if (!salvo(o)) sigue(o);
  }
  add(root, gate, compile, suelta = true) {
    const keys = [];
    root.traverse((o) => {
      for (const m of [].concat(o.material || [])) {
        const key = clase(m, o);
        keys.push(key);
        if (!this.contados.has(m)) this.contados.set(m, new Set());
        const suyas = this.contados.get(m);
        if (suyas.has(key)) continue;
        suyas.add(key);
        this.live.set(key, (this.live.get(key) || 0) + 1);
        const gone = () => {
          m.removeEventListener("dispose", gone);
          suyas.delete(key);
          this.live.set(key, this.live.get(key) - 1);
          // Sin ninguno vivo, three suelta el programa.
          if (!this.live.get(key)) this.ready.delete(key);
        };
        m.addEventListener("dispose", gone);
      }
    });
    if (keys.every((key) => this.ready.has(key))) return gate.mark(root, suelta);
    gate.hold(
      [root],
      async (batch) => {
        await compile(batch);
        for (const key of keys) if (this.live.get(key)) this.ready.add(key);
      },
      suelta,
    );
  }
}

// Los pasos de las cargas de tesela (World.load, `pave`, la ortofoto) piden turno entre pausa y pausa. Antes cada
// una seguía por su cuenta después de cada cuadro: con tres o cuatro a la vez, dos pasos largos caían en el mismo
// cuadro y se sumaban. Ahora siguen de a una, en el orden en que pidieron, y pasados `budget` ms de trabajo el resto
// espera al cuadro siguiente. Con pasos de 8 ms entran las tres de siempre: no se carga más despacio, sólo no se
// apilan los largos. (Con 12 ms por cuadro no llegaba a armarse el mundo a 120 km/h: README, tanda 6.)
const frame = (go) => {
  // Sin cuadros (pestaña oculta), sigue a los 50 ms.
  const t = setTimeout(go, 50);
  globalThis.requestAnimationFrame?.(() => {
    clearTimeout(t);
    setTimeout(go, 0);
  });
};
// Otra tarea enseguida (setTimeout anidado espera 4 ms). El canal se arma al usarlo.
let channel = null;
const soon = (go) => {
  if (!channel) {
    channel = new MessageChannel();
    channel.go = [];
    channel.port1.onmessage = () => {
      channel.go.shift()();
      if (!channel.go.length) channel.port1.unref?.(); // en Node, un canal abierto no deja terminar las pruebas
    };
  }
  channel.go.push(go);
  channel.port1.ref?.();
  channel.port2.postMessage(0);
};
/** Deja pasar lo que esté esperando (el navegador dibuja, llegan los workers) y sigue enseguida, sin esperar un cuadro. */
export const task = () => new Promise(soon);
/** Con el mapa abierto (`calm`), un solo paso por cuadro: arrastrarlo va antes que cargar. */
/** tope: ms por cuadro para armar teselas (`ritmo`): poco si la que falta está lejos, todo si el auto se le viene encima. */
export const pace = { calm: false, tope: 14 };
/**
 * s: segundos que le faltan al auto para llegar a la tesela que falta. A fondo (24 ms) si son menos de 25, que es más de lo que tarda en
 * armarse; con más de 40, 14: medido alternado en Almagro, 47-52 fps contra 28-46. Por metros no servía: a 100 km/h, 558 m son 20 s.
 */
export const ritmo = (s) => Math.round(24 - 10 * Math.min(1, Math.max(0, (s - 25) / 15)));
/**
 * Segundos hasta entrar a la caja [x0, z0, lado] yendo de (x, z) a (ax, az), que es donde va a estar en `horizonte` segundos. Si no está
 * en el camino, lo que tardaría en ir derecho hasta ella, y la mitad más: hay que doblar.
 */
export const llegada = (x, z, ax, az, [x0, z0, lado], horizonte = 40) => {
  let a = 0,
    b = 1;
  for (const [p, q, c] of [[x, ax, x0], [z, az, z0]]) {
    if (Math.abs(q - p) < 1e-9) {
      if (p < c || p > c + lado) b = -1;
      continue;
    }
    const u = (c - p) / (q - p),
      v = (c + lado - p) / (q - p);
    a = Math.max(a, Math.min(u, v));
    b = Math.min(b, Math.max(u, v));
  }
  if (a <= b) return a * horizonte;
  const d = Math.hypot(Math.max(x0 - x, 0, x - x0 - lado), Math.max(z0 - z, 0, z - z0 - lado)),
    va = Math.hypot(ax - x, az - z);
  return va > 1e-6 ? (1.5 * horizonte * d) / va : Infinity;
};
export class Turns {
  queue = [];
  despues = []; // retoques de lo que ya se ve
  vuelta = 0;
  waiting = false;
  constructor(budget = 24, { onFrame = frame, next = soon, now = () => performance.now() } = {}) {
    Object.assign(this, { budget, onFrame, next, now });
  }
  /** Promesa que se cumple cuando le toca seguir: siempre después de por lo menos un cuadro. */
  wait(retoque = false) {
    return new Promise((ok) => {
      (retoque ? this.despues : this.queue).push(ok);
      this.ask();
    });
  }
  // De a tres pasos de lo que falta adelante por uno de retoque: la foto de la tesela del auto le sacaba la mitad del tiempo a la
  // vecina a la que estaba por llegar. Uno de cada cuatro igual le toca: no se queda parado.
  sigue() {
    const falta = this.queue.length && (!this.despues.length || ++this.vuelta % 4);
    return (falta ? this.queue : this.despues).shift();
  }
  ask() {
    if (this.waiting || !(this.queue.length + this.despues.length)) return;
    this.waiting = true;
    this.onFrame(() => this.pump(0));
  }
  // Mientras quede tiempo en el cuadro sigue, también con quien acaba de pedir otra vez: con un paso por cuadro, una tesela sola
  // usaba 8 de los 24 ms y tardaba más de 35 s; a 100 km/h el auto llegaba antes al borde.
  pump(spent) {
    if (!(this.queue.length + this.despues.length) || spent >= (pace.calm ? 4 : Math.min(this.budget, pace.tope))) {
      this.waiting = false;
      this.ask();
      return;
    }
    const t = this.now();
    this.sigue()();
    // Lo que sigue a la promesa corre antes que la próxima tarea: ahí se sabe cuánto tardó.
    this.next(() => this.pump(spent + Math.max(0.05, this.now() - t)));
  }
}
