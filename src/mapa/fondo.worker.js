// Lo que se baja y se decodifica para una tesela sin tocar la escena, fuera del hilo principal (fondo.js):
// - dem: el modelo de elevación z12 ya filtrado (dem.js, conditionDem: 160 a 180 ms por tesela de 512 px).
// - gba: los edificios de GlobalBuildingAtlas (gba.js: descomprimir y leer cada grupo del parquet, 60 a 130 ms).
// - places: los comercios de Overture (places.js, unos 50 ms).
// Las cuentas son las mismas funciones que correrían en la página.
import { loadDem } from "../terreno/dem.js";
import { gbaFootprints } from "./gba.js";
import { places } from "./places.js";
import { packHouses } from "./fondo.js";

const jobs = {
  dem: async (...args) => {
    const r = await loadDem(...args);
    return [r, [r.h.buffer]];
  },
  gba: async (...args) => {
    const r = packHouses(await gbaFootprints(...args));
    return [r, r ? [r.at.buffer, r.xz.buffer, r.data.buffer] : []];
  },
  places: async (...args) => [await places(...args), []],
};
onmessage = async ({ data: { id, kind, args } }) => {
  try {
    const [result, transfer] = await jobs[kind](...args);
    postMessage({ id, result }, transfer);
  } catch (e) {
    postMessage({ id, error: String(e?.message || e) });
  }
};
