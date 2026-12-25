// Cartel que se lee de los dos lados: dos caras espalda con espalda. Una sola cara con DoubleSide muestra el texto en
// espejo desde atrás (las paradas de colectivo de todo el país decían "PARADA" al revés).
import * as T from "three";

export function dobleFaz(ancho, alto, espesor = 0.01) {
  const g = new T.BufferGeometry(), x = ancho / 2, y = alto / 2, z = espesor / 2;
  g.setAttribute("position", new T.Float32BufferAttribute(
    [-x, y, z, x, y, z, -x, -y, z, x, -y, z, x, y, -z, -x, y, -z, x, -y, -z, -x, -y, -z], 3));
  g.setAttribute("normal", new T.Float32BufferAttribute([1, 1, 1, 1, -1, -1, -1, -1].flatMap((n) => [0, 0, n]), 3));
  g.setAttribute("uv", new T.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 0], 2));
  g.setIndex([0, 2, 1, 2, 3, 1, 4, 6, 5, 6, 7, 5]);
  return g;
}
