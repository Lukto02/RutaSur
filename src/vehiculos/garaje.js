// Los autos del garaje: la lista y, de los que se suman, la ficha entera en un solo lugar. Sólo datos y sin importar nada: lo leen los módulos
// del auto, el taller, la física, las picadas, la policía y las herramientas de survey/, cada uno con `suma`.
//
// Para agregar un auto:
//   1. Una entrada en DENSOS y otra en LIVIANOS (survey/autos-ajustes.mjs) → survey/autos-denso.mjs y survey/autos-livianos.mjs dejan
//      public/autos/<id>.glb y <id>-lod.glb, con las piezas ya nombradas (chapa, vidrio, plastico, faro...: DENSO, en models.js).
//   2. La ficha acá abajo.
//   3. Su sonido, en public/sonido/motores.js (corre en el hilo del audio, que no puede importar de src/).
//   4. El crédito, en public/autos/creditos.json.
// garaje.test.js dice qué falta; molde.test.js, estetica.test.js y rigid.test.js prueban que cada pieza del taller calce y que ande como la ficha.
//
// La ficha. Los ejes son los del auto propio: metros, trompa a -z, la derecha +x, el piso en y = 0.
//   nombre, color          los del garaje; tras: después de cuál va en la lista (si no, al final)
//   corto, radio           cómo lo nombran los corredores ("Uno") y la policía ("un Fiat Uno")
//   calle                  con qué tipos de vehicles.js sale en el tránsito y estacionado (hatch, sedan, suv, old...)
//   rival                  lo maneja alguno de los de las picadas (ambiente.js): su liviano baja apenas arranca el juego
//   modelo                 models.js MODELS: largo, ruedas, pasarruedas y patente ("vieja", negra o de tres letras; "mercosur")
//   opticas, escape, aberturas   opticas.js, escapes.js y aberturas.js
//   escobillas             la caja de las que trae el modelo (limpiaparabrisas.js); sin ella se arman
//   motor, tablero         motores.js y tableros.js: la fila, el id de otro auto que lo lleve igual o { como: id, lo que cambia }
//                          (alza: metros que sube el tablero entero, si queda hundido contra el parabrisas)
//   bulones                de la llanta (4 si no se dice)
//   fisica                 physics.js CARS, con las cifras publicadas
//   tanque, carburador     litros (vida.js) y cuánto tose al soltar (escape.js; sin él, a inyección)
//   mide                   lo que tiene que dar en las pruebas: 0 a 100 (s) y 100 a 0 (m) publicados, rolido a 0,7 g (grados) y litros cada 100
export const NUEVOS = {
  // Fiat Uno Mk2 de tres puertas, el 1.3 Fire de calle. La Turbo es un armado del taller (tune.js y estetica.js). Su motor y su tablero ya
  // estaban en motores.js y tableros.js.
  uno: {
    nombre: "Fiat Uno", color: 0xe9ebec, tras: "r12", corto: "Uno", radio: "un Fiat Uno", calle: ["hatch", "old"], rival: true,
    // Tazas de plástico, y sin las leyendas ni los filetes rojos de la Turbo.
    modelo: { L: 3.69, codeWheels: { style: "taza", rim: 0.66 }, trocha: 0.665, arch: { r: 0.322, rear: 0.316 }, plate: ["vieja", 0.647, 0.33] },
    opticas: { tazas: [[0.493, 0.613, 0.128, 0.071]], fondo: 5, guino: [0.623, 0.735, 0.54, 0.69], atras: [0.5, 0.75, 0.7, 0.76], marcha: [0.5, 0.75, 0.643, 0.7], foco: [0.63, 0.575, 0.09, 0.05] },
    escape: { x: -0.549, y: 0.185, z: 1.83, r: 0.021, dir: [0, -0.1, 1] },
    aberturas: {
      // La rejilla de la base del parabrisas queda fija: el capó tiene una muesca en el medio.
      capo: [[-1.734, 0], [-1.727, 0.25], [-1.712, 0.5], [-1.69, 0.622], [-1.4, 0.632], [-0.8, 0.654], [-0.678, 0.658], [-0.705, 0.6], [-0.76, 0.5], [-0.8, 0.395], [-0.94, 0.35], [-0.963, 0.2], [-0.972, 0]], y: [[-1.734, 0.68], [-0.7, 0.9]],
      puerta: [[-0.599, 0.3], [-0.609, 0.52], [-0.607, 0.66], [-0.599, 0.86], [-0.592, 0.91], [-0.551, 0.96], [-0.37, 1.11], [-0.189, 1.255], [-0.13, 1.298], [-0.06, 1.324], [0.1, 1.338], [0.54, 1.345], [0.536, 1.26], [0.52, 0.96], [0.542, 0.85], [0.534, 0.66], [0.509, 0.46], [0.477, 0.3]], eje: -0.6,
    },
    fisica: { m: 920, wb: 2.36, frontW: 0.61, len: 3.69, hcg: 0.55, track: 1.34, r: 0.28, gears: [3.91, 2.24, 1.52, 1.16, 0.95], final: 4.07, cut: 6200, up: 5800,
      torque: [[800, 72], [1500, 90], [2500, 104], [2750, 106], [3500, 103], [4500, 95], [5500, 84], [6200, 70]], cda: 0.72, mu: 0.98, brake: 0.9, bias: 0.72, abs: false, hz: 1.5, damp: 0.4 },
    tanque: 50, carburador: 0.5,
    mide: { t100: 14.5, freno: 50, rolido: [4, 5.2], ciudad: [7, 12], ruta: [6, 8.5] },
  },
  // Fiat 147 Spazio TR (1984 a 1996): 1.3 a árbol de levas en el bloque de la cabeza, carburador y cinco marchas. 60 CV a 6.000 vueltas, 96 Nm a
  // 3.500, 795 kg y 16,3 s de 0 a 100 (Monkey Motor, versión 1987). La rueda de auxilio va en el vano.
  spazio: {
    nombre: "Fiat 147 Spazio", color: 0xe8e2d0, tras: "uno", corto: "147", radio: "un Fiat 147", calle: ["old"],
    modelo: { L: 3.68, ejes: [1.184, -1.08, 0.28], codeWheels: { style: "taza", rim: 0.66 }, arch: { r: 0.348, rear: 0.311 }, plate: ["vieja", 0.57, 0.42] },
    opticas: { tazas: [[0.469, 0.61, 0.112, 0.098]], fondo: 4, guino: [0.587, 0.7, 0.51, 0.712], atras: [0.6, 0.705, 0.56, 0.72], marcha: [0.4, 0.47, 0.56, 0.72], foco: [0.54, 0.64, 0.06, 0.07] },
    escape: { x: 0.53, y: 0.255, z: 1.82, r: 0.017, dir: [0.2, -0.1, 1] },
    aberturas: {
      capo: [[-1.795, 0], [-1.79, 0.35], [-1.765, 0.6], [-1.72, 0.665], [-1.6, 0.695], [-1.2, 0.72], [-0.915, 0.725], [-0.86, 0.695], [-0.845, 0.655], [-0.86, 0.5], [-0.888, 0.3], [-0.905, 0.15], [-0.912, 0]], y: [[-1.795, 0.707], [-0.9, 0.727]],
      puerta: [[-0.665, 0.303], [-0.7, 0.35], [-0.735, 0.44], [-0.748, 0.55], [-0.745, 0.7], [-0.722, 0.885], [-0.66, 0.925], [-0.6, 0.985], [-0.45, 1.135], [-0.32, 1.265], [-0.27, 1.29], [-0.1, 1.297], [0.305, 1.297], [0.313, 1.1], [0.318, 0.9], [0.34, 0.83], [0.338, 0.6], [0.32, 0.45], [0.295, 0.35], [0.25, 0.303]], eje: -0.74,
    },
    motor: { tipo: "simple", filtro: "encima", auxilio: true },
    tablero: {
      como: "uno", epoca: 1986, comba: 0.02, tapiz: { tela: 0x54565a, lado: 0x35373b, puerta: 0x3b3d41, rayas: null, vivo: null, cielo: 0xc4c1b6 },
      lamina: { digital: "#e8e4d8", numeros: "#e8e4d8", km: "071 402", relojes: [{ q: "v", x: 0.072, y: 0, r: 0.05, a0: 3.84, a1: -0.7, max: 180, paso: 20, uni: "km/h", cuenta: 1 }, { q: "r", x: -0.072, y: 0, r: 0.05, a0: 3.84, a1: -0.7, max: 8, paso: 1, rojo: 6.2, uni: "g/min x 1000" },
        { q: "n", x: 0, y: 0.026, r: 0.022, a0: 2.7, a1: 0.44 }, { q: "t", x: 0, y: -0.026, r: 0.022, a0: 2.7, a1: 0.44 }] },
      aguja: 0xe8e4d8, flechas: [[-0.14, 0.03], [0.14, 0.03]], volante: "dosRayos", palanca: { l: 0.23, perilla: "bola" },
    },
    fisica: { m: 875, wb: 2.265, frontW: 0.61, len: 3.68, hcg: 0.55, track: 1.29, r: 0.28, gears: [4.09, 2.24, 1.46, 1.03, 0.86], final: 4.07, cut: 6300, up: 5900,
      torque: [[800, 64], [1500, 82], [2500, 92], [3500, 96], [4500, 91], [5500, 79], [6000, 70], [6300, 60]], cda: 0.78, mu: 0.95, brake: 0.88, bias: 0.72, abs: false, hz: 1.45, damp: 0.38 },
    tanque: 43, carburador: 1,
    mide: { t100: 16.3, freno: 51, rolido: [4, 5.6], ciudad: [6.5, 12], ruta: [6, 9] },
  },
  // Renault 4 GTL: el 1.1 a varillas acostado atrás de la caja, 34 CV a 4.000 vueltas, 72 Nm a 2.500, 720 kg y 120 km/h (Ultimate Specs). El 0 a
  // 100 no está publicado: 26 s es lo que da esa potencia con ese peso. Frena en 54 m (Parabrisas 68, 1966). Las relaciones, de los 26 km/h cada mil
  // vueltas en cuarta. Suspensión larga y blanda: se acuesta más que ninguno.
  r4: {
    nombre: "Renault 4", color: 0xd6a21e, tras: "spazio", corto: "Renault 4", radio: "un Renault 4", calle: ["old"],
    modelo: { L: 3.67, butaca: 0.92, codeWheels: { style: "chapa", rim: 0.66 }, arch: { r: 0.4, rear: 0.36, forro: true }, plate: ["vieja", 0.665, 0.505] },
    opticas: { tazas: [[0.401, 0.683, 0.084, 0.084]], fondo: 1, guino: [0.395, 0.53, 0.465, 0.54], atras: [0.46, 0.555, 0.655, 0.725], foco: [0.507, 0.62, 0.05, 0.04] },
    escape: { x: -0.42, y: 0.225, z: 1.72, r: 0.018, dir: [0, -0.05, 1] },
    aberturas: {
      // El de verdad levanta con la parrilla y para adelante; acá, la tapa sola y como los demás.
      capo: [[-1.7, 0], [-1.7, 0.42], [-1.675, 0.52], [-1.6, 0.575], [-1.2, 0.592], [-0.625, 0.6], [-0.622, 0.4], [-0.622, 0]], y: [[-1.7, 0.785], [-0.622, 0.9]],
      puerta: [[-0.677, 0.318], [-0.682, 0.5], [-0.68, 0.73], [-0.655, 0.82], [-0.605, 0.94], [-0.555, 1.03], [-0.42, 1.21], [-0.31, 1.34], [-0.22, 1.378], [0, 1.392], [0.236, 1.39], [0.232, 1.1], [0.222, 0.85], [0.205, 0.48], [0.2, 0.318]], eje: -0.68,
    },
    motor: "r12",
    tablero: {
      como: "r12", epoca: 1980, comba: 0.01, tapiz: { tela: 0x4b4f55, lado: 0x3a3d42, puerta: 0x43474c, cielo: 0xd2cfc4 }, color: { frente: 0x3a3c3f }, alza: 0.07,
      cuadro: { dy: 0.022 }, // montado arriba de la plancha: más abajo lo tapaba el aro del volante
      lamina: { relojes: [{ q: "v", x: 0, y: 0, r: 0.05, a0: 3.84, a1: -0.7, max: 160, paso: 20, uni: "km/h", cuenta: 1 },
        { q: "luces", x: -0.118, y: 0, r: 0.043, luces: [["#d06a1c", "aceite"], ["#c22a20", "bateria"], ["#c22a20", "freno"], ["#2d62c4", "luces"]] }, { q: "n", x: 0.118, y: 0, r: 0.043, a0: 2.5, a1: 0.64 }] },
    },
    bulones: 3,
    fisica: { m: 800, wb: 2.44, frontW: 0.57, len: 3.67, hcg: 0.57, track: 1.28, r: 0.273, gears: [3.8, 2.06, 1.36, 1.03], final: 3.67, cut: 5200, up: 4850,
      torque: [[700, 54], [1500, 67], [2500, 72], [3200, 68], [4000, 60], [4500, 51], [5200, 38]], cda: 0.78, mu: 0.88, brake: 0.84, bias: 0.72, abs: false, hz: 1.25, damp: 0.34 },
    tanque: 34, carburador: 1,
    mide: { t100: 26, freno: 54, rolido: [5, 8.5], ciudad: [5.5, 10], ruta: [5, 8] },
  },
  // Renault Fuego GTX 2.0, de los primeros hechos acá (1982 a 1987): 110 CV a 5.500 vueltas, 1.050 kg, 11 s de 0 a 100 y 186 km/h (Ultimate Specs y
  // auto-data; la 2.2 de 1988 le dio 11,28 s y 187,6 a Parabrisas). El motor, a lo largo, adelante del eje.
  fuego: {
    nombre: "Renault Fuego", color: 0xb0222a, tras: "r12", corto: "Fuego", radio: "un Renault Fuego", calle: ["old"],
    modelo: { L: 4.36, butaca: 1.17, codeWheels: { style: "calada", rim: 0.7 }, arch: { r: 0.352, rear: 0.326 }, plate: ["vieja", 0.703, 0.42] },
    opticas: { tazas: [[0.523, 0.631, 0.134, 0.083]], fondo: 4, guino: [0.654, 0.765, 0.545, 0.715], atras: [0.55, 0.73, 0.6, 0.665], marcha: [0.42, 0.55, 0.6, 0.665], foco: [0.52, 0.72, 0.1, 0.045] },
    escape: { x: -0.5, y: 0.25, z: 2.06, r: 0.021, dir: [0, -0.05, 1] },
    aberturas: {
      capo: [[-2.075, 0], [-2.05, 0.3], [-1.995, 0.5], [-1.935, 0.65], [-1.885, 0.69], [-1.5, 0.712], [-0.875, 0.73], [-0.862, 0.655], [-0.915, 0.55], [-0.965, 0.4], [-1, 0.2], [-1.01, 0]], y: [[-2.075, 0.695], [-0.86, 0.79]],
      puerta: [[-0.712, 0.316], [-0.722, 0.45], [-0.728, 0.58], [-0.718, 0.7], [-0.705, 0.8], [-0.7, 0.855], [-0.63, 0.885], [-0.45, 1.01], [-0.25, 1.14], [-0.1, 1.23], [0, 1.246], [0.434, 1.246], [0.434, 0.835], [0.475, 0.8], [0.488, 0.7], [0.486, 0.5], [0.485, 0.316]], eje: -0.72,
    },
    motor: { atras: true, tipo: "simple", filtro: "cacerola", ventilador: "correa" },
    tablero: {
      como: "uno", epoca: 1985, comba: 0.03, alza: 0.07, tapiz: { tela: 0x5a5048, lado: 0x2f2d2c, puerta: 0x383533, rayas: null, vivo: null, cielo: 0xbdb8ad }, color: { arriba: 0x252526, frente: 0x2e2e30, abajo: 0x29292b },
      lamina: { digital: "#ffb35c", numeros: "#efece2", relojes: [{ q: "r", x: -0.072, y: 0, r: 0.05, a0: 3.84, a1: -0.7, max: 7, paso: 1, rojo: 6, uni: "g/min x 1000" }, { q: "v", x: 0.072, y: 0, r: 0.05, a0: 3.84, a1: -0.7, max: 220, paso: 20, uni: "km/h", cuenta: 1 },
        { q: "n", x: 0, y: 0.026, r: 0.022, a0: 2.7, a1: 0.44 }, { q: "t", x: 0, y: -0.026, r: 0.022, a0: 2.7, a1: 0.44 }] },
      agujas: [["v", 1], ["r", 0]], aguja: 0xf06a2a, flechas: [[-0.14, 0.03], [0.14, 0.03]], volante: "tresRayos", palanca: { l: 0.18, perilla: "pera" },
    },
    fisica: { m: 1130, wb: 2.443, frontW: 0.62, len: 4.36, hcg: 0.52, track: 1.4, r: 0.295, gears: [3.82, 2.18, 1.41, 1.03, 0.82], final: 3.78, cut: 6200, up: 5800,
      torque: [[800, 108], [1500, 138], [2500, 158], [3000, 163], [4000, 158], [5000, 148], [5500, 140], [6200, 112]], cda: 0.76, mu: 1, brake: 1.0, bias: 0.75, abs: false, hz: 1.45, damp: 0.4 },
    tanque: 56, carburador: 0.8,
    mide: { t100: 11, freno: 47, rolido: [3.6, 5.2], ciudad: [8, 14], ruta: [6.5, 10.5] },
  },
  // Peugeot 405 SRi 2.0, el que probó Parabrisas en mayo de 1994: 120 CV, 9,9 s de 0 a 100, 198,7 km/h, 61,7 m de frenada desde 120 y 10,2 km/l en
  // ciudad.
  p405: {
    nombre: "Peugeot 405", color: 0x55606b, tras: "p504", corto: "405", radio: "un Peugeot 405", calle: ["sedan", "old"],
    modelo: { L: 4.41, codeWheels: { style: "siete", rim: 0.66 }, arch: { r: 0.43, rear: 0.4, forro: true }, plate: ["vieja", 0.5, 0.545] },
    opticas: { tazas: [[0.522, 0.681, 0.166, 0.066]], fondo: 4, guino: [0.69, 0.795, 0.615, 0.752], atras: [0.64, 0.79, 0.7, 0.782], marcha: [0.49, 0.64, 0.7, 0.782], foco: [0.6, 0.82, 0.15, 0.035] },
    escape: { x: 0.5, y: 0.275, z: 2.1, r: 0.022, dir: [0, -0.05, 1] },
    aberturas: {
      capo: [[-2.13, 0], [-2.11, 0.3], [-2.06, 0.5], [-2.0, 0.69], [-1.5, 0.707], [-1.0, 0.728], [-0.94, 0.715], [-1.03, 0.5], [-1.09, 0.25], [-1.11, 0]], y: [[-2.13, 0.735], [-0.94, 0.86]],
      puerta: [[-0.862, 0.345], [-0.862, 0.6], [-0.858, 0.8], [-0.85, 0.95], [-0.84, 1.0], [-0.72, 1.09], [-0.5, 1.255], [-0.33, 1.375], [-0.2, 1.42], [0, 1.436], [0.25, 1.44], [0.2, 1.2], [0.145, 0.98], [0.12, 0.8], [0.11, 0.6], [0.11, 0.345]], eje: -0.86,
    },
    motor: { tipo: "simple", filtro: "caja", auxilio: false },
    tablero: {
      como: "corolla", epoca: 1994, tapiz: { tela: 0x4b4f57, lado: 0x33363b, puerta: 0x3b3e44, cielo: 0xbfbdb6 }, color: { arriba: 0x25272a, frente: 0x303338, abajo: 0x2b2d31 },
      perfil: [[-0.13, 0.016, "arriba"], [-0.02, 0.006, "arriba", 0.03], [0, -0.045, "arriba", 0.02], [-0.006, -0.052, "junta"], [-0.004, -0.058, "frente", 0.004], [0.008, -0.15, "frente", 0.02], [-0.01, -0.22, "abajo", 0.02], [-0.1, -0.3, "abajo"]],
      cuadro: { w: 0.4, h: 0.12 }, noche: [1, 0.55, 0.2],
      lamina: { climaFondo: "#1c1d1f", relojes: [{ q: "v", x: 0.062, y: 0, r: 0.051, a0: 3.84, a1: -0.7, max: 220, paso: 20, uni: "km/h", cuenta: 1, linea: 1 }, { q: "r", x: -0.062, y: 0, r: 0.051, a0: 3.84, a1: -0.7, max: 7, paso: 1, rojo: 6.2, uni: "x1000 r/min", linea: 1 },
        { q: "n", x: 0.15, y: 0.026, r: 0.025, a0: 2.4, a1: 0.74 }, { q: "t", x: 0.15, y: -0.026, r: 0.025, a0: 2.4, a1: 0.74 }], testigos: [["aceite", -0.165, 0.03], ["bateria", -0.165, 0.01], ["motor", -0.165, -0.01], ["freno", -0.165, -0.03]] },
      agujas: [["v", 0], ["r", 1]], flechas: [[-0.012, 0.046], [0.012, 0.046]],
    },
    fisica: { m: 1210, wb: 2.67, frontW: 0.61, len: 4.41, hcg: 0.53, track: 1.45, r: 0.3, gears: [3.25, 1.85, 1.29, 0.97, 0.76], final: 4.19, cut: 6500, up: 6100,
      torque: [[800, 112], [1500, 142], [2500, 168], [3500, 174], [4500, 165], [5750, 147], [6500, 118]], cda: 0.68, brake: 1.1, bias: 0.71, abs: false, hz: 1.45, damp: 0.42 },
    tanque: 70,
    mide: { t100: 9.9, freno: 43, rolido: [3.1, 5.2], ciudad: [8, 14], ruta: [6.5, 10.5] },
  },
  // Peugeot 404, el naftero de 1.618 cm³ y 73 CV hecho en Berazategui (Autocosmos). Parabrisas midió 24,3 s de 0 a 100, 147 km/h, 45 m de frenada
  // y 10 km/l en ruta; en 1974, 9,97 en ruta y 7,8 en ciudad.
  p404: {
    nombre: "Peugeot 404", color: 0x9db4b8, tras: "p504", corto: "404", radio: "un Peugeot 404", calle: ["old"],
    modelo: { L: 4.44, codeWheels: { style: "chapa", rim: 0.6 }, trocha: 0.676, arch: { r: 0.41, rear: 0.37, forro: true }, plate: ["vieja", 0.612, 0.41] },
    opticas: { tazas: [[0.668, 0.777, 0.088, 0.088]], fondo: 1, guino: [0.585, 0.75, 0.505, 0.6], atras: [0.63, 0.78, 0.76, 0.915], foco: [0.705, 0.67, 0.05, 0.07] },
    escape: { x: 0.45, y: 0.25, z: 2.12, r: 0.019, dir: [0, -0.05, 1] },
    aberturas: {
      capo: [[-2.17, 0], [-2.16, 0.3], [-2.125, 0.5], [-2.1, 0.54], [-1.8, 0.575], [-1.4, 0.62], [-1.125, 0.64], [-1.12, 0.5], [-1.14, 0.34], [-1.14, 0]], y: [[-2.17, 0.765], [-1.12, 0.89]],
      puerta: [[-0.885, 0.325], [-0.885, 0.6], [-0.885, 0.9], [-0.875, 0.94], [-0.735, 0.952], [-0.69, 1.09], [-0.615, 1.32], [-0.56, 1.345], [-0.3, 1.355], [0.066, 1.358], [0.066, 0.95], [0.062, 0.6], [0.062, 0.325]], eje: -0.885,
    },
    motor: "p504",
    tablero: { como: "p504", epoca: 1968, alza: 0.05, tapiz: { tela: 0x6d3a2c, lado: 0x5a2f24, puerta: 0x66372b },
      // Chapa pintada con el borde acolchado finito, y los tres relojes chicos con el velocímetro primero.
      perfil: [[-0.06, 0.018, "arriba"], [0.004, 0.012, "arriba", 0.022], [0.012, -0.022, "arriba", 0.016], [-0.014, -0.03, "junta", 0.004], [-0.016, -0.13, "madera"], [0, -0.138, "abajo", 0.006], [-0.002, -0.17, "abajo", 0.01], [-0.1, -0.19, "abajo"]], color: { madera: 0x7f9396 },
      cuadro: { w: 0.33, h: 0.108, dy: -0.045, visera: "arco" },
      lamina: { marchas: 4, relojes: [{ q: "v", x: -0.1, y: 0, r: 0.049, a0: 3.84, a1: -0.7, max: 170, paso: 20, uni: "km/h", cuenta: 1 }, { q: "n", x: 0.008, y: 0, r: 0.045, a0: 2.6, a1: 0.54 }, { q: "hora", x: 0.108, y: 0, r: 0.045, a0: 1.57, a1: -4.71 }], testigos: [["aceite", -0.046, -0.044], ["bateria", -0.046, 0.044], ["freno", 0.058, -0.044]] },
      agujas: [["v", 0], ["n", 1]], flechas: [[-0.046, 0.0], [0.058, 0.0]],
    },
    bulones: 3,
    fisica: { m: 1160, wb: 2.65, frontW: 0.54, len: 4.44, hcg: 0.57, track: 1.34, r: 0.3, gears: [4.0, 2.24, 1.44, 1.0], final: 4.2, cut: 5700, up: 5300,
      // Los 73 CV son SAE brutos (medidos con el motor pelado): con eso daba 16 s de 0 a 100. Puestos en el auto rinden unos 52, que son los que dan lo
      // medido por la revista; el garaje muestra los publicados (sae).
      sae: 1.417, litros: 1.618, rinde: 0.78, // da lo de Parabrisas en 1974: 7,8 km/l en ciudad y 10 en ruta
      torque: [[800, 62], [1500, 80], [2500, 90], [3500, 86], [4500, 77], [5400, 67], [5700, 58]], cda: 0.64, mu: 1.03, brake: 1.12, bias: 0.66, abs: false, front: 0, hz: 1.25, damp: 0.34, arbF: 0.05, arbR: 0.12, travel: 0.1 },
    tanque: 50, carburador: 0.8,
    mide: { t100: 24.3, freno: 45, rolido: [4, 8], ciudad: [11, 14.5], ruta: [8.5, 11.5] },
  },
  // Renault 9 GTL 1.6, el que probó Parabrisas contra el Duna en 1994: 82 CV, 12,13 s de 0 a 100, 166,7 km/h, 45,6 m de frenada, 10,98 km/l en
  // ciudad y 14,3 a 100 km/h.
  r9: {
    nombre: "Renault 9", color: 0xb9bdc0, tras: "r12", corto: "Renault 9", radio: "un Renault 9", calle: ["sedan", "old"],
    modelo: { L: 4.06, butaca: 1.07, codeWheels: { style: "taza", rim: 0.68 }, arch: { r: 0.336, rear: 0.33 }, plate: ["vieja", 0.6, 0.36] },
    opticas: { tazas: [[0.492, 0.5855, 0.125, 0.0625]], fondo: 4, guino: [0.632, 0.72, 0.5, 0.67], atras: [0.505, 0.8, 0.594, 0.69], marcha: [0.39, 0.505, 0.594, 0.69], foco: [0.59, 0.553, 0.19, 0.038] },
    escape: { x: -0.527, y: 0.21, z: 1.99, r: 0.02, dir: [0, -0.15, 1] },
    aberturas: {
      capo: [[-1.945, 0], [-1.945, 0.39], [-1.93, 0.55], [-1.87, 0.67], [-1.6, 0.72], [-1.2, 0.752], [-0.94, 0.76], [-0.95, 0.5], [-0.99, 0.39], [-1.005, 0]], y: [[-1.945, 0.665], [-0.94, 0.775]],
      puerta: [[-0.76, 0.29], [-0.79, 0.435], [-0.815, 0.635], [-0.805, 0.715], [-0.775, 0.8], [-0.69, 0.828], [-0.49, 1.01], [-0.27, 1.178], [0.17, 1.178], [0.075, 0.8], [0.05, 0.73], [0.022, 0.65], [0.02, 0.29]], eje: -0.81,
    },
    motor: { tipo: "simple", filtro: "cacerola", auxilio: false },
    // Todo recto: la capilla cuadrada del cuadro, dos relojes grandes y los chicos en el medio.
    tablero: {
      como: "uno", epoca: 1990, comba: 0.015, alza: 0.06, tapiz: { tela: 0x5d636b, lado: 0x3a3d42, puerta: 0x43464b, rayas: null, vivo: null, cielo: 0xc2bfb6 }, color: { arriba: 0x2a2c2f, frente: 0x35373a, abajo: 0x303235 },
      cuadro: { w: 0.37, h: 0.118 },
      lamina: { digital: "#e9ecef", numeros: "#e9ecef", relojes: [{ q: "v", x: -0.086, y: 0, r: 0.053, a0: 3.84, a1: -0.7, max: 200, paso: 20, uni: "km/h", cuenta: 1 }, { q: "r", x: 0.086, y: 0, r: 0.053, a0: 3.84, a1: -0.7, max: 7, paso: 1, rojo: 6, uni: "tr/min x 1000" },
        { q: "t", x: 0, y: 0.027, r: 0.023, a0: 2.7, a1: 0.44 }, { q: "n", x: 0, y: -0.027, r: 0.023, a0: 2.7, a1: 0.44 }] },
      agujas: [["v", 0], ["r", 1]], aguja: 0xf2f0e8, flechas: [[-0.16, 0.03], [0.16, 0.03]], volante: "dosRayos", palanca: { l: 0.22, perilla: "pera" },
    },
    bulones: 3,
    fisica: { m: 980, wb: 2.47, frontW: 0.62, len: 4.06, hcg: 0.53, track: 1.37, r: 0.283, gears: [3.72, 2.05, 1.32, 0.97, 0.79], final: 3.87, cut: 6000, up: 5600,
      torque: [[800, 88], [1500, 110], [2500, 124], [3000, 127], [4000, 122], [5000, 115], [5500, 104], [6000, 88]], cda: 0.76, mu: 0.98, brake: 1.0, bias: 0.73, abs: false, hz: 1.4, damp: 0.38 },
    tanque: 47, carburador: 0.8,
    mide: { t100: 12.13, freno: 45.6, rolido: [3.5, 5.6], ciudad: [7, 12.5], ruta: [5.5, 9] },
  },
  // Renault Duster 2.0 4x4, la primera hecha en Brasil (2011 a 2015). Las cifras son las que midió 16 Válvulas: 143 CV, 1.350 kg, 11,68 s de 0 a
  // 100, 178 km/h, 41,7 m de frenada, 8 litros cada 100 a 100 km/h y 11,7 en ciudad.
  duster: {
    nombre: "Renault Duster", color: 0x8c4a26, tras: "corolla", corto: "Duster", radio: "una Renault Duster", calle: ["suv"],
    modelo: { L: 4.32, codeWheels: { style: "siete", rim: 0.62, width: 0.21 }, plate: ["vieja", 0.868, 0.595] },
    opticas: { tazas: [[0.488, 0.788, 0.054, 0.054], [0.629, 0.82, 0.066, 0.058], [0.694, 0.448, 0.044, 0.044]], fondo: 1.25, guino: [0.6, 0.65, 0.888, 0.915], atras: [0.59, 0.76, 0.975, 1.045], marcha: [0.59, 0.76, 0.86, 0.965], foco: [0.67, 1.12, 0.06, 0.07] },
    escape: { x: -0.397, y: 0.402, z: 2.04, r: 0.026, dir: [0, -0.1, 1], trae: true },
    aberturas: {
      capo: [[-2.06, 0], [-2.04, 0.25], [-1.995, 0.46], [-1.84, 0.7], [-1.5, 0.718], [-1.05, 0.72], [-1.06, 0.68], [-1.13, 0.35], [-1.16, 0]], y: [[-2.06, 0.905], [-1.05, 1.03]],
      puerta: [[-0.8, 0.395], [-0.845, 0.5], [-0.872, 0.65], [-0.885, 0.8], [-0.885, 0.985], [-0.8, 1.03], [-0.66, 1.11], [-0.61, 1.235], [-0.5, 1.33], [-0.24, 1.445], [0, 1.5], [0.2, 1.515], [0.245, 1.4], [0.205, 1.15], [0.15, 0.9], [0.135, 0.6], [0.135, 0.41]], eje: -0.88,
    },
    motor: { tipo: "simple", filtro: "caja", auxilio: false },
    // Plástico duro oscuro, la consola gris, tres relojes con aro y las salidas del medio redondeadas.
    tablero: {
      como: "hilux", epoca: 2012, comba: 0.045, tapiz: { tela: 0x3f4247, lado: 0x2c2e32, puerta: 0x35373b, cielo: 0xb6b4ae }, color: { arriba: 0x26272a, frente: 0x2f3134, abajo: 0x2b2d30 },
      perfil: [[-0.13, 0.02, "arriba"], [-0.03, 0.012, "arriba", 0.045], [0.004, -0.04, "arriba", 0.03], [-0.002, -0.046, "junta"], [0.004, -0.05, "frente", 0.004], [0.014, -0.16, "frente", 0.03], [0, -0.25, "abajo", 0.025], [-0.09, -0.32, "abajo"]],
      cuadro: { w: 0.37, h: 0.116, dy: -0.03, visera: "arco" },
      lamina: { marchas: 6, radio: "cd", clima: "perillas", lcd: "#ff9a3c", digital: "#ff9a3c", relojes: [{ q: "v", x: 0, y: 0, r: 0.054, a0: 3.84, a1: -0.7, max: 200, paso: 20, uni: "km/h", cuenta: 1, aro: "#b9bcbf" }, { q: "r", x: -0.116, y: 0, r: 0.046, a0: 3.84, a1: -0.7, max: 7, paso: 1, rojo: 6.2, uni: "x1000 r/min", aro: "#b9bcbf" },
        { q: "n", x: 0.116, y: 0.014, r: 0.036, a0: 2.6, a1: 0.54, aro: "#b9bcbf" }], testigos: [["aceite", 0.09, -0.04], ["bateria", 0.108, -0.04], ["motor", 0.126, -0.04], ["freno", 0.144, -0.04]] },
      agujas: [["v", 0], ["r", 1]], noche: [1, 0.6, 0.25], flechas: [[-0.062, 0.046], [0.062, 0.046]], palanca: { l: 0.18, perilla: "pomo", fuelle: 1 }, volante: "cuatroBajo",
    },
    // publicada: el par va rebajado para dar los tiempos medidos (acá la caja no pierde nada); el garaje muestra los 143 CV de la revista.
    fisica: { publicada: 1.134, m: 1425, wb: 2.67, frontW: 0.58, len: 4.32, hcg: 0.64, track: 1.56, r: 0.337, gears: [4.45, 2.59, 1.69, 1.17, 0.87, 0.67], final: 4.12, cut: 6400, up: 6000,
      torque: [[800, 104], [1500, 134], [2500, 156], [3750, 172], [4500, 168], [5750, 154], [6400, 124]], cda: 0.96, muDirt: 0.88, brake: 1.25, front: 0.6, hz: 1.5, damp: 0.42, arbF: 0.1, tall: 1.7, travel: 0.12 },
    tanque: 50,
    mide: { t100: 11.68, freno: 41.7, rolido: [3, 6], ciudad: [9, 15], ruta: [7, 11] },
  },
  // Fiat Argo 1.8 E.torQ. Medido por Autotest: 130 CV, 1.207 kg, 10,6 s de 0 a 100, 41,6 m de frenada, 7,6 litros cada 100 a 100 km/h y 10,9 en ciudad.
  argo: {
    nombre: "Fiat Argo", color: 0x2b4fb0, tras: "uno", corto: "Argo", radio: "un Fiat Argo", calle: ["hatch"],
    modelo: { L: 4, ejes: [1.177, -1.346, 0.31], codeWheels: { style: "doble", rim: 0.68, width: 0.195 }, trocha: 0.74, arch: { r: 0.36 }, plate: ["mercosur", 0.495, 0.5] },
    opticas: { tazas: [[0.51, 0.7, 0.045, 0.04], [0.635, 0.755, 0.07, 0.055], [0.51, 0.385, 0.042, 0.042]], fondo: 0, guino: [0.405, 0.45, 0.68, 0.735], atras: [0.602, 0.705, 0.89, 0.94], marcha: [0.5, 0.6, 0.88, 0.945], foco: [0.71, 0.965, 0.07, 0.04] },
    escape: { x: 0.41, y: 0.312, z: 1.95, r: 0.03, dir: [0, 0, 1], trae: true },
    aberturas: {
      capo: [[-1.955, 0], [-1.945, 0.2], [-1.905, 0.39], [-1.8, 0.53], [-1.63, 0.66], [-1.5, 0.708], [-1.3, 0.728], [-1.05, 0.738], [-0.97, 0.715], [-0.95, 0.665], [-1.01, 0.57], [-1.09, 0.4], [-1.14, 0.2], [-1.15, 0]], y: [[-1.955, 0.735], [-0.95, 0.93]],
      puerta: [[-0.69, 0.297], [-0.705, 0.42], [-0.72, 0.6], [-0.725, 0.8], [-0.72, 0.95], [-0.715, 1.03], [-0.68, 1.085], [-0.5, 1.22], [-0.3, 1.345], [-0.1, 1.41], [0.1, 1.435], [0.415, 1.44], [0.38, 1.24], [0.335, 1.03], [0.3, 0.9], [0.27, 0.6], [0.24, 0.4], [0.24, 0.325]], eje: -0.72,
    },
    motor: { tipo: "doble", filtro: "caja", auxilio: false },
    // La pantalla parada en el medio, la franja de lado a lado y los dos relojes con el visor entre medio.
    tablero: {
      como: "hilux", epoca: 2019, comba: 0.055, tapiz: { tela: 0x33363a, lado: 0x25272a, puerta: 0x2c2e31, cielo: 0xa9a8a4 },
      perfil: [[-0.13, 0.02, "arriba"], [-0.035, 0.004, "arriba", 0.05], [-0.014, -0.034, "arriba", 0.02], [-0.02, -0.04, "junta"], [-0.018, -0.046, "banda"], [-0.014, -0.1, "banda", 0.004], [-0.018, -0.104, "junta"], [0.012, -0.112, "frente", 0.012], [0.014, -0.16, "frente", 0.02], [0, -0.24, "abajo", 0.03], [-0.09, -0.31, "abajo"]],
      color: { arriba: 0x232427, frente: 0x2a2c2f, banda: 0x5d6168, abajo: 0x27292c },
      cuadro: { w: 0.32, h: 0.112, dy: -0.028, visera: "arco" },
      lamina: { marchas: 5, radio: "pantalla", clima: "teclas", lcd: "#e8eef5", digital: "#e8eef5", pantalla: "#0a0d12", relojes: [{ q: "v", x: 0.1, y: 0, r: 0.049, a0: 3.84, a1: -0.7, max: 220, paso: 20, uni: "km/h", cuenta: 1, aro: "#8f959b" }, { q: "r", x: -0.1, y: 0, r: 0.049, a0: 3.84, a1: -0.7, max: 8, paso: 1, rojo: 6.3, uni: "x1000 rpm", aro: "#8f959b" }],
        testigos: [["aceite", -0.024, -0.044], ["bateria", -0.008, -0.044], ["motor", 0.008, -0.044], ["freno", 0.024, -0.044]] },
      agujas: [["v", 0], ["r", 1]], aguja: 0xff3b2a, noche: [1, 0.95, 0.9], flechas: [[-0.03, 0.044], [0.03, 0.044]],
      centro: [["tablet", 0, 0.012, 0.2, 0.108], ["clima", 0, -0.2, 0.2, 0.05]], salidas: [["rect", -0.056, -0.074, 0.098, 0.04], ["rect", 0.056, -0.074, 0.098, 0.04], ["redonda", -0.88, -0.074, 0.08], ["redonda", 0.88, -0.074, 0.08]],
      palanca: { l: 0.15, perilla: "pomo", fuelle: 1 }, volante: "tresRayos",
    },
    // publicada: 130 CV; ver la Duster.
    fisica: { publicada: 1.03, m: 1285, wb: 2.521, frontW: 0.63, len: 4, hcg: 0.54, track: 1.48, r: 0.31, gears: [3.73, 2.05, 1.36, 1.03, 0.79], final: 4.2, cut: 6300, up: 5900,
      torque: [[800, 105], [1500, 140], [2500, 166], [3750, 180], [4500, 177], [5250, 169], [6300, 130]], cda: 0.74, brake: 1.28, hz: 1.6, damp: 0.42, arbF: 0.04, rc: 0.04 },
    tanque: 48,
    mide: { t100: 10.6, freno: 41.6, rolido: [2, 4.5], ciudad: [8, 14], ruta: [6, 10] },
  },
};

