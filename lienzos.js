// Lienzos 2D en la CPU. Se importa primero en main.js, antes que cualquier módulo que arme texturas.
//
// Qué pasaba: con la GPU (Intel integrada, D3D11), el contexto WebGL se perdía entre 1 y 3 s después del
// primer cuadro completo, aun con sólo 350 MB de memoria de video. Chromium decía "SharedContextState
// context lost via Skia" y reiniciaba el proceso de la GPU.
//
// Por qué: los lienzos 2D se dibujan en la GPU por defecto, con Skia. En el primer cuadro, three sube
// a WebGL de una vez los ~40 lienzos de las texturas (atlas de autos y motos, el atlas regional de
// 1024 × 3840, carteles, ladrillos, nombres de calles), y cada subida es una copia GPU a GPU por Skia.
// Eso es lo que se caía. Con --disable-accelerated-2d-canvas, el mismo lugar anduvo 70 s sin perder
// el contexto. Con este archivo, Escobar y Córdoba a la vez anduvieron 170 s sin perderlo.
//
// Qué se hace: todos los contextos "2d" se piden con willReadFrequently, que en Chromium los deja en la
// CPU. Para texturas que se dibujan una vez y se suben, eso no cuesta nada: el dibujo es el mismo y la
// subida pasa a ser una copia de memoria común. Quien pida otra cosa a propósito la sigue teniendo
// (`{ willReadFrequently: false }`). Los workers no pasan por acá: ortho.worker.js ya pide sus lienzos así.
// README, "Verificación".
for (const C of [globalThis.HTMLCanvasElement, globalThis.OffscreenCanvas]) {
  if (!C) continue;
  const getContext = C.prototype.getContext;
  C.prototype.getContext = function (type, options) {
    return getContext.call(this, type, type === "2d" ? { willReadFrequently: true, ...options } : options);
  };
}
