// Lugares de prueba de los biomas (README, "Biomas"): un punto sobre una ruta o camino de cada
// (los nuevos, pasados por survey/ruta-cercana.mjs para que el auto aparezca sobre la calzada)
// región, con el rumbo de la cámara. survey/biomas-capturas.mjs saca una captura de cada uno.
export const LUGARES = {
  pergamino: { ll: [-33.861422, -60.448923], rumbo: 90, nota: "camino rural cerca de Pergamino (pampa)" },
  cafayate: { ll: [-25.9545, -65.9395], rumbo: 0, nota: "RN 40 al norte de Cafayate (monte y cardones)" },
  chubut: { ll: [-44.0035, -65.3615], rumbo: 180, nota: "RN 3 en Chubut (estepa patagónica)" },
  bolson: { ll: [-41.3505, -71.5065], rumbo: 180, nota: "RN 40 entre Bariloche y El Bolsón (bosque andino)" },
  misiones: { ll: [-27.0505, -55.2505], rumbo: 45, nota: "RN 12 en Misiones (selva y tierra roja)" },
  delta: { ll: [-33.852875, -58.949204], rumbo: 0, nota: "RN 12 en las islas del Delta" },
  uspallata: { ll: [-32.5905, -69.3505], rumbo: 270, nota: "RN 7 en Uspallata (Cuyo, álamos)" },
  pinamar: { ll: [-37.1305, -56.8805], rumbo: 180, nota: "Pinamar (pueblo)" },
  medanos: { ll: [-37.2105, -56.9605], rumbo: 180, nota: "RP 11 entre Pinamar y Villa Gesell (campo detrás de los médanos)" },
  carilo: { ll: [-37.165, -56.895], rumbo: 180, nota: "Cariló (pinar sobre los médanos)" },
  virasoro: { ll: [-28.0505, -56.0305], rumbo: 0, nota: "RN 14 en Gobernador Virasoro (pueblo)" },
  pinares: { ll: [-28.144917, -56.065742], rumbo: 180, nota: "RN 14 al sur de Virasoro (plantaciones de pino y eucalipto, 7 landuse=forest en la tesela)" },
  eldorado: { ll: [-26.4005, -54.6305], rumbo: 0, nota: "RN 12 en Eldorado (pinos y selva, Misiones)" },
  montecarlo: { ll: [-26.537806, -54.724134], rumbo: 42, nota: "RN 12 entre Montecarlo y Puerto Piray, plantación a 16 m (biomas-bosques.mjs)" },
  ibera: { ll: [-28.5405, -57.1705], rumbo: 90, nota: "RP 40 a Colonia Pellegrini (esteros del Iberá)" },
  chaco: { ll: [-26.5005, -61.1505], rumbo: 270, nota: "RN 16 en el Chaco seco" },
  caldenal: { ll: [-36.9005, -64.4005], rumbo: 180, nota: "RN 35 al sur de Santa Rosa (caldenal)" },
  puna: { ll: [-23.6305, -65.9005], rumbo: 270, nota: "RN 52 cerca de Salinas Grandes (puna)" },
  yungas: { ll: [-24.5305, -65.3705], rumbo: 0, nota: "RN 9, la cornisa entre Jujuy y Salta (yungas)" },
  copina: { ll: [-31.564239, -64.700257], rumbo: 270, nota: "Camino de las Altas Cumbres en Copina (monte serrano)" },
  mendoza: { ll: [-33.0005, -68.8805], rumbo: 180, nota: "Luján de Cuyo (pueblo, con viñedos alrededor)" },
  agrelo: { ll: [-33.118863, -68.889055], rumbo: 184, nota: "fincas de Agrelo, Luján de Cuyo: la ruta asfaltada con un viñedo a 7 m (SUB=vineyard biomas-bosques.mjs)" },
  // Agregados por datos (taludes y relieve lejano).
  mardelplata: { ll: [-38.0055, -57.5426], rumbo: 200, nota: "Mar del Plata: la loma cortada por la calle" },
  andes: { ll: [-33.0005, -68.8805], rumbo: 270, nota: "Mendoza mirando a los Andes (relieve lejano)" },
  bariloche: { ll: [-41.1335, -71.3035], rumbo: 0, nota: "Costanera de Bariloche mirando el Nahuel Huapi (relieve lejano)" },
};
