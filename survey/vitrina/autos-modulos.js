// Los módulos del auto, por importación fija: con import(variable) vite les agrega ?import, y NIGHT venía de otra copia de models.js que la
// que usa car.js: de noche los faros salían apagados en la vitrina y en el juego no.
export { makeCar } from "../../car.js";
export * as modelos from "../../models.js";
export * as cineAutos from "../../cine-autos.js";
export { damage, repair, chapaDe } from "../../damage.js";
export { tuned, STOCK } from "../../tune.js";
export { cine, aplicaCine } from "../../cine.js";
