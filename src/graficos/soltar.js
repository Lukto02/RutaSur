// Los arreglos de la geometría quedaban dos veces: en la placa, que es la que dibuja, y en JavaScript, que después de subirlos no los
// vuelve a mirar (en el conurbano, más de 300 MB por zona). Acá se sueltan apenas three los sube.
//
// Si alguien los pide igual (un rayo, una herramienta de survey/, un `needsUpdate`), se leen de vuelta de la placa y quedan: el resto del
// código no se entera. Por eso no hace falta saber quién los usa, sólo que casi nadie: leerlos frena a la placa unos milisegundos.
//
// Sólo lo quieto: ni las matrices de las instancias (los estacionados se reparten todo el tiempo) ni lo marcado para cambiar.
import * as T from "three";
import "./normales.js"; // las normales, más rápido y sin la marca que impedía soltarlas

const CHICO = 4096; // bytes: por menos no vale la pena, y ahí están las formas que comparten miles de instancias
let gl = null;
export const cuenta = { sueltos: 0, bytes: 0, leidos: 0 };
/** main.js, con el renderer ya armado. Sin esto (pruebas en Node) no se suelta nada. */
export function placa(renderer) {
  gl = renderer?.getContext?.() ?? null;
}

// `array` pasa a ser un solo descriptor en el prototipo, para todos los atributos, y el arreglo queda en `_arreglo`. Antes se ponía uno en
// cada atributo soltado (defineProperty): V8 sacaba al objeto del modo rápido y todo lo que three le lee en cada dibujo costaba doce veces
// más (18 → 214 ns por atributo; en el Obelisco, el render del cuadro pasaba de 5,5 a 7,4 ms). Se prueba con survey/cache/rendimiento/formas.mjs.
Object.defineProperty(T.BufferAttribute.prototype, "array", {
  configurable: true,
  get() {
    return this._arreglo === null ? vuelve(this) : this._arreglo;
  },
  set(v) {
    this._arreglo = v;
  },
});
/** ¿El arreglo está de verdad en JavaScript? Mirarlo así no lo trae de la placa. */
export const enMemoria = (a) => a._arreglo !== null;

// three llama a esto recién subido el arreglo, con su búfer todavía puesto.
function subido() {
  const datos = this._arreglo,
    v = this.vuelta,
    bufer = gl && !gl.isContextLost() && gl.getParameter(v.indice ? gl.ELEMENT_ARRAY_BUFFER_BINDING : gl.ARRAY_BUFFER_BINDING);
  if (!bufer || !datos) return;
  cuenta.sueltos++;
  cuenta.bytes += datos.byteLength;
  v.ctx = gl;
  v.bufer = bufer;
  v.Tipo = datos.constructor;
  v.n = datos.length;
  this._arreglo = null;
}
function vuelve(atributo) {
  const { ctx, bufer, Tipo, n, indice } = atributo.vuelta,
    v = new Tipo(n);
  // Con el búfer ya borrado (geometría descartada) no hay de dónde: quedan ceros.
  if (!ctx.isContextLost() && ctx.isBuffer(bufer)) {
    // El índice no se puede poner en otro lado que en el suyo: sin un VAO puesto, para no cambiarle el índice al que esté.
    const donde = indice ? ctx.ELEMENT_ARRAY_BUFFER : ctx.COPY_READ_BUFFER,
      vao = indice && ctx.getParameter(ctx.VERTEX_ARRAY_BINDING);
    if (vao) ctx.bindVertexArray(null);
    const antes = ctx.getParameter(indice ? ctx.ELEMENT_ARRAY_BUFFER_BINDING : ctx.COPY_READ_BUFFER_BINDING);
    ctx.bindBuffer(donde, bufer);
    ctx.getBufferSubData(donde, 0, v);
    ctx.bindBuffer(donde, antes);
    if (vao) ctx.bindVertexArray(vao);
  }
  cuenta.leidos++;
  return (atributo._arreglo = v);
}

