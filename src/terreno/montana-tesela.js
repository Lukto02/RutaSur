// La montaña de una tesela: junta el plan (montana-plan.js) con el dibujo (montana-vista.js). Lo llama world.js, a trozos.
import { planMontana } from "./montana-plan.js";
import { PRENDIDA } from "./roca.js";
import { dibujarMontana, tonoDeFoto } from "./montana-vista.js";

const SECO = new Set(["monte", "estepa", "puna", "altosAndes"]);
/** Devuelve { plan, postes: rejilla de lo que choca (como postGrid de world.js) }. */
export function* montanaDeTesela({ X, Z, S, i, j, roads, height, suelo, relief, bioma, img, group, muros, muro, color, libre }) {
  if (!PRENDIDA) return null;
  const inside = (x, z) => x >= X && x < X + S && z >= Z && z < Z + S,
    ve = (x, z) => {
      const y = suelo?.(x, z);
      return Number.isFinite(y) ? y : height(x, z) - 0.16;
    },
    plan = yield* planMontana({
      roads, height, suelo: ve, inside, libre, geo: bioma.geo, muros: muros ?? [], seco: SECO.has(bioma.id),
      enAgua: (x, z) => !!relief.agua && relief.agua.orilla(x, z) > -0.3,
      arroyos: relief.streams ?? [], vados: relief.vados, semilla: Math.imul(i, 73856093) ^ Math.imul(j, 19349663),
    });
  yield* dibujarMontana({ plan, group, geo: bioma.geo, tono: tonoDeFoto(img, { X, Z, S }, bioma.geo), height, suelo: ve, muro, color });
  const postes = new Map();
  for (const [x, z, r] of plan.choca) {
    const k = Math.floor(x / 16) + "," + Math.floor(z / 16);
    if (!postes.has(k)) postes.set(k, []);
    postes.get(k).push([x, z, r, null]);
  }
  return { plan, postes };
}
