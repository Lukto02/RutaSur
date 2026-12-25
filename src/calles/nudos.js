// Cruces en X sin nudo: el mapa base simplifica las calles derechas y le saca el vértice a las dos, que quedan cruzadas sin saberlo (110 en la
// tesela del centro de Mendoza, 105 en Campana, 102 en Posadas; survey/cruces-x.mjs). Sin nudo no hay esquina: ni cordón redondeado, ni sendas,
// ni semáforo, ni cordón amarillo, y cada calle se gradúa por su lado. Acá se le devuelve el mismo vértice a las dos. Las T las hace `tees`
// (world.js), antes. Sin nada del navegador (nudos.test.js).

const CERCA = 1.5; // m: un vértice a menos de esto ya es el del cruce

/**
 * caminos: [{ p, path: [[x, z], ...] }], se cambian en el lugar. entra(p): si ese camino se cruza a nivel (no autopistas, ramas ni puentes).
 * Devuelve cuántos cruces ató.
 */
export function atarCruces(caminos, entra) {
  const CEL = 48,
    celdas = new Map(),
    pone = new Map(); // camino → [{ k (tramo que se parte), t, at }]
  let n = 0;
  const de = (m, k) => [caminos[m].path[k - 1], caminos[m].path[k]];
  caminos.forEach(({ p, path }, m) => {
    if (!entra(p)) return;
    for (let k = 1; k < path.length; k++) {
      const [[x, z], [u, v]] = de(m, k);
      for (let a = Math.floor(Math.min(x, u) / CEL); a <= Math.floor(Math.max(x, u) / CEL); a++)
        for (let b = Math.floor(Math.min(z, v) / CEL); b <= Math.floor(Math.max(z, v) / CEL); b++) {
          const c = a + "," + b;
          celdas.has(c) ? celdas.get(c).push([m, k]) : celdas.set(c, [[m, k]]);
        }
    }
  });
  const vistos = new Set();
  for (const lista of celdas.values())
    for (let i = 0; i < lista.length; i++)
      for (let j = i + 1; j < lista.length; j++) {
        const [m, k] = lista[i],
          [o, l] = lista[j];
        if (m === o && Math.abs(k - l) < 2) continue;
        const [A, B] = de(m, k),
          [C, D] = de(o, l);
        if (Math.max(A[0], B[0]) < Math.min(C[0], D[0]) || Math.min(A[0], B[0]) > Math.max(C[0], D[0]) || Math.max(A[1], B[1]) < Math.min(C[1], D[1]) || Math.min(A[1], B[1]) > Math.max(C[1], D[1])) continue;
        const rx = B[0] - A[0],
          rz = B[1] - A[1],
          sx = D[0] - C[0],
          sz = D[1] - C[1],
          den = rx * sz - rz * sx,
          la = Math.hypot(rx, rz),
          lb = Math.hypot(sx, sz);
        if (Math.abs(den) < 0.2 * la * lb) continue; // casi paralelas: dos manos que se tocan, no un cruce
        const t = ((C[0] - A[0]) * sz - (C[1] - A[1]) * sx) / den,
          s = ((C[0] - A[0]) * rz - (C[1] - A[1]) * rx) / den;
        if (!(t >= 0 && t <= 1 && s >= 0 && s <= 1)) continue; // así también se va el NaN de un tramo de largo cero
        const clave = [m, k, o, l].join();
        if (vistos.has(clave)) continue; // el mismo par en dos celdas
        vistos.add(clave);
        const x = A[0] + rx * t,
          z = A[1] + rz * t,
          // El vértice que cada uno ya tiene ahí.
          va = t * la < CERCA ? A : (1 - t) * la < CERCA ? B : null,
          vb = s * lb < CERCA ? C : (1 - s) * lb < CERCA ? D : null;
        if (va && vb) {
          if (va[0] === vb[0] && va[1] === vb[1]) continue;
          // Se corre el de adentro de un camino, no la punta donde empalma con el que sigue.
          const punta = (c, q) => q === caminos[c].path[0] || q === caminos[c].path.at(-1);
          if (!punta(o, vb)) [vb[0], vb[1]] = va;
          else if (!punta(m, va)) [va[0], va[1]] = vb;
          else continue;
        } else {
          const at = va || vb || [x, z];
          for (const [c, q, e, ya] of [[m, k, t * la, va], [o, l, s * lb, vb]]) {
            if (ya) continue;
            pone.has(c) || pone.set(c, []);
            pone.get(c).push({ k: q, t: e, at });
          }
        }
        n++;
      }
  // De atrás para adelante, para no correr los índices; dos cruces casi en el mismo punto, uno solo.
  for (const [m, lista] of pone) {
    lista.sort((p, q) => q.k - p.k || q.t - p.t);
    let last = null;
    for (const { k, at } of lista) {
      if (last && Math.hypot(last[0] - at[0], last[1] - at[1]) < CERCA) continue;
      caminos[m].path.splice(k, 0, [at[0], at[1]]);
      last = at;
    }
  }
  return n;
}
