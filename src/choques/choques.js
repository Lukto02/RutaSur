// Lo que se ve de un choque: la chapa del auto propio y la de los del tránsito (chapa.js), las piezas que cuelgan y se sueltan (restos.js),
// vidrios, faros, marcas y conductores (choque-transito.js). main.js lo llama dos veces por cuadro: `sigue` después de city.tick (los autos
// ya están dibujados en sus instancias) y `cuadro` con los golpes, cuando el auto propio ya está en su lugar.
//
// El tránsito es instanciado: todos los Gol comparten malla. El que se rompe pasa a una copia propia, un InstancedMesh de una sola
// instancia: mismo material y mismo programa, así no se compila nada en el choque. Las copias tienen tope y se arman antes del golpe, cuando
// se ve venir (`venir`).
import * as T from "three";
import { Chapa, medirDe, piezasDeDe, segun, sueldaDe, tesela, teselaDe } from "./chapa.js";
import { ChoqueTransito } from "./choque-transito.js";
import { chapaDe, repair } from "./damage.js";
import { loadedMotos } from "../vehiculos/motos.js";
import { chocados, esconde } from "../vehiculos/parked.js";
import { Restos } from "./restos.js";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const COPIAS = [1, 2, 4, 6]; // autos ajenos (tránsito y estacionados) con chapa propia, por nivel
// ms por cuadro para plegar chapas en un choque y para preparar modelos cuando no pasa nada. Lo que no entra sigue en el cuadro que viene: un
// frontal entero (la propia y la del otro) son unos 25 ms de cuenta, y todos juntos eran el tironcito del impacto.
const PLIEGA = 4,
  PREPARA = 1.5;
/** Nivel de choques (0 muy baja … 3 alta) según hasta dónde se ve en el perfil de gráficos. */
export const nivelDe = (limite) => (limite <= 340 ? 0 : limite <= 560 ? 1 : limite <= 800 ? 2 : 3);
const M4 = new T.Matrix4(),
  R4 = new T.Matrix4(),
  MEDIA = new T.Matrix4().makeRotationY(Math.PI), // los estacionados traen la trompa hacia +z; la chapa, hacia -z
  V = new T.Vector3(),
  C = new T.Color(),
  CHICA = new T.Matrix4().makeScale(1e-5, 1e-5, 1e-5),
  NADA = new T.Matrix4().makeScale(0, 0, 0);

// Una malla de una instancia, con los atributos por instancia que pide el material de los modelos.
function una(g, material, color) {
  g.setAttribute("brake", new T.InstancedBufferAttribute(new Float32Array(1).fill(0.01), 1));
  g.setAttribute("dent", new T.InstancedBufferAttribute(new Float32Array(4), 4));
  const m = new T.InstancedMesh(g, material, 1);
  m.setMatrixAt(0, M4.identity());
  m.setColorAt(0, color);
  m.matrixAutoUpdate = false;
  m.castShadow = m.receiveShadow = true;
  return m;
}

