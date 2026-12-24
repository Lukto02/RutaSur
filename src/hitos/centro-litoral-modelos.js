// Modelos de la zona: { id: function* (k) { ... } } (herramientas en hitos-kit.js y centro-litoral-piezas.js).
import rosario from "./centro-litoral-rosario.js";
import zarate from "./puente-zarate.js";
import laPlata from "./centro-litoral-laplata.js";
import marDelPlata from "./centro-litoral-mdp.js";
import cordoba from "./centro-litoral-cordoba.js";
export default { ...rosario, ...zarate, ...laPlata, ...marDelPlata, ...cordoba };
