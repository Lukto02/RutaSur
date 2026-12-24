// Modelos de la zona: { id: function* (k) { ... } } (herramientas en hitos-kit.js y patagonia-nea-piezas.js).
import bariloche from "./patagonia-nea-bariloche.js";
import monumentos from "./patagonia-nea-monumentos.js";
import puentes from "./patagonia-nea-puentes.js";
export default { ...bariloche, ...monumentos, ...puentes };
