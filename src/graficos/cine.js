// Lo que sólo tiene el perfil Ultra ("Efectos de cine", graficos.js `efectos`). En los demás perfiles no se compila: el programa
// tiene que quedar idéntico al de siempre.
//
// Uso en un material (después de cualquier otro onBeforeCompile):
//   conCine(material, (shader) => { shader.fragmentShader = shader.fragmentShader.replace(...) }, "vidrios");
// `on` cambia sólo mientras se compila y al aplicar el perfil (main.js, luces y aplica). No leerlo en cada cuadro para decidir
// un programa. Para lo que no es un material (post.js, mallas extra) está G.cine en main.js y `cine.on` al dibujar.
export const cine = { on: false, v: 0 };
/** Suma `cambio(shader, renderer)` sólo en Ultra; `nombre` va en la clave del programa: uno por cambio distinto. */
export function conCine(material, cambio, nombre) {
  const antes = material.onBeforeCompile,
    clave = material.customProgramCacheKey;
  let suyos = null;
  material.onBeforeCompile = function (shader, renderer) {
    antes?.call(this, shader, renderer);
    // Lo que sumó en Ultra queda puesto también en los demás: al volver a un programa ya compilado three no llama acá y usa los uniforms
    // de la última compilación. Sin esto faltaban, los samplers caían en la unidad 0 y el objeto no se dibujaba (INVALID_OPERATION).
    if (!cine.on) return void (suyos && Object.assign(shader.uniforms, suyos));
    const base = { ...shader.uniforms };
    cambio.call(this, shader, renderer);
    suyos = Object.fromEntries(Object.entries(shader.uniforms || {}).filter(([k, u]) => base[k] !== u));
  };
  material.customProgramCacheKey = function () {
    // La de fábrica es el texto de onBeforeCompile: con la envoltura sería igual para todos y se mezclarían los programas.
    const propia = clave !== DE_FABRICA(material) ? clave.call(this) : String(antes);
    return propia + (cine.on ? "|cine-" + nombre : "");
  };
  return material;
}
const DE_FABRICA = (m) => Object.getPrototypeOf(m).customProgramCacheKey;
/** Prende o apaga y hace que cada material busque su otro programa, ya compilado (three no mira la clave si no cambia la versión). */
export function aplicaCine(on, escenas) {
  if (cine.on === on && !escenas) return;
  cine.on = on;
  cine.v++;
  const vistos = new Set();
  for (const e of escenas || [])
    e.traverse((m) => {
      for (const x of Array.isArray(m.material) ? m.material : m.material ? [m.material] : [])
        if (!vistos.has(x) && (vistos.add(x), x.customProgramCacheKey !== DE_FABRICA(x))) x.needsUpdate = true;
    });
}