function marca(a, indice) {
  if (!a || a.vuelta || !a.array || a.array.byteLength < CHICO) return;
  if (a.isInterleavedBufferAttribute || a.isInstancedBufferAttribute || a.usage !== T.StaticDrawUsage || a.version) return;
  // Alguien ya le puso su propio aviso (lod.js).
  if (a.onUploadCallback !== T.BufferAttribute.prototype.onUploadCallback) return;
  a.vuelta = { indice, ctx: null, bufer: null, Tipo: null, n: 0 };
  a.onUpload(subido);
}
/** Todo lo quieto que haya en `root`. Las esferas se calculan antes: three las saca de los vértices la primera vez que dibuja. */
export function soltar(root) {
  if (!gl) return;
  root?.traverse((o) => {
    const g = o.geometry;
    if (!g?.attributes || !(o.isMesh || o.isLine || o.isPoints) || o.userData.conArreglos) return;
    // Las formas que se repiten son pocas y se vuelven a usar en la tesela que sigue; las de esqueleto miden su caja con los vértices.
    if (o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh || o.userData.shared) return;
    if (!g.boundingSphere && g.attributes.position) g.computeBoundingSphere();
    for (const k in g.attributes) marca(g.attributes[k], false);
    marca(g.index, true);
    if (g.attributes.position?.vuelta && !g.attributes.position.vuelta.bufer) espera.push({ o, desde: turno });
  });
}

// three sube una malla la primera vez que entra en cuadro. Lo que queda atrás de la cámara (en Laferrere, 185 MB) no se soltaba nunca y, al
// girar, subía todo junto. Acá se sube de a poco con el juego andando: una malla suplente con cada geometría y un material que no se ve, así
// three manda los vértices y no dibuja nada.
const espera = []; // { o: malla con vértices sin subir, desde: en qué cuadro se anotó }
const ESPERA = 120; // cuadros: lo que se ve sube solo, y lo que recién se armó puede no estar todavía en la escena
let turno = 0;
const SUPLENTES = 12;
let tarima = null;
/** Sube hasta `mb` de lo que falta. Una vez por cuadro. Devuelve los bytes subidos. */
export function subeDeAPoco(renderer, mb = 1.5) {
  turno++;
  if (!gl || !espera.length || turno - espera[0].desde < ESPERA) return 0;
  if (!tarima) {
    const escena = new T.Scene(),
      material = new T.MeshBasicMaterial({ visible: false });
    escena.matrixWorldAutoUpdate = false;
    tarima = { escena, camara: new T.Camera(), destino: new T.WebGLRenderTarget(1, 1, { depthBuffer: false }), nada: new T.BufferGeometry() };
    for (let k = 0; k < SUPLENTES; k++) {
      const m = new T.Mesh(tarima.nada, material);
      m.frustumCulled = false;
      escena.add(m);
    }
  }
  const puestos = tarima.escena.children;
  let n = 0,
    bytes = 0;
  // Las que ya entraron en cuadro, o cuya tesela se descartó, sólo se tachan.
  for (let vistas = 0; espera.length && n < SUPLENTES && bytes < mb * 1e6 && vistas < 400 && turno - espera[0].desde >= ESPERA; vistas++) {
    const { o } = espera.shift(),
      P = o.geometry.attributes.position;
    if (!P?.vuelta || P.vuelta.bufer || !enEscena(o)) continue;
    for (const k in o.geometry.attributes) if (enMemoria(o.geometry.attributes[k])) bytes += o.geometry.attributes[k].array.byteLength;
    puestos[n++].geometry = o.geometry;
  }
  if (!n) return 0;
  const antes = renderer.getRenderTarget();
  renderer.setRenderTarget(tarima.destino);
  renderer.render(tarima.escena, tarima.camara);
  renderer.setRenderTarget(antes);
  for (const m of puestos) m.geometry = tarima.nada;
  return bytes;
}
function enEscena(o) {
  while (o.parent) o = o.parent;
  return !!o.isScene;
}
