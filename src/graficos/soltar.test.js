import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { execFileSync } from "node:child_process";
import { cuenta, enMemoria as tiene, placa, soltar, subeDeAPoco } from "./soltar.js";

// Una placa de mentira: guarda los bytes de cada búfer, como la de verdad, y sabe devolverlos.
function placaFalsa() {
  const puesto = {},
    gl = {
      ARRAY_BUFFER: 1, ELEMENT_ARRAY_BUFFER: 2, COPY_READ_BUFFER: 3,
      ARRAY_BUFFER_BINDING: 1, ELEMENT_ARRAY_BUFFER_BINDING: 2, COPY_READ_BUFFER_BINDING: 3, VERTEX_ARRAY_BINDING: 9,
      perdida: false, vao: "el de otro",
      isContextLost: () => gl.perdida,
      isBuffer: (b) => !!b.bytes,
      getParameter: (p) => (p === 9 ? gl.vao : (puesto[p] ?? null)),
      bindVertexArray: (v) => (gl.vao = v),
      bindBuffer: (donde, b) => (puesto[donde] = b),
      getBufferSubData: (donde, _, v) => new Uint8Array(v.buffer).set(puesto[donde].bytes),
    };
  // Lo que hace three al subir un arreglo (WebGLAttributes.createBuffer).
  const sube = (a, indice) => {
    const b = { bytes: new Uint8Array(a.array.buffer.slice(0)) };
    gl.bindBuffer(indice ? 2 : 1, b);
    a.onUploadCallback();
    return b;
  };
  return { gl, sube, puesto };
}
const malla = (n = 3000) => {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(Float32Array.from({ length: n }, (_, k) => Math.sin(k) * 50), 3));
  g.setIndex(new T.BufferAttribute(Uint32Array.from({ length: n }, (_, k) => k % (n / 3)), 1));
  return new T.Mesh(g, new T.MeshBasicMaterial());
};

test("lo subido se suelta, y si alguien lo pide vuelve igual byte a byte", () => {
  const { gl, sube, puesto } = placaFalsa(),
    m = malla(),
    { position } = m.geometry.attributes,
    { index } = m.geometry,
    antes = [position.array.slice(), index.array.slice()];
  placa({ getContext: () => gl });
  soltar(m);
  assert.ok(m.geometry.boundingSphere, "la esfera se calcula antes: después no hay vértices");
  assert.ok(tiene(position), "antes de subir no se suelta nada");
  sube(position, false), sube(index, true);
  assert.ok(!tiene(position) && !tiene(index));
  gl.bindBuffer(2, "el índice de otro");
  assert.deepEqual(position.array, antes[0]);
  assert.deepEqual(index.array, antes[1]);
  assert.ok(tiene(position) && tiene(index), "lo leído queda: no se pide a la placa cada vez");
  assert.equal(gl.vao, "el de otro");
  assert.equal(puesto[2], "el índice de otro");
});
test("no se tocan las instancias, los esqueletos, lo que cambia, lo chico ni lo que pide quedarse", () => {
  const { gl, sube } = placaFalsa();
  placa({ getContext: () => gl });
  const queda = (m, a = m.geometry.attributes.position) => (soltar(m), sube(a, false), assert.ok(tiene(a)));
  queda(new T.InstancedMesh(malla().geometry, new T.MeshBasicMaterial(), 4));
  queda(new T.SkinnedMesh(malla().geometry, new T.MeshBasicMaterial()));
  queda(malla(300));
  const cambia = malla(), marcada = malla(), pide = malla(), comun = malla();
  cambia.geometry.attributes.position.setUsage(T.DynamicDrawUsage);
  marcada.geometry.attributes.position.needsUpdate = true;
  pide.userData.conArreglos = true;
  comun.userData.shared = true;
  [cambia, marcada, pide, comun].forEach((m) => queda(m));
});
test("sin placa no se suelta; con la placa perdida o el búfer borrado no revienta", () => {
  const { gl, sube } = placaFalsa(), a = malla(), b = malla();
  placa(null);
  soltar(a), a.geometry.attributes.position.onUploadCallback();
  assert.ok(tiene(a.geometry.attributes.position));
  placa({ getContext: () => gl });
  soltar(b);
  sube(b.geometry.attributes.position, false).bytes = null;
  const n = cuenta.leidos;
  assert.equal(b.geometry.attributes.position.array.length, 3000);
  assert.equal(cuenta.leidos, n + 1);
});
test("un atributo soltado sigue en el modo rápido de V8 y con la forma de los demás", () => {
  // Aparte porque %HasFastProperties necesita la opción de node.
  const guion = `import * as T from "three"; import { placa, soltar, enMemoria } from "./src/graficos/soltar.js";
    placa({ getContext: () => ({ getParameter: () => ({}), isContextLost: () => false }) });
    const m = () => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(3000), 3)); return new T.Mesh(g); }, l = [m(), m()];
    const a = l.map((x) => (soltar(x), x.geometry.attributes.position.onUploadCallback(), x.geometry.attributes.position));
    console.log(!enMemoria(a[0]), %HasFastProperties(a[0]), %HaveSameMap(a[0], a[1]));`;
  assert.equal(execFileSync(process.execPath, ["--allow-natives-syntax", "--input-type=module", "-e", guion], { encoding: "utf8" }).trim(), "true true true");
});

test("lo que nunca entró en cuadro se sube de a poco, sin dibujarlo, y se suelta; lo descartado se tacha", () => {
  const { gl, sube } = placaFalsa(),
    escena = new T.Scene(),
    mallas = Array.from({ length: 40 }, () => malla(60000)); // 240 kB cada una
  placa({ getContext: () => gl });
  for (const m of mallas) escena.add(m), soltar(m);
  escena.remove(mallas[7]);
  let destino = "el de antes", dibujos = 0;
  // Lo que hace three con cada malla a la vista: sube los vértices y, si el material se ve, dibuja.
  const renderer = {
    getRenderTarget: () => destino,
    setRenderTarget: (d) => (destino = d),
    render: (s) => s.children.forEach((m) => {
      const a = m.geometry.attributes.position;
      if (a && a.vuelta && !a.vuelta.bufer) sube(a, false);
      if (m.material.visible) dibujos++;
    }),
  };
  assert.equal(subeDeAPoco(renderer), 0, "recién armadas no: lo que está a la vista sube solo");
  const porCuadro = [];
  for (let k = 0; k < 400; k++) porCuadro.push(subeDeAPoco(renderer));
  const llenos = porCuadro.filter(Boolean);
  assert.ok(Math.max(...llenos) < 2e6 && llenos.length > 5, "repartido: " + llenos);
  mallas.forEach((m, k) => assert.equal(tiene(m.geometry.attributes.position), k === 7, "malla " + k));
  assert.equal(dibujos, 0);
  assert.equal(destino, "el de antes");
});
