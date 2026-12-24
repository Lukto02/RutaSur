// Modelos de la zona: { id: function* (k) { ... } } (herramientas en hitos-kit.js). Un yield cada tanto: ahí puede parar.
import catedral from "./cuyo-noa-salta.js";
import tucuman from "./cuyo-noa-tucuman.js";
import monumentos from "./cuyo-noa-monumentos.js";
export default { ...catedral, ...tucuman, ...monumentos };
