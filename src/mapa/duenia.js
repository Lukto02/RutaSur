// Lo que está justo en el borde lo arman dos teselas. Si lo decide la que llega primero, el mismo lugar sale distinto según qué descarga
// terminó antes (en Córdoba, una estación miraba a otra calle y el suelo de al lado cambiaba 1 cm entre dos cargas iguales). Lo decide
// siempre la tesela que lo contiene, con sus calles.
/** Tesela que contiene (x, z). ox, oz: la tesela del origen del mundo (World.x, World.z); S: lo que mide una. */
export const duenia = (x, z, ox, oz, S) => [Math.floor(x / S + ox), Math.floor(z / S + oz)];
/** Calles que no van bajo tierra de la capa `transportation`, en unidades del mundo: [{ path, w, kind }], como las pide orientar(). */
export function callesDeCapa(capa, X, Z, S, anchos) {
  const out = [];
  for (let n = 0; n < (capa?.length || 0); n++) {
    const f = capa.feature(n), p = f.properties;
    if (f.type !== 2 || !anchos[p.class] || p.brunnel === "tunnel") continue;
    for (const r of f.loadGeometry()) out.push({ path: r.map((q) => [X + (q.x * S) / capa.extent, Z + (q.y * S) / capa.extent]), w: anchos[p.class], kind: p.class });
  }
  return out;
}
