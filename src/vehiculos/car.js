import * as T from "three";
import { painted, vehicleGeometry, vehicleMaterial, wheelGeometry } from "./vehicles.js";
import { loadModels, RUNNING, wheelMaterial } from "./models.js";
import { cabinaDe, opticaCine } from "../graficos/cine-autos.js";
import { espejoDe, Interior, restosDe } from "./interior.js";
import { escobillasDe } from "./limpiaparabrisas.js";
import { mira, PARABRISAS } from "./parabrisas.js";
import { ahumable, chapaPropia, marcaCano, reposo } from "../taller/pintura.js";
import { ESCAPES } from "./escapes.js";
import { GARAGE } from "./garaje.js";
import { sombraContacto } from "./sombra-contacto.js";
import { esteticaDe, gustoDe, ponEstetica } from "../taller/estetica.js";
import { deFabrica, Vestidor } from "../taller/vestidor.js";
import { tuneOf } from "../taller/tune.js";
import { Luces, OPTICA, OPTICAS, opticasDe, opticaTrasera, rodeaCabina } from "./opticas.js";

// El auto propio: un Gol (el auto más vendido del país por años) amarillo, el modelo de Sketchfab de
// models.js con sus propias ruedas separadas para que giren y doblen. Mientras se baja, el sedán de
// vehicles.js (armado por código). Los modelos van con la trompa hacia +z; acá la trompa va hacia -z
// (las ruedas con z < 0 doblan), así que se giran media vuelta.
export const OWN = { model: "gol", color: 0xffae06 };
// Los que se pueden manejar (tecla G, garaje): los que tienen las ruedas separadas o puestas por código,
// cada uno con un color típico. El Ka y el colectivo las traen fundidas a la carrocería y no girarían.
export { GARAGE };
try {
  const [m, c] = (localStorage.getItem("auto") || "").split(":");
  if (GARAGE.some(([n]) => n === m)) Object.assign(OWN, { model: m, color: Number(c) || OWN.color });
} catch {}