export class Choques {
  constructor({ scene, city, gente = null, effects, random = Math.random }) {
    this.scene = scene;
    this.city = city;
    this.effects = effects;
    this.random = random;
    this.restos = new Restos(scene, { random });
    this.transito = city.choques = new ChoqueTransito(city, { gente, random });
    effects.deja = (...a) => this.restos.deja(...a);
    this.bases = new Map(); // por material (uno por modelo): lo caro, una vez
    this.esperan = new Map(); // chocados sin copia todavía: s que faltan para dejarlos así
    this.motos = []; // caídas: { c, mesh }, la moto sin nadie
    this.solas = new Map(); // sus geometrías, ya giradas
    this.cola = [];
    this.copias = [];
    this.colgadas = [];
    this.tareas = []; // sacar una pieza de la malla cuesta: de a una por cuadro, después del golpe
    this.nivel = 3;
    this.ruido = null; // ({ t, ... }) → sound.evento
    this.taza = new T.CylinderGeometry(0.17, 0.18, 0.025, 14).toNonIndexed();
  }
  /** Los conductores que están en la calle, para dibujarlos con la demás gente. */
  get gente() {
    return this.transito.gentio;
  }
  poneNivel(limite) {
    this.nivel = this.restos.nivel = this.transito.nivel = nivelDe(limite);
  }
  // ---------------------------------------------------------------- lo caro, de a pasos
  *arma(mesh, gira) {
    let g = new T.BufferGeometry();
    for (const [n, a] of Object.entries((mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry).attributes)) if (!a.isInstancedBufferAttribute) g.setAttribute(n, a);
    yield;
    if (gira) (g = g.clone().rotateY(Math.PI)), yield;
    const geo = yield* teselaDe(g, 0.26);
    const M = yield* medirDe(geo);
    const piezas = yield* piezasDeDe(geo, M);
    this.bases.set(mesh.material, { geo, M, piezas, rep: yield* sueldaDe(geo.attributes.position.array) });
  }
  sirve(mesh) {
    const a = mesh.geometry.attributes;
    return a.rm && a.position.count < 60000 && !mesh.material.isMeshLambertMaterial;
  }
  // Pone a preparar ese modelo; `ya`: adelante de los demás.
  encarga(mesh, gira, ya = false) {
    const m = mesh.material;
    if (!this.bases.has(m)) {
      if (!this.sirve(mesh)) return;
      this.bases.set(m, null);
      this.cola[ya ? "unshift" : "push"]({ m, ya, paso: this.arma(mesh, gira) });
    } else if (ya && this.cola[0]?.m !== m) {
      const i = this.cola.findIndex((q) => q.m === m);
      if (i > 0) this.cola.unshift(...this.cola.splice(i, 1));
      if (i >= 0) this.cola[0].ya = true;
    }
  }
  /** Lo caro que se puede hacer antes, de a `ms` por cuadro. */
  prepara(ms = PREPARA) {
    const t = performance.now();
    if (!this.cola.length)
      for (const [key, g] of this.city.view?.groups || [])
        if (key.startsWith("m:") && !this.bases.has(g.mesh.material) && !/moto|wave|titan|fz|scooter/i.test(key) && this.sirve(g.mesh)) {
          this.encarga(g.mesh, false);
          break;
        }
    while (this.cola.length && performance.now() - t < ms) {
      const q = this.cola[0];
      if (q.paso.next().done) this.cola.splice(this.cola.indexOf(q), 1);
    }
  }
  // Una copia lista para romperse, escondida (se dibuja un cuadro del tamaño de un grano: sube a la placa antes del golpe).
  copia(mesh) {
    const base = this.bases.get(mesh.material);
    if (!base) return null;
    let q = this.copias.find((k) => !k.c && k.de === mesh.material);
    if (q) return q;
    if (this.copias.length >= COPIAS[this.nivel]) {
      // La más vieja que ya no se usa, o la del chocado más lejano.
      const libre = this.copias.find((k) => !k.c) || this.copias.slice().sort((a, b) => b.lejos - a.lejos)[0];
      if (!libre || (libre.c && libre.lejos < 25)) return null;
      this.tira(libre);
    }
    const m = una(base.geo.clone(), mesh.material, C.setRGB(1, 1, 1));
    m.name = "chocado";
    m.matrix.copy(CHICA);
    m.matrixWorldNeedsUpdate = true;
    m.frustumCulled = false;
    this.scene.add(m);
    q = { de: mesh.material, mesh: m, chapa: new Chapa([m], { base }), c: null, est: null, vio: 0, lejos: 0 };
    // Las copias de la malla y sus listas, en los cuadros que siguen.
    this.cola.unshift({ ya: true, paso: q.chapa.lista() });
    this.copias.push(q);
    return q;
  }
  tira(q) {
    // El estacionado vuelve a su instancia, con la abolladura del sombreador.
    if (q.est) esconde(q.est, false, this.yo?.x ?? 0, this.yo?.z ?? 0), chocados.delete(q.est);
    this.scene.remove(q.mesh);
    q.mesh.geometry.dispose();
    q.mesh.dispose();
    this.copias.splice(this.copias.indexOf(q), 1);
    for (const o of this.colgadas) if (o.ent === q) this.cae(o, 0);
    this.colgadas = this.colgadas.filter((o) => o.ent !== q);
  }
  /** La copia de un auto del tránsito; la pone en su lugar. null si no hay lugar o no es un modelo. */
  toma(c) {
    const hay = this.copias.find((k) => k.c === c);
    if (hay) return hay;
    const g = c.slot?.g;
    if (!g || c.kind === "moto") return null;
    const q = this.copia(g.mesh);
    if (!q) return null;
    q.c = c;
    q.gas = false;
    g.mesh.getColorAt(c.slot.i, C);
    q.color = C.getHex();
    q.mesh.setColorAt(0, C);
    q.mesh.instanceColor.needsUpdate = true;
    this.pone(q);
    return q;
  }
  // Lo mismo para un estacionado (parked.js). `c` es una sombra de auto con lo que se usa acá.
  tomaEstacionado(e) {
    const hay = this.copias.find((k) => k.est === e);
    if (hay) return hay;
    const mesh = e.slot?.[0],
      s = e.mv;
    if (!mesh?.parent || !this.sirve(mesh)) return null;
    const q = this.copia(mesh);
    if (!q) return void this.encarga(mesh, true, true);
    q.est = e;
    q.c = { est: true, get x() { return s.x; }, get z() { return s.z; }, get vx() { return s.vx; }, get vz() { return s.vz; }, get h() { return s.h; }, shape: { A: s.A, W: s.W, huecos: s.huecos } };
    q.gas = false;
    // En los huecos quedó anotado lo que ya se había dibujado en otra copia, si la hubo.
    for (const k of s.huecos) k.visto = 0;
    C.fromArray(mesh.userData.lod.colors, 3 * e.slot[1]);
    q.color = C.getHex();
    q.mesh.setColorAt(0, C);
    q.mesh.instanceColor.needsUpdate = true;
    q.mesh.geometry.attributes.brake.setX(0, 0); // apagado: no hay nadie adentro
    q.mesh.geometry.attributes.brake.needsUpdate = true;
    this.pone(q);
    return q;
  }
  // La copia donde está su instancia, y la instancia escondida.
  pone(q) {
    if (q.est) {
      esconde(q.est, true, this.yo?.x ?? q.c.x, this.yo?.z ?? q.c.z);
      q.mesh.matrix.multiplyMatrices(q.est.mv.m1, MEDIA);
      q.mesh.matrixWorldNeedsUpdate = true;
      return;
    }
    const s = q.c.slot;
    if (!s?.g) return;
    s.g.mesh.getMatrixAt(s.i, M4);
    if (M4.elements[0] || M4.elements[2]) {
      q.mesh.matrix.copy(M4);
      q.mesh.matrixWorldNeedsUpdate = true;
      s.g.mesh.setMatrixAt(s.i, NADA);
      s.g.mesh.instanceMatrix.needsUpdate = true;
      this.city.view.oculta?.(s); // y la de cerca (fleet.js)
    }
    const b = q.mesh.geometry.attributes.brake,
      v = s.g.brake?.getX(s.i) ?? 0;
    if (b.getX(0) !== v) b.setX(0, v), (b.needsUpdate = true);
  }
  // El que viene derecho a chocar: su copia, ya. true si hay uno encima.
  venir(p) {
    let encima = false;
    for (const c of this.city.cars) {
      const dx = c.x - p.x,
        dz = c.z - p.z;
      if (Math.abs(dx) > 45 || Math.abs(dz) > 45 || !c.slot?.g) continue;
      const vx = c.vx - p.vx,
        vz = c.vz - p.vz,
        v2 = vx * vx + vz * vz;
      if (v2 < 20) continue;
      const t = -(dx * vx + dz * vz) / v2;
      if (t < 0 || t > 1.5 || Math.hypot(dx + vx * t, dz + vz * t) > c.half + 2) continue;
      if (t < 0.5) encima = true;
      const mesh = c.slot.g.mesh;
      if (c.kind === "moto") {
        this.sola(mesh);
        continue;
      }
      if (this.copias.some((k) => k.c === c || (!k.c && k.de === mesh.material))) continue;
      this.encarga(mesh, false, true);
      if (this.copia(mesh)) break;
    }
    return encima;
  }
  // La geometría de esa moto sin nadie arriba, con la trompa como las del tránsito.
  sola(mesh) {
    const n = mesh.name.split("m:")[1]?.split("-")[0],
      m = n && loadedMotos.get(n + "-sola");
    if (!m) return null;
    if (!this.solas.has(n)) this.solas.set(n, (m.cerca || m.full).clone().rotateY(Math.PI));
    return this.solas.get(n);
  }
  // Las motos caídas: la de su instancia trae al motociclista pegado, así que se cambia por la misma sin nadie.
  caidas() {
    for (const c of this.city.cars) {
      if (!c.tirada || c.tirada.vista || !c.slot?.g || !this.transito.gentio.some((p) => p.auto === c)) continue;
      c.tirada.vista = true;
      const mesh = c.slot.g.mesh,
        g = this.sola(mesh);
      if (!g) continue;
      const suya = new T.BufferGeometry();
      for (const [k, a] of Object.entries(g.attributes)) suya.setAttribute(k, a);
      suya.index = g.index;
      mesh.getColorAt(c.slot.i, C);
      const m = una(suya, mesh.material, C);
      m.name = "moto caída";
      m.frustumCulled = false;
      this.scene.add(m);
      this.motos.push({ c, mesh: m });
    }
    this.motos = this.motos.filter((q) => {
      if (this.city.cars.includes(q.c) && q.c.slot?.g) return this.pone(q), true;
      this.scene.remove(q.mesh);
      q.mesh.dispose();
      return false;
    });
  }
  /** Después de city.tick: las copias siguen a sus autos. */
  sigue(p) {
    this.yo = p;
    this.caidas();
    for (const q of this.copias.slice()) {
      if (!q.c) {
        if (q.vio++ === 2) q.mesh.visible = false;
        continue;
      }
      q.mesh.visible = true;
      if (q.est ? !chocados.has(q.est) : !this.city.cars.includes(q.c) || !q.c.slot?.g) {
        this.tira(q);
        continue;
      }
      q.lejos = Math.hypot(q.c.x - p.x, q.c.z - p.z);
      this.pone(q);
    }
  }
  // ---------------------------------------------------------------- romper
  /**
   * Un cuadro. car, wheels: los de main.js; golpes: los del auto propio; techo: p.scrape; piso(x, z); ojo; marca(clave, x, y, z, oscuro);
   * dano: si el ajuste está prendido.
   */
  cuadro(dt, { p, car, wheels, golpes, techo, piso, ojo, marca, dano = true, forma, limite }) {
    const t0 = (this.desde = performance.now());
    this.poneNivel(limite);
    // Con un choque encima o recién pasado, nada de adelantar modelos: el tiempo es para el golpe.
    if (golpes.length) this.golpeado = 1;
    else this.golpeado = Math.max(0, (this.golpeado || 0) - dt);
    // Salvo el del que está por chocar o ya chocó.
    const ya = this.cola[0]?.ya;
    if (ya || (!this.golpeado && !this.encima)) this.prepara(ya && !this.golpeado ? 3 : PREPARA);
    this.piso = piso;
    this.propio ||= { propio: true };
    const yo = this.propio;
    yo.p = p;
    if (car.userData.body !== yo.mesh) {
      // Otro auto (garaje): la malla con chapa para plegar, y el camino del código ya caliente para el primer golpe.
      const m = car.userData.body;
      if (m?.geometry.attributes.rm) {
        const g = tesela(m.geometry, 0.24);
        m.geometry.dispose();
        m.geometry = g;
        const c = chapaDe(car);
        c.calienta();
      }
      yo.mesh = m;
    }
    if (dt > 0) {
      const chapa = dano && !p.drift && car.userData.body ? chapaDe(car) : null;
      car.updateMatrixWorld(true);
      if (chapa && p.damage) {
        yo.chapa = chapa;
        const inc = segun(chapa, p.huecos, false);
        if (inc.length) {
          this.rompe(yo, inc);
          this.tuerce(chapa, wheels);
        }
        this.abajo(yo, p.huecos);
        for (const g of golpes) this.roza(yo, g);
        if (techo?.v > 3.5) this.vuelca(yo, techo.v);
        // main.js arregla el auto si ve esta marca: va con cualquier daño (abajo de un camión o contra el techo no hay `huecos`).
        if (chapa.golpes.length || chapa.sueltas.size || chapa.vidrios.some((q) => q)) for (const q of chapa.mallas) q.m.userData.orig = q.sana;
      }
      this.otros(p, ojo);
      this.pliega(chapa && p.damage ? chapa : null);
      this.transito.tick(dt, { x: p.x, z: p.z, h: p.h, vx: p.vx, vz: p.vz, forma }, piso);
      this.cuelgan(dt);
      this.restos.update(dt, piso, ojo, { x: p.x, z: p.z, h: p.h, vx: p.vx, vz: p.vz }, (o, v) => this.ruido?.({ t: "golpe", tipo: "toque", f: clamp(v / 12, 0.05, 0.4), pan: this.pan(o.p.x, o.p.z) }));
      if (marca) this.marcan(p, marca);
      this.encima = this.venir(p);
    }
    this.ms = performance.now() - t0;
    this.peor = Math.max(this.peor || 0, this.ms);
  }
  pan(x, z) {
    const p = this.propio.p,
      d = Math.hypot(x - p.x, z - p.z) || 1;
    return clamp(((x - p.x) * Math.cos(p.h) + (z - p.z) * Math.sin(p.h)) / d, -1, 1) * 0.7;
  }
  // Los golpes de los del tránsito.
  // Las chapas que quedaron por plegar, en lo que da el cuadro: primero la propia. Con todo plegado, una pieza de las que se sueltan.
  pliega(propia) {
    // Lo que el cuadro ya gastó en armar copias y sacar piezas se descuenta.
    const t = performance.now(),
      tope = clamp(PLIEGA + 2 - (t - this.desde), 1.5, PLIEGA),
      queda = () => tope - (performance.now() - t);
    let falta = propia ? !propia.adelanta(tope) : false;
    // Una por vez y empezando por otra en cada cuadro, así ninguna espera a que terminen todas.
    const lista = this.copias.filter((q) => q.c && (q.chapa.trabajo || q.chapa.sucia));
    for (let i = 0; i < lista.length; i++) {
      if (queda() < 0.8) return;
      falta = !lista[i].chapa.adelanta(queda()) || falta;
    }
    if (!falta && queda() > 1) this.tareas.shift()?.();
  }
  /** Metido abajo de un camión (collide.js `debajo`): el capó entra raspando y lo que se hunde es el parabrisas, los parantes y el techo. */
  abajo(ent, huecos) {
    const e = huecos?.bajo;
    if (!e || !(e.d > (e.visto || 0) + 0.02)) return;
    const { chapa } = ent,
      M = chapa.M,
      antes = e.visto || 0,
      pasa = (u) => antes < u && e.d >= u;
    e.visto = e.d;
    if (pasa(0.35)) {
      chapa.bollo(((-e.s1 - e.s0) / 2) * -0.6, M.capot(M.z0 + 0.5), M.z0 + 0.55, V.set(0, -0.97, 0.25).normalize(), 0.13, 0.75, 0.4);
      chapa.sucia = true;
    }
    const hondo = e.d - e.largo;
    if (hondo <= 0) return;
    const y = Math.max(0.6 * M.alto, M.capot(M.cuello - 0.1) + 0.05);
    chapa.aplaste(e, { nx: 0, nz: 1, c: M.cuello, t0: -e.s1, t1: -e.s0, y0: y, y1: 3, libre: true }, Math.min(0.62, 0.08 + 1.35 * hondo));
    chapa.sucia = true;
    if (!e.vidrio) (e.vidrio = true), this.vidrio(ent, 0);
    if (hondo > 0.16 && !e.lados) (e.lados = true), this.vidrio(ent, 2), this.vidrio(ent, 3);
    if (hondo > 0.3 && !e.luneta) (e.luneta = true), chapa.vidrio(1, 1);
  }
  otros(p, ojo) {
    const E = this.effects;
    for (const g of this.transito.golpes.splice(0)) {
      const { c, v } = g,
        d = Math.hypot(c.x - p.x, c.z - p.z);
      if (d > 110) continue;
      if (v > 3.5 && !g.tail && c.kind !== "moto") this.esperan.set(c, 3);
      if (g.cadena && !g.sigue && v > 1.5) {
        // Uno contra otro: el propio ya larga lo suyo (main.js impact).
        const y = c.y ?? this.piso(c.x, c.z);
        C.set(c.slot?.color ?? 0x888888);
        E.crash(v, g.at[0], y + 0.55, g.at[1], g.n, [c.vx, c.vz], y, [C.r, C.g, C.b], [0.25, 0.4, 0.6, 0.8][this.nivel]);
        this.ruido?.({ t: "choque", f: clamp((v / 14) * Math.min(1, 14 / (d + 4)), 0.03, 0.8), auto: true, pan: this.pan(c.x, c.z) });
      }
    }
    // Su copia puede tardar unos cuadros si el modelo no estaba preparado: mientras, la abolladura del sombreador.
    for (const [c, t] of this.esperan) {
      if (t <= 0 || !c.slot?.g || this.toma(c)) this.esperan.delete(c);
      else this.encarga(c.slot.g.mesh, false, true), this.esperan.set(c, t - 1 / 60);
    }
    for (const e of chocados) if (e.mv.huecos.length && Math.hypot(e.mv.x - p.x, e.mv.z - p.z) < 60 && !this.copias.some((k) => k.est === e)) this.tomaEstacionado(e);
    for (const q of this.copias) {
      if (!q.c) continue;
      const w = q.c.sway;
      if (w?.tumble || w?.fixed) {
        const r = Math.abs(w.roll);
        for (const [i, a] of [1.3, 2.9].entries())
          if (r > a && !(q.tumbo > i)) {
            q.tumbo = i + 1;
            const s = Math.sign(w.roll) || 1,
              M = q.chapa.M;
            q.chapa.bollo(s * 0.7 * M.ancho * (i ? -0.6 : 1), 0.95 * M.alto, (M.cuello + M.cola) / 2 + 0.3, V.set(-s * 0.5, -0.85, 0).normalize(), 0.17, 1.2, 0.6);
            q.chapa.sucia = true;
            this.vuelca(q, 7);
          }
      }
      const inc = segun(q.chapa, q.c.shape.huecos, false);
      if (inc.length) this.rompe(q, inc);
    }
  }
  vel(ent) {
    const o = ent.propio ? ent.p : ent.c;
    return [o.vx, o.vz];
  }
  mundo(ent, x, y, z) {
    return V.set(x, y, z).applyMatrix4(ent.propio ? ent.mesh.matrixWorld : ent.mesh.matrix);
  }
  /** Lo que se rompe cuando un golpe pasa de cierta hondura. */
  rompe(ent, inc) {
    const { chapa } = ent,
      M = chapa.M,
      E = this.effects,
      vel = this.vel(ent),
      k01 = [0.3, 0.5, 0.8, 1][this.nivel];
    for (const { golpe: k, antes } of inc) {
      const pasa = (u) => antes < u && k.d >= u,
        medio = (k.t0 + k.t1) / 2;
      if (k.nz > 0.6) {
        // De trompa. La tangente de una cara de frente es -x.
        if (pasa(0.09))
          for (const lado of [0, 1])
            if ((lado ? k.t0 < -0.35 * M.ancho : k.t1 > 0.35 * M.ancho) && !chapa.faros[lado]) {
              this.luego(() => chapa.faro(lado));
              const w = this.mundo(ent, (lado ? 0.7 : -0.7) * M.ancho, M.faro + 0.08, M.z0 + 0.1);
              E.estalla(w.x, w.y, w.z, [1, 0], 0.15, vel, this.piso(w.x, w.z), 12 * k01);
              if (ent.propio && ent.p.damage?.lamps) ent.p.damage.lamps[lado] = 1;
            }
        if (pasa(0.12)) this.luego(() => this.cuelga(ent, "paragolpesD", -medio));
        if (pasa(0.27)) this.luego(() => this.suelta(ent, "paragolpesD"));
        if (pasa(0.2)) chapa.vidrio(0, 1);
        if (pasa(0.4)) this.vidrio(ent, 0);
        if (pasa(0.52)) this.luego(() => this.suelta(ent, "capo", 3));
        if (pasa(0.17) && !ent.propio) ent.gas = true;
      } else if (k.nz < -0.6) {
        if (pasa(0.1)) this.luego(() => this.cuelga(ent, "paragolpesT", medio));
        if (pasa(0.26)) this.luego(() => this.suelta(ent, "paragolpesT"));
        if (pasa(0.18)) this.vidrio(ent, 1);
      } else {
        // De costado: la tangente es z por el signo de nx.
        const s = Math.sign(k.nx),
          z = [k.t0 * s, k.t1 * s].sort((a, b) => a - b);
        if (pasa(0.04) && z[0] < M.cuello + 0.7 && z[1] > M.cuello - 0.1) this.suelta(ent, s > 0 ? "espejoI" : "espejoD");
        if (pasa(0.12)) this.vidrio(ent, s > 0 ? 2 : 3);
        if (pasa(0.3)) chapa.vidrio(0, 1);
      }
      if (pasa(0.07) && this.nivel) {
        // Las tazas de las ruedas que quedaron ahí.
        for (const [x, zz] of [[-1, M.z0 + 0.18 * M.L], [1, M.z0 + 0.18 * M.L], [-1, M.z1 - 0.19 * M.L], [1, M.z1 - 0.19 * M.L]]) {
          const clave = "taza" + x + (zz > 0),
            t = -x * M.ancho * k.nz + zz * k.nx,
            u = x * M.ancho * k.nx + zz * k.nz - k.c;
          if (chapa.sueltas.has(clave) || u > 0.9 || t < k.t0 - 0.2 || t > k.t1 + 0.2 || this.random() > 0.6) continue;
          chapa.sueltas.add(clave);
          this.tiraTaza(ent, x * M.ancho, 0.3, zz);
        }
      }
    }
  }
  luego(f) {
    this.tareas.push(f);
  }
  tiraTaza(ent, x, y, z) {
    const w = this.mundo(ent, x * 1.05, y, z).clone(),
      vel = this.vel(ent),
      g = this.taza.clone(),
      m = R4.makeRotationZ(Math.PI / 2).setPosition(0, 0, 0),
      r = this.random;
    const giro = new T.Matrix4().extractRotation(ent.propio ? ent.mesh.matrixWorld : ent.mesh.matrix).multiply(m).setPosition(w);
    V.set(Math.sign(x), 0, 0).transformDirection(giro);
    const s = Math.sign(x),
      h = ent.propio ? ent.p.h : ent.c.h;
    this.restos.suelta(g, this.restos.malla.material, giro, [vel[0] * 0.85 + s * Math.cos(h) * (1.5 + r()), 1.5 + r(), vel[1] * 0.85 + s * Math.sin(h) * (1.5 + r())], [Math.cos(h) * -14, r() * 4, Math.sin(h) * -14], { hace: (q) => this.chica(q, 0x8b8f94) });
  }
  // Una pieza genérica: el material de los restos (ya compilado), con su color.
  chica(g, color) {
    const m = new T.InstancedMesh(g, this.restos.malla.material, 1);
    m.setMatrixAt(0, M4.identity());
    m.setColorAt(0, C.set(color));
    // Una taza en el piso no hace sombra que se note, y sería otro programa para compilar en el choque.
    m.userData.sinSombra = true;
    return m;
  }
  /** Raspando de costado también se va el espejo. */
  roza(ent, g) {
    if (g.v < 1.5 || ent.chapa.sueltas.size > 7) return;
    const M = ent.chapa.M;
    V.set(g.at[0], 0.8, g.at[1]).applyMatrix4(M4.copy(ent.mesh.matrixWorld).invert());
    if (Math.abs(V.x) > 0.6 * M.ancho && V.z > M.cuello - 0.4 && V.z < M.cuello + 1) this.suelta(ent, V.x < 0 ? "espejoI" : "espejoD");
  }
  vuelca(ent, v) {
    const r = this.random();
    this.vidrio(ent, r < 0.5 ? 2 : 3);
    if (v > 5) this.vidrio(ent, ent.chapa.vidrios[0] ? 0 : r < 0.3 ? 1 : 2 + (r < 0.6));
    ent.chapa.vidrio(0, 1);
    if (r < 0.4) this.suelta(ent, r < 0.2 ? "espejoI" : "espejoD");
  }
  vidrio(ent, k) {
    const { chapa } = ent,
      M = chapa.M;
    if (!chapa.vidrio(k, 2)) return;
    const y = 0.5 * (M.baseVidrio < 5 ? M.baseVidrio + M.alto : 1.6 * M.alto),
      [x, z] = k === 0 ? [0, M.cuello + 0.35] : k === 1 ? [0, M.z1 - 0.2 * M.L] : [(k === 2 ? -1 : 1) * 0.85 * M.ancho, M.cuello + 1],
      a = this.mundo(ent, x, y, z).clone(),
      b = this.mundo(ent, x + (k < 2 ? 1 : 0), y, z + (k < 2 ? 0 : 1));
    this.effects.estalla(a.x, a.y, a.z, [b.x - a.x, b.z - a.z], k < 2 ? 0.6 : 0.9, this.vel(ent), this.piso(a.x, a.z), [10, 22, 40, 60][this.nivel]);
    if (!ent.propio) this.ruido?.({ t: "golpe", tipo: "toque", f: 0.4, pan: this.pan(a.x, a.z) });
  }
  // ---------------------------------------------------------------- piezas
  malla(ent, g) {
    const m = ent.mesh.material;
    if (ent.propio) return new T.Mesh(g, Array.isArray(m) ? m[0] : m);
    const q = una(g, m, C.setHex(ent.color));
    q.matrixAutoUpdate = true;
    return q;
  }
  suelta(ent, nombre, sube = 1.2) {
    if (!ent.propio && !this.copias.includes(ent)) return;
    const cuelga = this.colgadas.find((o) => o.ent === ent && o.nombre === nombre);
    if (cuelga) {
      this.colgadas.splice(this.colgadas.indexOf(cuelga), 1);
      return this.cae(cuelga, sube);
    }
    const g = this.nivel || ent.propio ? ent.chapa.suelta(nombre) : null;
    if (g) this.cae({ ent, g, matriz: (ent.propio ? ent.mesh.matrixWorld : ent.mesh.matrix).clone() }, sube);
  }
  cae(o, sube) {
    const r = this.random,
      vel = this.vel(o.ent);
    if (o.malla) this.scene.remove(o.malla);
    this.restos.suelta(o.g, null, o.matriz, [vel[0] * 0.9 + (r() - 0.5) * 1.5, sube * (0.6 + r()), vel[1] * 0.9 + (r() - 0.5) * 1.5], [(r() - 0.5) * 5, (r() - 0.5) * 4, (r() - 0.5) * 5], { hace: (g) => this.malla(o.ent, g) });
  }
  // El paragolpes agarrado de una punta: la otra cae al piso y va raspando.
  cuelga(ent, nombre, x) {
    if (!ent.propio && !this.copias.includes(ent)) return;
    if (!this.nivel && !ent.propio) return;
    const g = ent.chapa.suelta(nombre);
    if (!g) return;
    g.computeBoundingBox();
    const b = g.boundingBox,
      lado = Math.abs(x) < 0.15 ? (this.random() < 0.5 ? -1 : 1) : Math.sign(x), // la punta que se cae: la golpeada
      pivote = new T.Vector3(lado > 0 ? b.min.x : b.max.x, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2),
      ancho = b.max.x - b.min.x,
      malla = this.malla(ent, g);
    malla.matrixAutoUpdate = false;
    malla.castShadow = this.nivel > 1;
    malla.frustumCulled = false;
    this.scene.add(malla);
    this.colgadas.push({ ent, nombre, g, malla, matriz: malla.matrix, pivote, lado, a: 0, w: 0, tope: Math.asin(clamp((b.min.y - 0.02) / Math.max(0.6, ancho), 0.03, 0.4)), anda: 0, dura: 40 + this.random() * 120, ancho });
  }
  cuelgan(dt) {
    this.colgadas = this.colgadas.filter((o) => {
      const [vx, vz] = this.vel(o.ent),
        v = Math.hypot(vx, vz);
      // Cae como una barra y rebota contra el piso.
      o.w += (12 - 1.2 * o.w) * dt;
      o.a += o.w * dt;
      if (o.a > o.tope) {
        o.a = o.tope;
        o.w = o.w > 0.8 ? -0.3 * o.w : v > 3 ? -this.random() * Math.min(1, v * 0.05) : 0;
      }
      M4.makeTranslation(o.pivote.x, o.pivote.y, o.pivote.z).multiply(R4.makeRotationZ(-o.lado * o.a));
      M4.multiply(R4.makeTranslation(-o.pivote.x, -o.pivote.y, -o.pivote.z));
      o.matriz.multiplyMatrices(o.ent.propio ? o.ent.mesh.matrixWorld : o.ent.mesh.matrix, M4);
      o.malla.matrixWorldNeedsUpdate = true;
      if (v > 4 && o.a > 0.8 * o.tope && this.random() < dt * 25) {
        V.set(o.pivote.x + o.lado * o.ancho, 0.05, o.pivote.z).applyMatrix4(o.ent.propio ? o.ent.mesh.matrixWorld : o.ent.mesh.matrix);
        this.effects.add("chispa", V.x, V.y + 0.03, V.z, vx * 0.5 + this.random() - 0.5, 0.5 + this.random(), vz * 0.5 + this.random() - 0.5, V.y - 0.03);
      }
      o.anda += v * dt;
      if (o.anda < o.dura) return true;
      this.cae(o, 0.3);
      return false;
    });
  }
  // Las ruedas del auto propio se corren y se inclinan con la chapa que las rodea.
  tuerce(chapa, wheels) {
    for (const { pivot } of wheels || []) {
      const b = (pivot.userData.sana ??= [pivot.position.x, pivot.position.z]);
      const [dx, , dz] = chapa.corrido(b[0], pivot.position.y, b[1]);
      pivot.position.x = b[0] + clamp(dx, -0.1, 0.1);
      pivot.position.z = b[1] + clamp(dz, -0.14, 0.14);
      pivot.rotation.z = clamp(dx * 1.6, -0.22, 0.22);
    }
  }
  marcan(p, marca) {
    if (!this.nivel) return;
    let n = 0;
    for (const c of this.city.cars) {
      if (c.state !== "crash" || c.sway?.tumble || Math.hypot(c.vx, c.vz) < 2 || Math.abs(c.x - p.x) > 80 || Math.abs(c.z - p.z) > 80 || ++n > 4) continue;
      const s = Math.sin(c.h),
        k = Math.cos(c.h),
        W = c.shape.W * 0.8;
      for (const [i, a, l] of [[0, 0.6, -1], [1, 0.6, 1], [2, -0.6, -1], [3, -0.6, 1]]) {
        if (c.kind === "moto" && l < 0) continue;
        const u = a * c.shape.A,
          w = c.kind === "moto" ? 0 : l * W,
          x = c.x + s * u + k * w,
          z = c.z - k * u + s * w;
        marca("c" + c.id + ":" + i, x, this.piso(x, z), z, 0.4);
      }
    }
  }
  /** El auto propio como nuevo. */
  arregla(p, car, wheels) {
    repair(car);
    if (car.userData.chapa) {
      car.userData.chapa.guarda();
      for (const q of car.userData.chapa.mallas) q.m.userData.orig = null;
    }
    if (p?.huecos) (p.huecos.length = 0), (p.huecos.bajo = p.huecos.roce = null);
    this.tareas.length = 0;
    this.colgadas = this.colgadas.filter((o) => !o.ent.propio || (this.scene.remove(o.malla), o.g.dispose(), false));
    for (const { pivot } of wheels || []) {
      const b = pivot.userData.sana;
      if (!b) continue;
      [pivot.position.x, pivot.position.z] = b;
      pivot.rotation.z = 0;
    }
  }
  /** Otro lugar: nada de lo de acá. */
  clear() {
    for (const q of this.copias.slice()) this.tira(q);
    for (const o of this.colgadas) this.scene.remove(o.malla), o.g.dispose();
    this.colgadas = [];
    this.tareas.length = 0;
    chocados.clear();
    this.restos.clear();
    this.transito.clear();
  }
}