/** Lo que se maneja: [id, color, nombre]. */
export const GARAGE = [
  ["gol", 0xffae06, "Volkswagen Gol"],
  ["p208", 0xb3272d, "Peugeot 208"],
  ["r12", 0x6f8fa8, "Renault 12"],
  ["corolla", 0x2b2f36, "Toyota Corolla"],
  ["hilux", 0xd9dadb, "Toyota Hilux"],
  ["p504", 0x1f3a63, "Peugeot 504"],
  ["furgon", 0xe9ebec, "Furgón"],
];
for (const [id, { color, nombre, tras }] of Object.entries(NUEVOS)) {
  const i = GARAGE.findIndex(([n]) => n === tras);
  GARAGE.splice(i < 0 ? GARAGE.length : i + 1, 0, [id, color, nombre]);
}
export const PROPIOS = GARAGE.map(([id]) => id);

// Lo de `a` con los cambios de `b`: null saca, las listas van enteras, y un color a secas toma el material del que reemplaza (interior-malla.js, de).
const MATERIAL = 0x1000000;
function mezcla(a, b) {
  const o = { ...a };
  for (const [k, v] of Object.entries(b)) {
    if (v === null) delete o[k];
    else if (v && typeof v === "object" && !Array.isArray(v)) o[k] = mezcla(a[k] || {}, v);
    else o[k] = typeof v === "number" && v < MATERIAL && typeof a[k] === "number" && a[k] >= MATERIAL ? v + Math.floor(a[k] / MATERIAL) * MATERIAL : v;
  }
  return o;
}
/**
 * Agrega a `tabla` el `campo` de cada ficha, sobre `base`. Si dice el id de otro auto, lleva la fila de ese; si dice { como: id, ... }, la de ese con
 * los cambios. Devuelve la tabla.
 */
export function suma(tabla, campo, base) {
  for (const [id, f] of Object.entries(NUEVOS)) {
    const v = f[campo];
    if (v?.como) { const { como, ...cambios } = v; tabla[id] = mezcla(tabla[como], cambios); }
    else if (v !== undefined) tabla[id] = typeof v === "string" && typeof tabla[v] === "object" ? tabla[v] : base ? { ...base, ...v } : v;
  }
  return tabla;
}
