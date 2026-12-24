// Modelos de la zona: { id: function* (k) { ... } } (herramientas en hitos-kit.js y caba-norte-piezas.js).
import parques from "./caba-norte-parques.js";
import edificios from "./caba-norte-edificios.js";
import iglesias from "./caba-norte-iglesias.js";

export default { ...parques, ...edificios, ...iglesias };