export function makeCar() {
  const car = new T.Group(),
    wheels = [];
  const material = vehicleMaterial();
  const g = painted(vehicleGeometry("sedan", { wheels: false }), OWN.color).rotateY(Math.PI);
  const { lamp, plateY, plates, wheels: spots, r } = g.userData;
  const temporary = [];
  const body = new T.Mesh(g, material);
  body.castShadow = true;
  body.receiveShadow = true;
  car.add(body);
  temporary.push(body);
  // Ópticas traseras: acrílico rojo que se prende (main.js les cambia `emissive` al frenar y de noche). Con un
  // material sin luz quedaban prendidas a pleno todo el tiempo.
  const red = new T.MeshStandardMaterial({ color: 0xa2161c, roughness: 0.12, metalness: 0.1, emissive: 0x000000, side: T.DoubleSide });
  ahumable(opticaCine(opticaTrasera(red)));
  for (const s of [-1, 1]) {
    const light = new T.Mesh(new T.BoxGeometry(0.3, 0.1, 0.02), red);
    light.position.set(s * lamp[0], lamp[1], -lamp[2]);
    car.add(light);
    temporary.push(light);
  }
  // Ruedas: cada una en un pivote (dobla) con la rueda adentro (gira).
  const wheelShape = wheelGeometry(r);
  for (const [x, y, z0] of spots) {
    const s = Math.sign(x),
      z = -z0;
    const pivot = new T.Group();
    pivot.position.set(-x, y, z);
    car.add(pivot);
    temporary.push(pivot);
    const wheel = new T.Group();
    pivot.add(wheel);
    const mesh = new T.Mesh(wheelShape, material);
    // La llanta mira hacia +x: del lado izquierdo (-x después del giro) se espeja.
    mesh.scale.x = -s;
    mesh.castShadow = true;
    wheel.add(mesh);
    wheels.push({ wheel, pivot, z, r });
  }
  // Patente trasera con letras.
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.canvas.width = 256;
  ctx.canvas.height = 84;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 256, 84);
  ctx.fillStyle = "#1b4697";
  ctx.fillRect(0, 0, 256, 17);
  ctx.fillStyle = "#10141c";
  ctx.font = "bold 50px Arial";
  ctx.fillText("AR 040 RS", 8, 70);
  const plate = new T.Mesh(
    new T.PlaneGeometry(0.4, 0.13),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(ctx.canvas), polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  plate.position.set(0, plateY, -plates[1] + 0.003);
  car.add(plate);
  // Sombra de contacto suave debajo (la del sol la da el shadow map).
  const blob = sombraContacto(wheels);
  car.add(blob);
  car.userData.sombra = blob; // garage.js: queda en el piso con el auto en el elevador
  car.userData.lights = red;
  // El modelo de verdad, cuando llegue: reemplaza cuerpo, luces y ruedas en el lugar (main.js recorre
  // el mismo arreglo `wheels`). `choose` lo cambia por otro del garaje (lo que había se saca entero).
  let current = temporary,
    asked = 0,
    interior = null,
    obra = null; // el interior a medio armar
  // Las balizas se prenden solas en una frenada de emergencia y con un golpe que deja el auto parado, y se apagan al volver a andar.
  const emergencia = { frena: 0, sola: false };
  const pose = {},
    luces = new Luces(),
    // El tuneo estético del taller.
    vestidor = (car.userData.vestidor = new Vestidor(car, wheels));
  /** Una vez por cuadro, con el auto ya puesto (main.js): lo que se dibuja distinto de la física. Las ruedas, detrás de la chapa. */
  car.userData.acomoda = (p, dt, { solo = false, transparente = true, lejos = 0, noche = 0, atras = p.gear < 0, guino = null, mano = false, adentro = false, lluvia = 0 } = {}) => {
    // Lo que va de costado, en m/s.
    const deLado = Math.abs((p.vx || 0) * Math.cos(p.h || 0) + (p.vz || 0) * Math.sin(p.h || 0));
    const v = Math.hypot(p.vx || 0, p.vz || 0),
      E = emergencia;
    E.frena = (p.ax || 0) < -7 && v > 8 ? E.frena + dt : 0;
    if (E.frena > 0.35 || (v < 2 && !solo && car.userData.chapa?.sueltas?.size > 1 && !(p.throttle > 0.05))) E.sola = true;
    else if ((p.throttle || 0) > 0.05 || solo) E.sola = false;
    luces.anda(dt, { balizas: (car.userData.balizas || E.sola) && !solo, giro: p.steer / (p.spec?.steer || 0.6), v: Math.hypot(p.vx || 0, p.vz || 0), patina: mano || !!p.drift || deLado > 1.8, atras, noche, guino });
    const chapa = car.userData.body;
    if (!adentro) PARABRISAS.vidrioB.value.w = 0;
    OPTICA.cabinaO.value.fromArray(rodeaCabina(adentro && vestidor.model?.cabina));
    // El interior se arma de a pedazos, unos milisegundos por cuadro, y sólo si el perfil lo dibuja; el de antes queda hasta que esté.
    if (obra?.pasos && transparente && chapa) adelanta(car.userData.apuro ? 1e9 : 5);
    if (interior && chapa) {
      // El vidrio de verdad, con lo de adentro, en Alta y Ultra; en los otros perfiles, el opaco de siempre.
      const V = chapa.userData.vidrios,
        cual = transparente ? V.claro : V.opaco;
      if (chapa.material[1] !== cual) chapa.material[1] = cual;
      const m = interior.malla;
      if ((m.visible = transparente && lejos < 45)) interior.detalle(adentro ? 0 : lejos), interior.sigue(chapa), interior.puertas(vestidor.aberturas, dt), interior.anda(p, dt, { conductor: !solo, luces: luces.k, sinCabeza: adentro });
    }
    if (!vestidor.model || !chapa) return;
    vestidor.anda(noche, blob, { prep: tuneOf(OWN.model).motor, dt, lejos, v, lluvia: solo ? 0 : lluvia });
    const holgura = vestidor.calce;
    if (!holgura) return;
    for (const w of wheels) {
      const { pivot, apoyo, wheel, y, n } = w;
      if (!apoyo) continue;
      const alto = pivot.position.y - y,
        q = holgura.acomoda(n, alto - chapa.position.y, pivot.rotation.y, pose),
        s = Math.sign(pivot.position.x);
      // La trocha corre también el freno, que no gira con la rueda.
      wheel.position.x = -s * q.mete;
      if (w.freno) w.freno.position.x = wheel.position.x;
      // La rueda sacada de la maza, en el elevador del taller (garage.js).
      if (w.saca) (wheel.position.x += w.saca[0]), (wheel.position.y = w.saca[1]), (wheel.position.z = w.saca[2]);
      apoyo.position.set(0, q.d + chapa.position.y - alto, 0);
      apoyo.rotation.set(0, q.giro - pivot.rotation.y, s * q.caida, "YXZ");
    }
  };
  /** Pone la cámara en los ojos del que maneja. gira: lo que se dio vuelta la cabeza (rad). La carrocería la lleva: cabecea y rola con ella. */
  const ojo = { p: new T.Vector3(), q: new T.Quaternion(), e: new T.Euler(0, 0, 0, "YXZ"), r: new T.Vector3(), g: 0 };
  car.userData.ojos = (camera, gira, dt) => {
    const chapa = car.userData.body;
    if (!interior || !chapa) return;
    chapa.updateWorldMatrix(true, false);
    ojo.g += (gira - ojo.g) * (1 - Math.exp(-dt * 12));
    interior.ojos(ojo.p);
    // Al darse vuelta, la cabeza se asoma para el lado que mira.
    ojo.p.x += 0.1 * Math.sin(Math.max(-1.6, Math.min(1.6, ojo.g)));
    ojo.r.copy(ojo.p).applyMatrix4(chapa.matrixWorld);
    camera.position.copy(ojo.r);
    chapa.getWorldQuaternion(ojo.q);
    camera.quaternion.copy(ojo.q).multiply(new T.Quaternion().setFromEuler(ojo.e.set(-0.105, -ojo.g - 0.35 * interior.mira * (Math.abs(ojo.g) < 0.1 ? 1 : 0), 0)));
    // Las gotas del parabrisas, en el vidrio de este auto.
    const L = vestidor.limpia;
    if (L) camera.updateMatrixWorld(), mira(L.W, camera, chapa, L.motor);
  };
  /**
   * Cambia algo del tuneo estético del auto puesto y lo guarda: `cambio`, claves de estetica.js; sin nada, vuelve a mirar la puesta a punto (el
   * alerón). Devuelve lo que se rehizo. barre: la pintura nueva entra de la trompa a la cola (garage.js la mueve).
   */
  function viste(cambio = null, o = {}) {
    if (!vestidor.model) return [];
    const e = cambio ? ponEstetica(OWN.model, cambio) : esteticaDe(OWN.model);
    if (e.color !== null) OWN.color = e.color;
    recuerda();
    const hechos = vestidor.viste(e, OWN.color, tuneOf(OWN.model).aleron, o);
    if (ponInterior(e)) hechos.push("interior");
    return hechos;
  }
  /** El interior, con lo elegido: se arma de nuevo sólo si cambió algo de adentro. */
  function ponInterior(e) {
    const real = car.userData.body,
      { model } = vestidor,
      cual = model.name + JSON.stringify(gustoDe(e));
    if (!real?.userData.vidrios || (obra ? obra.cual : interior?.cual) === cual) return false;
    // De la chapa sana; `sigue` lo acomoda a la abollada. Cuelga de ella: baja con la suspensión y sube al elevador.
    let sana = real.geometry;
    if (real.userData.orig) {
      const r = sana.attributes.reposo.array,
        q = new Float32Array((r.length / 4) * 3);
      for (let i = 0; i < r.length / 4; i++) (q[3 * i] = r[4 * i]), (q[3 * i + 1] = r[4 * i + 1]), (q[3 * i + 2] = r[4 * i + 2]);
      sana = sana.clone().setAttribute("position", new T.BufferAttribute(q, 3));
    }
    obra = { cual, real, sana, pasos: Interior.arma(model.name, model.cabina, sana, gustoDe(e)) };
    // Cambiar una butaca en el taller se ve en el momento.
    if (interior && obra.pasos) adelanta(1e9);
    return true;
  }
  /** Sigue con el interior que se está armando, hasta `ms`. */
  function adelanta(ms) {
    const fin = performance.now() + ms, O = obra;
    let r;
    do r = O.pasos.next();
    while (!r.done && performance.now() < fin);
    if (!r.done) return;
    if (O.sana !== O.real.geometry) O.sana.dispose();
    const nuevo = r.value,
      pone = () => {
        // Mientras se compilaba se pidió otro.
        if (obra !== O) return nuevo.dispose();
        obra = null;
        interior?.dispose();
        interior = nuevo;
        interior.cual = O.cual;
        O.real.add(interior.malla);
        car.userData.interior = interior;
        car.userData.espejos?.auto(O.real, interior, vestidor.model.cabina);
      };
    O.pasos = null;
    // La primera vez se compila antes de colgarlo (main.js): si no, el cuadro en que aparece se clavaba.
    if (interior || car.userData.apuro || !car.userData.precompila) pone();
    else Promise.resolve(car.userData.precompila(nuevo.malla)).then(pone, pone);
  }
  const recuerda = () => {
    try {
      localStorage.setItem("auto", OWN.model + ":" + OWN.color);
    } catch {}
  };
  car.userData.viste = viste;
  /** El mismo auto con otro color, o el del garaje con lo último que se le hizo (`color`: si nunca se lo pintó). */
  function choose(name, color, { barre = false } = {}) {
    const ticket = ++asked;
    if (vestidor.model && name === OWN.model) {
      viste({ color }, { barre });
      return Promise.resolve(vestidor.model);
    }
    return loadModels({ names: [name] }).then((models) => {
      const model = models.get(name);
      // Si mientras se bajaba se pidió otro, gana el último.
      if (!model || ticket !== asked) return null;
      for (const o of current) {
        car.remove(o);
        // Las geometrías son copias propias; el material del atlas es del modelo y se comparte.
        o.traverse?.((m) => m.userData.compartida || m.geometry?.dispose());
      }
      current = [];
      wheels.length = 0;
      opticasDe(model.name);
      const { body: real, lamps } = ownBody(model);
      car.add(real);
      interior?.dispose();
      car.userData.espejos?.suelta();
      obra = null;
      car.userData.interior = interior = null; // lo arma `viste`, con lo elegido en el taller
      // La chapa, para las abolladuras (damage.js, física): geometría propia, sin índice.
      car.userData.body = real;
      car.userData.lamps = null;
      current.push(real);
      if (lamps) {
        // Con el dibujo de la óptica (las del 208, el Uno y el Corolla están en la textura).
        red.color.set(0xffffff);
        red.map = model.atlas;
        red.vertexColors = true;
        red.needsUpdate = true;
        const lit = new T.Mesh(lamps, red);
        car.add(lit);
        current.push(lit);
        car.userData.lamps = lit;
      }
      const apoyos = [];
      for (const w of model.wheels) {
        const pivot = new T.Group();
        pivot.position.set(-w.x, w.y, -w.z);
        car.add(pivot);
        current.push(pivot);
        // apoyo: lo que se corre y se inclina la rueda para entrar en el guardabarros (ruedas.js). El pivote lo mueve main.js.
        const apoyo = new T.Group(),
          wheel = new T.Group();
        pivot.add(apoyo);
        apoyo.add(wheel);
        const mesh = new T.Mesh(w.geometry.clone().rotateY(Math.PI), wheelMaterial(model, w.r, deFabrica(w).ancho));
        mesh.castShadow = true;
        wheel.add(mesh);
        wheels.push({ wheel, pivot, z: -w.z, r: w.r, apoyo, y: w.y, n: apoyos.push(apoyo) - 1 });
      }
      // Los de models.js traen sus patentes en el modelo.
      plate.visible = false;
      blob.scale.set(model.W / 1.75, model.L / 4.4, 1);
      const e = esteticaDe(name);
      // Sin color guardado, el de siempre: el del garaje o el que venía de antes del tuneo.
      Object.assign(OWN, { model: name, color: e.color ?? color });
      vestidor.auto(model, real);
      viste();
      vestidor.ponPanza();
      vestidor.ponLimpia();
      globalThis.__ownModel = model.name;
      return model;
    });
  }
  car.userData.vestido = choose(OWN.model, OWN.color); // cuándo está puesto: recién ahí se lo puede compilar (main.js, load)
  // Siguiente del garaje (tecla G): devuelve el nombre para el aviso.
  function next() {
    const i = GARAGE.findIndex(([n]) => n === OWN.model);
    const [name, color, label] = GARAGE[(i + 1) % GARAGE.length];
    choose(name, color);
    return label;
  }
  return { car, wheels, choose, next, viste };
}

