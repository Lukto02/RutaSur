// Los módulos del auto, por importación fija: con import(variable) vite les agrega ?import, y NIGHT venía de otra copia de models.js que la
// que usa car.js: de noche los faros salían apagados en la vitrina y en el juego no.
export { makeCar } from "../../src/vehiculos/car.js";
export * as modelos from "../../src/vehiculos/models.js";
export * as cineAutos from "../../src/graficos/cine-autos.js";
export { damage, repair, chapaDe } from "../../src/choques/damage.js";
export { tuned, STOCK } from "../../src/taller/tune.js";
export { cine, aplicaCine } from "../../src/graficos/cine.js";
