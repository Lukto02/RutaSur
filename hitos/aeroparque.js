// Aeroparque Jorge Newbery (formato en hitos.js), en tres partes para que cada una entre en el tope de dibujo. La pista, la plataforma,
// los aviones, los hangares y el cerco no están acá: salen de la regla general (aeropuerto.js). Los modelos, en aeroparque-modelos.js.
// Los ejes de las tres son los de la pista: x hacia el sudeste, -z hacia el río; el origen común (0, 0) es -34.5592, -58.4156.
const CABA = "Ciudad de Buenos Aires",
  RUMBO = 34,
  LAT = -34.5592,
  LON = -58.4156,
  M = 111319.5,
  C = Math.cos((RUMBO * Math.PI) / 180),
  S = Math.sin((RUMBO * Math.PI) / 180);
const ll = (x, z) => [LAT - (x * S + z * C) / M, LON + (x * C - z * S) / M / Math.cos((LAT * Math.PI) / 180)];
/** Centro de cada parte en los ejes comunes. */
export const CENTRO = { "aeroparque-ab": [-70, -330], "aeroparque-c": [180, -330], "aeroparque-cocheras": [360, -308] };
const parte = (id, f, huella, choques) => {
  const [cx, cz] = CENTRO[id],
    [lat, lon] = ll(cx, cz),
    mover = (l) => l.map((q) => ({ ...q, x: q.x - cx, z: q.z - cz }));
  return { id, provincia: CABA, lat, lon, rumbo: RUMBO, plano: false, ...f, mirador: ll(...f.mirador), huella: mover(huella), choques: mover(choques) };
};
export default [
  parte("aeroparque-ab", { nombre: "Aeroparque Jorge Newbery", alto: 13, radio: 1500, cerca: 380, mirador: [-10, -407.4],
    fuente: "OSM vías 324844042 (terminal), 324072249 y 324787761 a 324787774 (Sector B: tres niveles, techo a 13 m), 324072260 (Sector A: un nivel) y las fotos de la obra (ARQA)" },
    [{ x: -115, z: -328, w: 140, d: 70, giro: -4.4 }, { x: 30, z: -332, w: 152, d: 66, giro: 3 }, { x: -222, z: -310, w: 66, d: 70, giro: -35 }],
    [{ x: -114, z: -322, w: 138, d: 50, giro: -4.2 }, { x: 30, z: -328, w: 150, d: 41, giro: 2.5 }, { x: -224, z: -307, w: 56, d: 48, giro: -35 }]),
  parte("aeroparque-c", { nombre: "Aeroparque, Sector C", alto: 40, radio: 2400, cerca: 420, mirador: [120, -403.6],
    fuente: "OSM vías 324072248 (Sector C, siete niveles) y 984945940 (torre de control, 35 m y 14 de diámetro)" },
    [{ x: 180, z: -330, w: 160, d: 64, giro: 4.3 }],
    [{ x: 181, z: -328, w: 152, d: 46, giro: 4.3 }]),
  parte("aeroparque-cocheras", { nombre: "Aeroparque, cocheras", alto: 13, radio: 1200, cerca: 320, mirador: [354, -398.1],
    fuente: "OSM vías 154966054 (cinco niveles, 10,6 m) y 154966048 (cuatro niveles); el reticulado, por foto aérea" },
    [{ x: 313, z: -314, w: 124, d: 46, giro: 8.6 }, { x: 420, z: -297, w: 106, d: 40, giro: 9.6 }],
    [{ x: 314, z: -313, w: 120, d: 38, giro: 8.6 }, { x: 423, z: -295, w: 95, d: 30, giro: 9.6 }]),
];
