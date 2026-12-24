// Modelos de la zona: { id: function* (k) { ... } } (herramientas en hitos-kit.js). Un yield cada tanto: ahí puede parar.
// El mismo código arma el completo y el de lejos (Obra, en caba-centro-piezas.js).
import { Obra } from "./caba-centro-piezas.js";
import * as boca from "./caba-centro-boca.js";
import * as palacios from "./caba-centro-palacios.js";
import * as plaza from "./caba-centro-plaza.js";

const doble = (arma) =>
  function* (k) {
    yield* arma(new Obra(k.cerca, true), k);
    yield;
    yield* arma(new Obra(k.lejos, false), k);
  };
export default {
  "casa-rosada": doble(plaza.casaRosada),
  "cabildo-ba": doble(plaza.cabildo),
  "piramide-de-mayo": doble(plaza.piramide),
  "catedral-metropolitana": doble(plaza.catedral),
  bombonera: doble(boca.bombonera),
  caminito: doble(boca.caminito),
  "puente-transbordador": doble(boca.transbordador),
  "puente-de-la-mujer": doble(boca.puenteMujer),
  congreso: doble(palacios.congreso),
  "teatro-colon": doble(palacios.colon),
  "torre-monumental": doble(palacios.torre),
};