// Los triángulos de vidrio de la cabina (los faros con tapa oscura y las parrillas llevan el mismo material). g: girada media vuelta.
function deCabina(g, c) {
  const { position: p, rm, tint, head } = g.attributes;
  return (t) => {
    const v = 3 * t;
    if (rm.getX(v) > 0.06 || tint.getX(v) > 0.5 || head.getX(v) > 0.5) return false;
    const y = (p.getY(v) + p.getY(v + 1) + p.getY(v + 2)) / 3,
      z = -(p.getZ(v) + p.getZ(v + 1) + p.getZ(v + 2)) / 3;
    return y > c.cintura - 0.12 && z > c.zr - 0.2 && z < c.zf + 0.2;
  };
}

// Cuerpo del auto propio: el del modelo, girado media vuelta, sin las ópticas traseras, que van aparte. El color
// lo pone el sombreador (pintura.js): antes iba horneado en el color por vértice y pintarlo era rehacer la malla.
function ownBody(model) {
  const g = model.body.clone().rotateY(Math.PI);
  const lamp = g.attributes.lamp.array;
  const keep = [],
    lit = [],
    vidrios = [],
    cabina = (model.cabina ??= cabinaDe(model.body)),
    esVidrio = cabina ? deCabina(g, cabina) : () => false;
  const suma = OPTICAS[model.name]?.suma,
    P = g.attributes.position.array,
    medio = (t, c) => (P[9 * t + c] + P[9 * t + 3 + c] + P[9 * t + 6 + c]) / 3,
    deOptica = (t) => {
      const x = Math.abs(medio(t, 0)),
        y = medio(t, 1);
      return medio(t, 2) > 1.9 && x > suma[0] && x < suma[1] && y > suma[2] && y < suma[3];
    };
  // Los limpiaparabrisas del modelo están pegados: van los nuestros, que barren.
  const fijas = escobillasDe(model.name, g);
  if (cabina) for (const t of [...espejoDe(g, cabina), ...restosDe(g, cabina)]) fijas.add(t);
  for (let t = 0; t < lamp.length / 3; t++) if (!fijas.has(t)) (lamp[3 * t] > 0.5 || (suma && deOptica(t)) ? lit : esVidrio(t) ? vidrios : keep).push(t);
  const pick = (tris) => {
    const out = new T.BufferGeometry();
    for (const [name, attr] of Object.entries(g.attributes)) {
      const n = attr.itemSize,
        arr = new Float32Array(tris.length * 3 * n);
      tris.forEach((t, i) => arr.set(attr.array.subarray(3 * t * n, 3 * (t + 1) * n), 3 * i * n));
      out.setAttribute(name, new T.BufferAttribute(arr, n));
    }
    return out;
  };
  // La chapa y los vidrios en una sola geometría (damage.js abolla las dos cosas), con dos materiales.
  const body = new T.Mesh(reposo(pick([...keep, ...vidrios])), chapaPropia(model));
  if (ESCAPES[model.name]?.caja) marcaCano(body.geometry, ESCAPES[model.name].caja);
  if (vidrios.length) {
    const G = body.geometry,
      nChapa = 3 * keep.length;
    G.addGroup(0, nChapa, 0);
    G.addGroup(nChapa, 3 * vidrios.length, 1);
    body.userData.vidrios = { claro: chapaPropia(model, { vidrio: true }), opaco: body.material };
    body.material = [body.material, body.userData.vidrios.claro];
    // Los vidrios no hacen sombra: el sol entra a la cabina.
    body.onBeforeShadow = (r, o, c, s, geo, m, grupo) => grupo?.materialIndex === 1 && (grupo.count = 0);
    body.onAfterShadow = (r, o, c, s, geo, m, grupo) => grupo?.materialIndex === 1 && (grupo.count = 3 * vidrios.length);
  }
  // Andando: de noche, con los faros prendidos (sin el atributo quedan apagados, como los estacionados).
  const n = body.geometry.attributes.position.count;
  body.geometry.setAttribute("brake", new T.BufferAttribute(new Float32Array(n).fill(RUNNING), 1));
  body.castShadow = body.receiveShadow = true;
  return { body, lamps: lit.length ? pick(lit) : null };
}
