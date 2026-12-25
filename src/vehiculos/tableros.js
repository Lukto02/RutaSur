// El puesto de manejo de cada modelo: la forma del tablero, los relojes, las salidas de aire, el centro, la guantera, la consola, el volante y la época.
// Cada uno está hecho mirando fotos del auto de verdad (docs/ronda/autos.md) y sin su marca. Arma sobre una Malla (interior-malla.js), en los ejes del
// auto: la trompa a -z y la derecha +x. `tablero` devuelve en P lo que después se mueve: agujas, flechas, palanca.
import * as T from "three";
import { contorno, de, marco4, MAT, suave, V } from "./interior-malla.js";
import { ICONOS, LUGAR } from "./lamina.js";
import { suma } from "./garaje.js";

const { plastico, satinado, tela, cuerina, metal, goma, alfombra, madera, laca, cuero, lamina, digito } = MAT,
  NEGRO = de(plastico, 0x26282b),
  HONDO = de(goma, 0x0a0b0c),
  CROMO = de(metal, 0xc9ccd0),
  // Las agujas de siempre: de las siete y media a las cuatro y media.
  A0 = Math.PI + 0.7,
  A1 = -0.7;

/** Lo de cada uno. Los colores son lo que devuelve el material a pleno sol: un plástico negro gastado anda por el 4 %, no por el 0,5 %.
 * perfil: del borde de arriba para abajo, [cuánto sale (m, desde `borde`), cuánto baja (desde `tab`), qué es, radio]. */
export const TABLEROS = {
  r12: {
    tapiz: { tela: de(cuerina, 0x6b452f), lado: de(cuerina, 0x55361f), puerta: de(cuerina, 0x68462f), liso: 1, cielo: 0xcfc9b8, manija: 1 },
    epoca: 1978, comba: 0.03,
    perfil: [[-0.05, 0.022, "arriba"], [0.012, 0.012, "arriba", 0.02], [0.018, -0.035, "arriba", 0.018], [-0.022, -0.042, "junta", 0.004], [-0.022, -0.128, "frente"], [0, -0.135, "abajo", 0.006], [-0.004, -0.16, "abajo", 0.01], [-0.11, -0.175, "abajo"]],
    color: { arriba: de(cuerina, 0x222326), frente: de(satinado, 0x6d6f70), abajo: de(plastico, 0x2b2c2f), junta: HONDO },
    cuadro: { w: 0.36, h: 0.112, dy: -0.036, visera: "caja", marco: de(satinado, 0x1d1e21) },
    lamina: { marchas: 4, radio: "dial", clima: "palancas", fuente: "Arial, sans-serif",
      relojes: [{ q: "v", x: 0, y: 0, r: 0.05, a0: A0, a1: A1, max: 180, paso: 20, uni: "km/h", cuenta: 1, aro: "#8a8d90" },
        { q: "luces", x: -0.118, y: 0, r: 0.043, luces: [["#d06a1c", "aceite"], ["#c22a20", "bateria"], ["#c22a20", "freno"], ["#2d62c4", "luces"]] },
        { q: "n", x: 0.118, y: 0, r: 0.043, a0: 2.5, a1: 0.64, aro: "#8a8d90" }] },
    agujas: [["v", 0], ["n", 2]], aguja: 0xf06a2a, flechas: [[-0.062, 0.043], [0.062, 0.043]],
    salidas: [["ranura", -0.12, -0.085, 0.1, 0.03], ["ranura", 0.12, -0.085, 0.1, 0.03], ["ranura", 0.96, -0.085, 0.09, 0.03]],
    centro: [["clima", 0, -0.086, 0.13, 0.036]], consola: { radio: -0.235, alto: 0.08, ancho: 0.2 },
    guantera: { x0: 0.2, x1: 0.92, y: -0.225, h: 0.09, repisa: true },
    palanca: { l: 0.23, perilla: "bola", fuelle: 1 }, volante: "dosRayos", llave: 1,
  },
  p504: {
    tapiz: { tela: de(cuerina, 0x8a6845), lado: de(cuerina, 0x6f5236), puerta: de(cuerina, 0x7b5c3c), liso: 1, cielo: 0xd2ccba, manija: 1 }, cajaAbierta: 1,
    epoca: 1980, comba: 0.025,
    perfil: [[-0.07, 0.02, "arriba"], [0, 0.012, "arriba", 0.03], [0.014, -0.04, "arriba", 0.02], [-0.012, -0.05, "junta", 0.004], [-0.018, -0.075, "madera"], [-0.022, -0.118, "madera"], [0, -0.126, "abajo", 0.006], [0, -0.21, "abajo", 0.02], [-0.1, -0.25, "abajo"]],
    color: { arriba: de(cuerina, 0x232222), frente: de(satinado, 0x2a2826), madera: de(madera, 0x6e4424), abajo: de(cuerina, 0x2b2927), junta: CROMO },
    cuadro: { w: 0.35, h: 0.116, dy: -0.034, visera: "lomo", marco: de(satinado, 0x18181a) },
    lamina: { marchas: 4, radio: "casete", clima: "palancas",
      relojes: [{ q: "n", x: -0.114, y: 0, r: 0.046, a0: 2.6, a1: 0.54 }, { q: "v", x: 0, y: 0, r: 0.053, a0: A0, a1: A1, max: 180, paso: 20, uni: "km/h", cuenta: 1 }, { q: "hora", x: 0.114, y: 0, r: 0.046, a0: 1.57, a1: -4.71 }],
      testigos: [["aceite", -0.06, -0.05], ["bateria", -0.06, 0.05], ["freno", 0.06, -0.05]] },
    agujas: [["v", 1], ["n", 0]], aguja: 0xf2f0e8, aros: CROMO, hondos: true, flechas: [[-0.058, 0.0], [0.058, 0.0]],
    salidas: [["oval", -0.055, -0.088, 0.09, 0.034], ["oval", 0.055, -0.088, 0.09, 0.034], ["oval", -0.9, -0.088, 0.08, 0.034], ["oval", 0.9, -0.088, 0.08, 0.034]],
    centro: [["clima", 0, -0.165, 0.18, 0.05], ["teclas", 0, -0.21, ["luneta", "niebla", "encendedor"]]], consola: { radio: -0.27, alto: 0.09, ancho: 0.21, madera: true },
    guantera: { x0: 0.18, x1: 0.94, y: -0.17, h: 0.085 },
    palanca: { l: 0.2, perilla: "bola", fuelle: 1 }, volante: "clasico", llave: 1,
  },
  // El deportivo de tres puertas de los noventa: repisa recta de lado a lado, cuadro cuadrado con cuentavueltas y manómetro del turbo, radio a casete.
  uno: {
    tapiz: { tela: de(tela, 0x4a4d53), lado: de(tela, 0x2f3236), puerta: de(plastico, 0x3a3d42), rayas: 0x8a3430, vivo: 0x9c2f2a, cielo: 0xb4b3ae, manija: 1 },
    epoca: 1992, comba: 0.03,
    perfil: [[-0.13, 0.014, "arriba"], [-0.075, 0.008, "arriba", 0.012], [-0.085, -0.05, "frente", 0.012], [-0.01, -0.062, "repisa", 0.006], [0.004, -0.052, "frente", 0.004], [0.01, -0.085, "frente", 0.012], [-0.012, -0.21, "abajo", 0.02], [-0.11, -0.29, "abajo"]],
    color: { arriba: de(plastico, 0x2c2e32), frente: de(plastico, 0x36383d), abajo: de(plastico, 0x2e3034), repisa: de(goma, 0x1b1c1e) },
    cuadro: { w: 0.36, h: 0.114, dy: -0.038, visera: "larga", marco: de(satinado, 0x1a1b1e) },
    lamina: { marchas: 5, radio: "casete", clima: "palancas", digital: "#7dff8a", pantalla: "#0c1a0e", fondo: "#0b0c0d", numeros: "#f2e9d0",
      relojes: [{ q: "v", x: 0.046, y: 0, r: 0.05, a0: A0, a1: A1, max: 240, paso: 20, uni: "km/h", cuenta: 1, letra: 0.13 }, { q: "r", x: -0.062, y: 0, r: 0.05, a0: A0, a1: A1, max: 8, paso: 1, rojo: 6.2, uni: "g/min x 1000" },
        { q: "n", x: 0.127, y: 0.025, r: 0.023, a0: 2.7, a1: 0.44 }, { q: "t", x: 0.127, y: -0.027, r: 0.023, a0: 2.7, a1: 0.44 },
        { q: "p", x: -0.143, y: 0.025, r: 0.023, a0: 2.7, a1: 0.44, uni: "bar", dice: "TURBO", quieta: 0.03 }, { q: "p", x: -0.143, y: -0.027, r: 0.023, a0: 2.7, a1: 0.44, uni: "bar", dice: "ACEITE" }],
      testigos: [] },
    agujas: [["v", 0], ["r", 1]], aguja: 0xff5a24, noche: [0.55, 1, 0.5], flechas: [[-0.016, 0.047], [-0.001, 0.047]],
    salidas: [["rect", -0.062, -0.082, 0.1, 0.045], ["rect", 0.062, -0.082, 0.1, 0.045], ["rect", -0.9, -0.09, 0.09, 0.05], ["rect", 0.9, -0.09, 0.09, 0.05]],
    centro: [["marco", 0, -0.175, 0.225, 0.15, de(plastico, 0x232528)], ["radio", 0, -0.142, 0.18, 0.054], ["clima", 0, -0.212, 0.19, 0.055]], consola: { alto: 0.07, ancho: 0.18, vaso: true },
    guantera: { x0: 0.24, x1: 0.9, y: -0.165, h: 0.11 },
    palanca: { l: 0.19, perilla: "pera", fuelle: 1 }, volante: "tresCuero", llave: 1,
  },
  gol: {
    tapiz: { tela: de(tela, 0x50555e), lado: de(tela, 0x34373d), puerta: de(plastico, 0x44474d), cielo: 0xb9b7b0, detras: 1, manija: 1 },
    epoca: 2015, comba: 0.045,
    perfil: [[-0.12, 0.016, "arriba"], [-0.04, 0.006, "arriba", 0.05], [-0.005, -0.055, "arriba", 0.03], [-0.004, -0.062, "junta"], [0.006, -0.066, "frente", 0.004], [0.014, -0.13, "frente", 0.03], [0.006, -0.225, "abajo", 0.02], [-0.08, -0.3, "abajo"]],
    color: { arriba: de(plastico, 0x2b2d31), frente: de(plastico, 0x44474c), abajo: de(plastico, 0x3c3f44), junta: HONDO },
    cuadro: { w: 0.345, h: 0.122, dy: -0.036, visera: "arco", marco: de(satinado, 0x17181b) },
    lamina: { marchas: 5, radio: "cd", clima: "perillas", lcd: "#5cc4ff", lcdFondo: "#06141f", digital: "#e8f4ff", pantalla: "#0b1a28", km: "084 317",
      relojes: [{ q: "r", x: -0.098, y: 0, r: 0.052, a0: A0, a1: A1, max: 8, paso: 1, rojo: 6.5, uni: "1/min x 1000", aro: "#9fa4a8" }, { q: "v", x: 0.098, y: 0, r: 0.052, a0: A0, a1: A1, max: 220, paso: 20, uni: "km/h", cuenta: 2, letra: 0.135, aro: "#9fa4a8" },
        { q: "t", x: -0.019, y: 0.028, r: 0.019, a0: 2.7, a1: 0.44 }, { q: "n", x: 0.019, y: 0.028, r: 0.019, a0: 2.7, a1: 0.44 }],
      testigos: [["aceite", -0.027, -0.012], ["bateria", -0.009, -0.012], ["motor", 0.009, -0.012], ["freno", 0.027, -0.012], ["airbag", -0.02, -0.03], ["cinturon", 0, -0.03], ["luces", 0.02, -0.03]] },
    agujas: [["v", 1], ["r", 0]], aguja: 0xff3a28, flechas: [[-0.026, 0.05], [0.026, 0.05]],
    salidas: [["redonda", -0.052, -0.062, 0.076], ["redonda", 0.052, -0.062, 0.076], ["redonda", -0.89, -0.07, 0.08], ["redonda", 0.89, -0.07, 0.08]],
    centro: [["marco", 0, -0.192, 0.215, 0.178, de(satinado, 0x8f9498)], ["marco", 0, -0.192, 0.203, 0.168, de(plastico, 0x2a2c30)], ["radio", 0, -0.143, 0.182, 0.055], ["teclas", 0, -0.187, ["luneta", "baliza", "candado"]], ["clima", 0, -0.236, 0.19, 0.06]], consola: { alto: 0.07, ancho: 0.19, vaso: true },
    guantera: { x0: 0.26, x1: 0.92, y: -0.18, h: 0.125, airbag: true },
    palanca: { l: 0.17, perilla: "pomo", fuelle: 1 }, volante: "tresRayos", llave: 1,
  },
  corolla: {
    tapiz: { tela: de(tela, 0x86806f), lado: de(tela, 0x6f6a5d), puerta: de(plastico, 0x79746a), cielo: 0xc9c4b6, detras: 1 },
    epoca: 1998, comba: 0.05,
    perfil: [[-0.13, 0.014, "arriba"], [-0.03, 0.002, "arriba", 0.06], [0.006, -0.06, "arriba", 0.035], [0, -0.066, "junta"], [0.008, -0.07, "frente", 0.003], [0.016, -0.14, "frente", 0.03], [0, -0.23, "abajo", 0.025], [-0.09, -0.3, "abajo"]],
    color: { arriba: de(plastico, 0x4a4843), frente: de(plastico, 0x6f6b62), abajo: de(plastico, 0x67635a), junta: HONDO },
    cuadro: { w: 0.36, h: 0.112, dy: -0.036, visera: "arco", marco: de(satinado, 0x1b1b1c) },
    lamina: { marchas: 5, radio: "casete", clima: "perillas", climaFondo: "#23221f", fuente: "Arial Narrow, Arial, sans-serif",
      relojes: [{ q: "r", x: -0.074, y: 0, r: 0.045, a0: A0, a1: A1, max: 8, paso: 1, rojo: 6.5, uni: "x1000 r/min", linea: 1 }, { q: "v", x: 0.03, y: 0, r: 0.05, a0: A0, a1: A1, max: 200, paso: 20, uni: "km/h", cuenta: 1, letra: 0.15, linea: 1 }, { q: "n", x: -0.148, y: 0, r: 0.028, a0: 2.4, a1: 0.74 }, { q: "t", x: 0.124, y: 0, r: 0.034, a0: 2.4, a1: 0.74 }],
      testigos: [["aceite", 0.1, -0.04], ["bateria", 0.118, -0.04], ["motor", 0.136, -0.04], ["freno", 0.154, -0.04]] },
    agujas: [["v", 1], ["r", 0]], aguja: 0xff7a35, noche: [0.62, 1, 0.55], flechas: [[-0.022, 0.046], [0.084, 0.046]],
    salidas: [["rect", -0.056, -0.09, 0.098, 0.05], ["rect", 0.056, -0.09, 0.098, 0.05], ["rect", -0.88, -0.092, 0.1, 0.05], ["rect", 0.88, -0.092, 0.1, 0.05]],
    centro: [["marco", 0, -0.2, 0.215, 0.155, de(plastico, 0x35332f)], ["hora", 0, -0.043, 0.07, 0.02], ["radio", 0, -0.165, 0.182, 0.055], ["clima", 0, -0.236, 0.185, 0.058]], consola: { alto: 0.08, ancho: 0.2, vaso: true },
    guantera: { x0: 0.24, x1: 0.92, y: -0.19, h: 0.12, airbag: true },
    palanca: { l: 0.17, perilla: "pomo", fuelle: 1 }, volante: "cuatroBajo", llave: 1,
  },
  hilux: {
    tapiz: { tela: de(tela, 0x6d7278), lado: de(tela, 0x4f5358), puerta: de(plastico, 0x5d6166), cielo: 0xb8b8b4, detras: 1, manija: 1 },
    epoca: 2010, comba: 0.035,
    perfil: [[-0.11, 0.016, "arriba"], [-0.02, 0.01, "arriba", 0.03], [0.004, -0.05, "arriba", 0.025], [-0.004, -0.056, "junta"], [0.004, -0.06, "frente", 0.004], [0.012, -0.15, "frente", 0.02], [0.004, -0.26, "abajo", 0.02], [-0.08, -0.33, "abajo"]],
    color: { arriba: de(plastico, 0x34363a), frente: de(plastico, 0x595c60), abajo: de(plastico, 0x4c4f53), junta: HONDO },
    cuadro: { w: 0.35, h: 0.12, dy: -0.035, visera: "arco", marco: de(satinado, 0x1a1b1e) },
    lamina: { marchas: 5, radio: "cd", clima: "perillas", lcd: "#ffb04a", digital: "#ffb04a", pantalla: "#2a1a06",
      relojes: [{ q: "r", x: -0.092, y: 0, r: 0.053, a0: A0, a1: A1, max: 6, paso: 1, rojo: 4.4, uni: "x1000 r/min", aro: "#a9adb0" }, { q: "v", x: 0.092, y: 0, r: 0.053, a0: A0, a1: A1, max: 200, paso: 20, uni: "km/h", cuenta: 2, letra: 0.14, aro: "#a9adb0" },
        { q: "t", x: 0, y: -0.028, r: 0.023, a0: 2.6, a1: 0.54 }, { q: "n", x: 0, y: 0.024, r: 0.023, a0: 2.6, a1: 0.54 }],
      testigos: [["aceite", -0.15, 0.045], ["bateria", -0.15, -0.045], ["motor", 0.15, -0.045], ["freno", 0.15, 0.045]] },
    agujas: [["v", 1], ["r", 0]], aguja: 0xff4a30, flechas: [[-0.03, 0.048], [0.03, 0.048]],
    salidas: [["rect", -0.062, -0.084, 0.105, 0.058], ["rect", 0.062, -0.084, 0.105, 0.058], ["redonda", -0.88, -0.085, 0.086], ["redonda", 0.88, -0.085, 0.086]],
    centro: [["marco", 0, -0.205, 0.235, 0.17, de(satinado, 0x9a9da0)], ["marco", 0, -0.205, 0.222, 0.158, de(plastico, 0x2c2e31)], ["hora", 0, -0.036, 0.08, 0.02], ["radio", 0, -0.166, 0.185, 0.062], ["clima", 0, -0.242, 0.195, 0.062]], consola: { alto: 0.09, ancho: 0.22, vaso: true },
    guantera: { x0: 0.26, x1: 0.92, y: -0.2, h: 0.13, airbag: true, doble: true },
    palanca: { l: 0.23, perilla: "pomo", fuelle: 1, traccion: true }, volante: "cuatro", volanteTeclas: 1, llave: 1,
  },
  p208: {
    tapiz: { tela: de(tela, 0x3a3d43), lado: de(cuerina, 0x26282c), puerta: de(plastico, 0x33363a), vivo: 0xb7d13a, cielo: 0x8f9194, detras: 1 },
    epoca: 2022, comba: 0.06,
    perfil: [[-0.13, 0.018, "arriba"], [-0.035, 0.0, "arriba", 0.05], [-0.018, -0.03, "arriba", 0.015], [-0.026, -0.036, "junta"], [-0.026, -0.052, "banda"], [-0.024, -0.092, "banda"], [-0.026, -0.096, "filete"], [0.012, -0.102, "frente", 0.012], [0.022, -0.128, "frente", 0.016], [0, -0.225, "abajo", 0.03], [-0.09, -0.3, "abajo"]],
    color: { arriba: de(cuerina, 0x26282c), frente: de(plastico, 0x2c2e32), banda: de(lamina, 0x3b3e43), filete: de(metal, 0x9aa0a6), abajo: de(plastico, 0x2d2f33), junta: HONDO },
    carbono: true, costura: 0xb7d13a,
    // El cuadro va arriba del aro y no por adentro: el volante es chico y está bajo.
    cuadro: { w: 0.235, h: 0.082, dy: 0.03, dz: -0.03, visera: "capsula", marco: de(laca, 0x0b0c0e) },
    lamina: { marchas: 6, radio: "pantalla", clima: "teclas", fondo: "#05070b", numeros: "#dcecff", pesoDigitos: "normal", fuenteDigitos: "Arial, sans-serif",
      relojes: [{ q: "r", x: -0.078, y: -0.002, r: 0.034, a0: A0, a1: A1, max: 7, paso: 1, rojo: 6, uni: "x1000", linea: 1, letra: 0.2 }, { q: "n", x: 0.08, y: 0.0, r: 0.024, a0: 2.6, a1: 0.54 }],
      testigos: [["luces", -0.03, 0.032, "#2fae5a"], ["fono", 0.03, 0.032, "#6fa9d8"], ["cinturon", 0.05, -0.032], ["airbag", 0.066, -0.032]],
      dibuja(g, W, H, { texto }) {
        const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, "#0a1420"); q.addColorStop(1, "#020306"); g.fillStyle = q; g.fillRect(0, 0, W, H);
        g.strokeStyle = "#1f6fb0"; g.lineWidth = 3;
        for (const [a, b] of [[0.32, 0.36], [0.68, 0.64]]) { g.beginPath(); g.moveTo(W * a, H * 0.06); g.lineTo(W * b, H * 0.5); g.lineTo(W * a, H * 0.94); g.stroke(); }
        texto(g, "km/h", W / 2, H * 0.76, H * 0.09, "#9fc4dc", { peso: "normal" }); texto(g, "21°C   84317 km", W / 2, H * 0.92, H * 0.075, "#9fb0bd", { peso: "normal" });
      } },
    agujas: [["r", 0], ["n", 1]], aguja: 0xff4030, prendido: 1, digitos: { x: 0, y: 0.006, alto: 0.034 }, flechas: [[-0.05, 0.03], [0.05, 0.03]],
    salidas: [["filo", -0.066, -0.072, 0.1, 0.03], ["filo", 0.066, -0.072, 0.1, 0.03], ["filo", -0.88, -0.072, 0.12, 0.032], ["filo", 0.88, -0.072, 0.12, 0.032]],
    centro: [["tablet", 0, 0.0, 0.215, 0.104], ["clima", 0, -0.118, 0.215, 0.02], ["marco", 0, -0.2, 0.2, 0.1, de(laca, 0x101113)]], consola: { alto: 0.11, ancho: 0.21, vaso: true, laca: true },
    guantera: { x0: 0.26, x1: 0.92, y: -0.185, h: 0.115, airbag: true },
    palanca: { l: 0.13, perilla: "pomo", fuelle: 1 }, volante: "chato", llave: 0,
  },
  furgon: {
    tapiz: { tela: de(tela, 0x4b5058), lado: de(tela, 0x34373c), puerta: de(plastico, 0x45494e), cielo: 0xb4b4b0, manija: 1 }, furgon: 1,
    epoca: 2012, comba: 0.03,
    perfil: [[-0.16, 0.02, "arriba"], [-0.06, 0.012, "arriba", 0.03], [-0.045, -0.045, "arriba", 0.02], [-0.01, -0.052, "repisa", 0.006], [0.006, -0.046, "frente", 0.004], [0.012, -0.09, "frente", 0.012], [0.006, -0.24, "abajo", 0.025], [-0.09, -0.32, "abajo"]],
    color: { arriba: de(plastico, 0x33363a), frente: de(plastico, 0x43464b), abajo: de(plastico, 0x3a3d41), repisa: de(goma, 0x1c1d1f) },
    cuadro: { w: 0.33, h: 0.118, dy: -0.034, visera: "arco", marco: de(satinado, 0x1a1b1e) },
    lamina: { marchas: 5, radio: "cd", clima: "perillas", digital: "#ff9430", pantalla: "#241304",
      relojes: [{ q: "v", x: -0.09, y: 0, r: 0.052, a0: A0, a1: A1, max: 200, paso: 20, uni: "km/h", cuenta: 0, letra: 0.14 }, { q: "r", x: 0.09, y: 0, r: 0.052, a0: A0, a1: A1, max: 8, paso: 1, rojo: 6, uni: "rpm x 1000" }, { q: "n", x: 0, y: 0.028, r: 0.02, a0: 2.6, a1: 0.54 }],
      dibuja(g, W, H, { texto }) { g.fillStyle = "#241304"; g.fillRect(W * 0.435, H * 0.52, W * 0.13, H * 0.34); texto(g, "128540", W / 2, H * 0.61, H * 0.11, "#ff9430"); texto(g, "km", W / 2, H * 0.75, H * 0.08, "#ff9430"); },
      testigos: [["aceite", -0.022, -0.052], ["bateria", 0, -0.052], ["motor", 0.022, -0.052]] },
    agujas: [["v", 0], ["r", 1]], aguja: 0xff5a2a, noche: [1, 0.62, 0.34], flechas: [[-0.028, 0.05], [0.028, 0.05]],
    salidas: [["redonda", -0.055, -0.083, 0.074], ["redonda", 0.055, -0.083, 0.074], ["redonda", -0.88, -0.09, 0.08], ["redonda", 0.88, -0.09, 0.08]],
    centro: [["marco", 0, -0.2, 0.22, 0.15, de(plastico, 0x2b2d30)], ["radio", 0, -0.165, 0.182, 0.055], ["clima", 0, -0.235, 0.19, 0.06]], consola: { alto: 0.12, ancho: 0.2, vaso: true },
    guantera: { x0: 0.24, x1: 0.92, y: -0.175, h: 0.12, airbag: true },
    palanca: { l: 0.15, perilla: "pomo", fuelle: 1 }, volante: "cuatro", llave: 1,
  },
};
suma(TABLEROS, "tablero");
// La lámina se dibuja a la escala del cuadro.
for (const E of Object.values(TABLEROS)) Object.assign(E.lamina, { w: E.cuadro.w, h: E.cuadro.h });
export const tableroDe = (n) => TABLEROS[n] || TABLEROS.gol;

/** Una línea quebrada abierta con las esquinas redondeadas: [x, y, qué, radio] → [x, y, qué]. */
function redondea(P) {
  const out = [];
  P.forEach(([x, y, q, r = 0], i) => {
    const a = P[i - 1], b = P[i + 1];
    if (!r || !a || !b) return out.push([x, y, q]);
    const la = Math.hypot(a[0] - x, a[1] - y), lb = Math.hypot(b[0] - x, b[1] - y), m = Math.min(r, 0.48 * la, 0.48 * lb);
    for (let k = 0; k <= 4; k++) {
      const t = k / 4, u = 1 - t, p = [x + ((a[0] - x) * m) / la, y + ((a[1] - y) * m) / la], s = [x + ((b[0] - x) * m) / lb, y + ((b[1] - y) * m) / lb];
      out.push([u * u * p[0] + 2 * u * t * x + t * t * s[0], u * u * p[1] + 2 * u * t * y + t * t * s[1], q]);
    }
  });
  return out;
}
/** Una costura a la vista: puntadas cortas sobre un camino. */
export function costura(t, Q, color, paso = 0.0085) {
  const c = new T.CatmullRomCurve3(Q.map((q) => V(...q)), false, "catmullrom", 0.3), n = Math.max(2, Math.round(c.getLength() / paso)), R = c.getSpacedPoints(n), antes = t.fino;
  t.fino = true;
  for (let i = 0; i < n; i++) {
    const a = R[i], b = a.clone().lerp(R[i + 1], 0.68);
    t.en(0, 0, 0).tubo([[a.x, a.y, a.z, 0.0009, 0.0009], [b.x, b.y, b.z, 0.0009, 0.0009]], 4, de(tela, color), { tapas: false });
  }
  t.fino = antes;
}
/** Una tecla con su dibujo. */
function tecla(t, B, x, y, z, n, { w = 0.02, h = 0.016, color = NEGRO } = {}) {
  t.de(B, x, y, z).caja(w, h, 0.008, 0.002, color, { n: [1, 1, 1] });
  t.de(B, x, y, z + 0.0043).cartel(Math.min(w, h) * 0.72, Math.min(w, h) * 0.72, ICONOS[n], 0.75);
}
/** Una perilla con su raya. */
function perilla(t, B, x, y, z, r, giro = 0.5, color = de(plastico, 0x1e2023), aro = null) {
  t.de(B, x, y, z).torno([[0, 0.016], [r * 0.8, 0.016], [r * 0.9, 0.0145], [r * 0.95, 0.004], [r, 0.002], [r, -0.004]].reverse(), color, { seg: 20 });
  if (aro) t.de(B, x, y, z - 0.001).torno([[r * 1.2, -0.003], [r * 1.18, 0.001], [r, 0.0015]], aro, { seg: 22 });
  t.de(B, x, y, z + 0.0166, 0, 0, giro).pone(new T.PlaneGeometry(0.0022, r * 0.62).translate(0, r * 0.42, 0), de(satinado, 0xf2f2f0), 0.8);
}

/** Una salida de aire, en los ejes de `B` (z para afuera). */
function salida(t, B, tipo, w, h, E) {
  const borde = E.epoca < 1985 ? de(satinado, 0x1c1d1f) : de(plastico, 0x2a2c2f), hoja = de(satinado, 0x232528);
  if (tipo === "redonda") {
    const r = w / 2;
    t.de(B).torno([[r * 1.08, -0.006], [r * 1.06, 0.005], [r * 0.98, 0.008], [r * 0.88, 0.005], [r * 0.86, -0.012]], de(satinado, 0x9da2a6), { seg: 26 });
    t.de(B, 0, 0, -0.012).pone(new T.CircleGeometry(r * 0.9, 20), HONDO);
    for (let k = -2; k <= 2; k++) { const y = k * r * 0.33, l = Math.sqrt(1 - (y / r / 0.88) ** 2) * r * 0.86; t.de(B, 0, y, -0.001, 0.5).caja(2 * l, 0.0022, 0.012, 0.0009, hoja, { n: [1, 1, 1] }); }
    t.de(B, 0, 0, 0.003).caja(0.006, r * 1.5, 0.004, 0.0015, hoja, { n: [1, 1, 1] });
    t.de(B, 0, 0, 0.005).caja(0.012, 0.012, 0.007, 0.002, borde, { n: [1, 1, 1] });
    return;
  }
  const r = tipo === "oval" ? h * 0.49 : tipo === "ranura" ? 0.004 : 0.008, g = tipo === "filo" ? 0.003 : 0.0065;
  const sesgo = (C) => (tipo === "filo" ? C.map(([x, y]) => [x + y * 0.5, y]) : C);
  t.de(B, 0, 0, -0.008).placa(sesgo(marco4(w, h, r)), 0.014, 0.003, tipo === "oval" ? de(metal, 0xaeb1b5) : tipo === "filo" ? de(laca, 0x121316) : borde, { huecos: [sesgo(marco4(w - 2 * g, h - 2 * g, Math.max(0.001, r - g))).reverse()], seg: 1 });
  t.de(B, 0, 0, -0.011).pone(new T.PlaneGeometry(w - g, h - g), HONDO);
  const n = tipo === "ranura" ? 3 : tipo === "filo" ? 2 : Math.max(3, Math.round(h / 0.012));
  for (let k = 0; k < n; k++) { const y = ((k + 0.5) / n - 0.5) * (h - 2 * g); t.de(B, tipo === "filo" ? y * 0.5 : 0, y, -0.002, 0.45).caja(w - 2.2 * g, 0.0022, 0.011, 0.0009, hoja, { n: [1, 1, 1] }); }
  if (tipo !== "ranura") { t.de(B, 0, 0, 0.003).caja(0.02, 0.007, 0.005, 0.0015, borde, { n: [1, 1, 1] }); t.fino = true; for (let k = -2; k <= 2; k++) if (k) t.de(B, (k * w) / 5.5, 0, -0.008).caja(0.0015, h - 2 * g, 0.004, 0.0005, hoja, { n: [1, 1, 1] }); t.fino = false; }
}

/** La visera: una cáscara sobre los relojes, en los ejes del cuadro. */
function visera(t, B, tipo, w, h, color, baja) {
  const [W, H, p, sale, atras] = { caja: [w / 2 + 0.022, h / 2 + 0.02, 14, 0.045, 0.2], lomo: [w / 2 + 0.03, h / 2 + 0.03, 3, 0.05, 0.2], larga: [w / 2 + 0.034, h / 2 + 0.018, 5, 0.052, 0.18], arco: [w / 2 + 0.022, h / 2 + 0.028, 2.6, 0.05, 0.2], capsula: [w / 2 + 0.013, h / 2 + 0.012, 7, 0.028, 0.16] }[tipo],
    N = 30, cierra = tipo === "capsula",
    // El contorno: de abajo a la izquierda, por arriba, a abajo a la derecha.
    C = Array.from({ length: N + 1 }, (_, i) => { const a = cierra ? -0.62 + (i / N) * (Math.PI + 1.24) : (i / N) * Math.PI, c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** p + Math.abs(s) ** p) ** (-1 / p); return [W * c * k, (s > 0 ? H : h / 2 + 0.01) * s * k - (cierra ? 0 : 0)]; }),
    // Hacia atrás se hunde en el tablero.
    hondo = [[0.006, sale - 0.004, 0.994], [0, sale, 0.985], [-0.004, sale, 0.965], [-0.006, sale - 0.004, 0.95], [-0.006, -0.002, 0.93]];
  t.de(B).sabana(N, 5, (u, v) => { const [x, y] = C[Math.round(u * N)], z = sale - 0.004 - v * (atras + sale), k = v ** 1.8; return [x * (1 - 0.06 * v), (cierra ? y : Math.max(y, -h / 2)) * (1 - 0.25 * k) - baja * k, z]; }, color);
  t.de(B).sabana(N, hondo.length - 1, (u, v) => { const [x, y] = C[N - Math.round(u * N)], [, z, k] = hondo[Math.round(v * (hondo.length - 1))]; return [x * k, y * k, z]; }, (m) => (m.z > sale - 0.01 ? color : de(plastico, 0x1a1b1d)));
  // Los costados, hasta el tablero.
  if (!cierra) for (const s of [-1, 1]) t.de(B, s * (W - 0.006), -h / 4, sale / 2 - 0.004).caja(0.01, h / 2, sale, 0.003, color, { n: [1, 1, 1] });
}

/** Todo el tablero. X: { nombre, c, P, L, tab, borde, pared, Zf, cuello, tap }. Deja en P: dial, flecha, palanca, perilla, aire (donde va la mano). */
export function* tablero(t, X) {
  const { nombre, c, P, tab, borde, pared, Zf, cuello, frente } = X,
    E = tableroDe(nombre), K = E.color, I = E.lamina,
    cae = (x) => -E.comba * (x / c.ancho) ** 2,
    nx = 40;
  t.hueso = 0;
  // La plancha y el frente.
  const z0 = Math.max(Zf + 0.03, cuello + 0.02),
    perfil = [[Math.max(Zf - 0.22, cuello), tab - 0.03, "fondo"], [z0, Math.min(frente - 0.03, tab - 0.02), "fondo"], [Math.max(Zf + 0.12, z0 + 0.03), tab, "arriba"], ...redondea(E.perfil).filter(([z]) => borde + z > Zf + 0.14).map(([z, y, q]) => [borde + z, tab + y, q])],
    n = perfil.length - 1;
  t.en(0, 0, 0).sabana(nx, n, (u, v) => {
    const [z, y] = perfil[Math.round(v * n)], x = 1 - 2 * u, q = pared(y, z);
    return [x * q, y, z + (z > borde - 0.2 ? cae(x * q) : 0)];
  }, (m) => {
    let k = 1;
    const z = m.z - cae(m.x);
    let mejor = 9, q = "abajo";
    for (; k <= n; k++) { const d = Math.hypot((perfil[k][0] + perfil[k - 1][0]) / 2 - z, (perfil[k][1] + perfil[k - 1][1]) / 2 - m.y); if (d < mejor) (mejor = d), (q = perfil[k][2]); }
    return q === "fondo" ? de(plastico, 0x17181a) : K[q] ?? K.frente;
  });
  P.perfil = perfil;
  // Cuánto sale el frente a una altura.
  const sale = (y) => { let z = -9; for (let k = 1; k <= n; k++) { const [a, ya] = perfil[k - 1], [b, yb] = perfil[k]; if ((ya - y) * (yb - y) <= 0 && ya !== yb) z = Math.max(z, a + ((b - a) * (y - ya)) / (yb - ya)); } return z > -9 ? z : borde; },
    sitio = (x, dy, dz = 0, rx = -0.12) => new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, 0, 0)).setPosition(x, tab + dy, sale(tab + dy) + cae(x) + dz);
  // La rejilla del desempañador, al pie del parabrisas, y la junta con la chapa.
  const zr = Math.max(Zf + 0.14, z0 + 0.05), an = c.ancho * 0.72;
  if (borde - 0.1 > zr + 0.03) t.en(0, tab + 0.0085, zr).pone(new T.PlaneGeometry(2 * an, 0.034, 96, 1).rotateX(-Math.PI / 2), (m) => (Math.floor((m.x + 9) / (an / 48)) % 2 ? HONDO : de(plastico, 0x1b1c1e)));
  if (E.costura) costura(t, Array.from({ length: 15 }, (_, i) => { const x = (1 - i / 7) * c.ancho * 0.93; return [x, tab - 0.006, borde - 0.028 + cae(x)]; }).filter(([x]) => x > P.x + 0.2), E.costura);
  yield;
  // El cuadro.
  const Q = E.cuadro, B = new T.Matrix4().makeRotationX(Q.dy > 0 ? -0.2 : -0.3).setPosition(P.x, tab + Q.dy, borde + (Q.dz || 0) + (Q.dy > 0 ? 0 : 0.004)), alto = Q.h;
  t.de(B, 0, 0, -0.034).caja(Q.w + 0.026, alto + 0.022, 0.066, 0.006, Q.marco, { n: [2, 1, 1] });
  // Los hondos (504) van uno por uno, con su tubo; los demás, una sola lámina.
  t.de(B).cartel(Q.w, alto, LUGAR.relojes(Q.w, alto), E.prendido || 1, { mat: lamina });
  for (const q of I.relojes) {
    if (E.hondos) t.de(B, q.x, q.y, 0).torno([[q.r * 1.0, 0], [q.r * 1.02, 0.018], [q.r * 1.06, 0.022], [q.r * 1.1, 0.019], [q.r * 1.12, 0]], E.aros || Q.marco, { seg: 30 });
    else if (q.aro && !E.prendido) t.de(B, q.x, q.y, 0).torno([[q.r * 0.99, 0.0004], [q.r * 1.005, 0.004], [q.r * 1.03, 0.0044], [q.r * 1.05, 0]], de(metal, 0xa4a8ac), { seg: 30 });
  }
  visera(t, B, Q.visera, Q.w, alto, K.arriba, Q.dy > 0 ? 0.075 : 0.045);
  // La varilla del cuentakilómetros parcial.
  if (!E.prendido) t.de(B, Q.w / 2 - 0.012, -alto / 2 + 0.012, 0.003).torno([[0.0035, -0.004], [0.0035, 0.005], [0, 0.0055]], NEGRO, { seg: 10 });
  P.dial = E.agujas.map(([que, k]) => { const q = I.relojes[k]; return { que, a0: q.a0, a1: q.a1, max: q.max || 1, r: q.r, M: new T.Matrix4().copy(B).multiply(new T.Matrix4().makeTranslation(q.x, q.y, 0.0035)) }; });
  P.flecha = E.flechas.map(([x, y]) => new T.Matrix4().copy(B).multiply(new T.Matrix4().makeTranslation(x, y, 0.0022)));
  if (E.digitos) { const { x, y, alto: a } = E.digitos, [u0, v0, , v1] = LUGAR.digitos; for (let k = 0; k < 3; k++) t.de(B, x + (k - 1) * a * 0.66, y, 0.0015).cartel(a, a, [u0, v0, u0 + 64 / 1024, v1], 1, { mat: digito, digito: k + 1 }); }
  // Agujas quietas de los relojes chicos.
  I.relojes.forEach((q, k) => { if ((q.q === "t" || q.q === "n" || q.q === "p") && !E.agujas.some(([, j]) => j === k)) { const a = q.a0 + (q.a1 - q.a0) * (q.quieta ?? (q.q === "t" ? 0.5 : 0.66)); t.de(B, q.x, q.y, 0.0022, 0, 0, a - Math.PI / 2).pone(new T.PlaneGeometry(0.0016, q.r * 0.75).translate(0, q.r * 0.28, 0), de(satinado, E.aguja), 0.9); t.de(B, q.x, q.y, 0.0027).pone(new T.CircleGeometry(q.r * 0.13, 12), HONDO); } });
  yield;
  // Las salidas de aire: las que pasan de 0,5 son partes del ancho (las puntas).
  for (const [tipo, x, y, w, h] of E.salidas) {
    yield;
    let X_ = Math.abs(x) > 0.5 ? Math.sign(x) * (pared(tab + y, borde) - (w / 2 + 0.016)) : x;
    // Contra el cuadro, la del lado del que maneja se corre para la puerta si entra; si no, no va.
    if (x < -0.5 && X_ + w / 2 > P.x - Q.w / 2 - 0.02) { if (P.x - Q.w / 2 - 0.02 - w * 0.62 < -pared(tab + y, borde)) continue; X_ = P.x - Q.w / 2 - 0.02 - w / 2; }
    else if (x > -0.5 && x < 0 && X_ - w / 2 < P.x + Q.w / 2 + 0.012 && Q.dy < 0) X_ = P.x + Q.w / 2 + 0.014 + w / 2;
    const B2 = sitio(X_, y, 0.004, -0.1);
    salida(t, B2, tipo, w, h || w, E);
  }
  yield;
  // El centro: la radio, el aire y las teclas.
  for (const [que, x, y, w, h, color] of E.centro) {
    yield;
    const B2 = sitio(x, y, 0, que === "tablet" ? -0.14 : -0.1);
    if (que === "marco") t.de(B2, 0, 0, -0.03 + (w > 0.21 ? 0 : 0.0015)).placa(marco4(w, h, 0.014), 0.038, 0.004, color, { seg: 2 });
    else if (que === "radio") {
      t.de(B2, 0, 0, -0.01).caja(w + 0.006, h + 0.006, 0.042, 0.003, de(satinado, 0x1a1b1e), { n: [1, 1, 1] });
      t.de(B2, 0, 0, 0.0114).cartel(w, h, LUGAR.radio, 0.6);
      if (I.radio !== "pantalla") for (const s of [-1, 1]) if (I.radio !== "cd" || s < 0) perilla(t, B2, s * w * 0.42, I.radio === "cd" ? h * 0.18 : -h * 0.02, 0.011, h * 0.17, s * 0.8, de(satinado, 0x2b2d30), CROMO);
    } else if (que === "clima") {
      t.de(B2, 0, 0, -0.008).caja(w + 0.004, h + 0.004, 0.038, 0.003, de(satinado, 0x1a1b1e), { n: [1, 1, 1] });
      t.de(B2, 0, 0, 0.0114).cartel(w, h, LUGAR.clima, 0.55);
      if (I.clima === "perillas") for (const [k, g] of [[-0.32, 1.2], [0, 2.0], [0.32, -0.6]]) perilla(t, B2, k * w, -h * 0.02, 0.0115, h * 0.3, g, de(plastico, 0x202225));
      else if (I.clima === "palancas") for (const [k, j] of [[-0.16, 0.2], [0.2, -0.18]]) t.de(B2, k * w, j * h, 0.016).caja(0.009, h * 0.22, 0.012, 0.002, de(satinado, 0xe6e6e2), { n: [1, 1, 1] });
    } else if (que === "tablet") {
      // La pantalla, suelta arriba del tablero.
      t.de(B2, 0, h * 0.18, 0.012).placa(marco4(w, h, 0.008), 0.013, 0.003, de(laca, 0x0a0b0c));
      t.de(B2, 0, h * 0.18, 0.0258).cartel(w - 0.012, h - 0.012, LUGAR.radio, 2.2);
      t.de(B2, 0, h * 0.0, -0.014).caja(w * 0.5, h * 0.5, 0.05, 0.01, NEGRO, { n: [1, 1, 1] });
    } else if (que === "teclas") w.forEach((k, i) => tecla(t, B2, (i - (w.length - 1) / 2) * 0.034, 0, 0.012, k, { w: 0.03, h: 0.017, color: de(satinado, k === "baliza" ? 0x5a1613 : 0x202225) }));
    else if (que === "hora") { t.de(B2, 0, 0, 0.0).caja(w, h, 0.02, 0.004, de(laca, 0x0b0b0c), { n: [1, 1, 1] }); for (let k = 0; k < 4; k++) { const [u0, v0, , v1] = LUGAR.digitos, d = [1, 0, 4, 2][k]; t.de(B2, (k - 1.5) * h * 0.55 + (k > 1 ? 0.0025 : -0.0025), 0, 0.0104).cartel(h * 0.7, h * 0.7, [u0 + d / 16, v0, u0 + (d + 1) / 16, v1], 1, { color: 0x58e08a }); } }
  }
  yield;
  // Del lado del acompañante: la guantera, su tapa y su manija, y la del airbag donde lo hay.
  const G = E.guantera, xa = G.x0 * c.ancho + 0.02, xb = G.x1 * (pared(tab + G.y, borde) - 0.01), xm = (xa + xb) / 2, gw = xb - xa, BG = sitio(xm, G.y, 0, -0.06);
  if (G.repisa) {
    // En el 12, una repisa abierta con labio.
    t.de(BG, 0, -0.02, -0.02).caja(gw, 0.012, 0.2, 0.004, NEGRO, { n: [3, 1, 1] });
    t.de(BG, 0, 0, 0.076).caja(gw, 0.05, 0.012, 0.005, K.abajo, { n: [3, 1, 1] });
  } else {
    t.de(BG, 0, 0, -0.022).placa(marco4(gw + 0.007, G.h + 0.007, 0.014), 0.026, 0.001, HONDO, { seg: 1 });
    t.de(BG, 0, 0, -0.02).placa(marco4(gw, G.h, 0.012), 0.03, 0.005, K.abajo, { panza: 0.004, fino: 0.08 });
    t.de(BG, 0, G.h * 0.3, 0.0135).caja(0.075, 0.02, 0.009, 0.004, E.epoca < 1985 ? CROMO : NEGRO, { n: [1, 1, 1] });
    if (E.epoca < 1985) t.de(BG, 0.055, G.h * 0.3, 0.012).torno([[0.006, 0], [0.006, 0.003], [0, 0.0035]], CROMO, { seg: 12 });
    if (G.doble) { t.de(sitio(xm, G.y + G.h * 0.93, 0, -0.06), 0, 0, -0.018).placa(marco4(gw, 0.075, 0.012), 0.026, 0.004, K.frente, { seg: 1 }); t.de(sitio(xm, G.y + G.h * 0.93, 0, -0.06), 0, 0.02, 0.01).caja(0.06, 0.012, 0.008, 0.003, NEGRO, { n: [1, 1, 1] }); }
  }
  if (G.airbag) {
    // La tapa del airbag, marcada en la plancha.
    const y = tab + 0.0025, z = borde - 0.075, L = [[xm - gw * 0.36, z - 0.05], [xm + gw * 0.36, z - 0.05], [xm + gw * 0.36, z + 0.03], [xm - gw * 0.36, z + 0.03], [xm - gw * 0.36, z - 0.05]];
    for (let i = 0; i < 4; i++) t.en(0, 0, 0).tubo([[L[i][0], y + 0.004, L[i][1] + cae(L[i][0]), 0.0011, 0.0011], [L[i + 1][0], y + 0.004, L[i + 1][1] + cae(L[i + 1][0]), 0.0011, 0.0011]], 4, HONDO, { tapas: false });
    tecla(t, sitio(xm + gw * 0.42, -0.04, 0, -0.5), 0, 0, 0, "airbag", { w: 0.012, h: 0.012 });
  }
  yield;
  // Del lado del que maneja: las luces y las teclas, a la izquierda del volante.
  const BL = sitio(P.x - Math.min(0.17, c.ancho + P.x - 0.075), -0.16);
  if (E.epoca < 1985) for (const k of [0, 1]) { t.de(BL, 0.002 + k * 0.032, 0, 0.004).torno([[0.006, 0], [0.006, 0.012], [0.011, 0.013], [0.0115, 0.02], [0, 0.022]], k ? NEGRO : CROMO, { seg: 14 }); }
  else { t.de(BL, 0, 0, -0.004).placa(marco4(0.066, 0.05, 0.006), 0.012, 0.002, de(satinado, 0x1d1f22), { seg: 1 }); perilla(t, BL, -0.012, 0, 0.008, 0.016, 0.7, NEGRO, de(satinado, 0x8a8e92)); tecla(t, BL, 0.02, 0.01, 0.009, "niebla", { w: 0.015, h: 0.013 }); tecla(t, BL, 0.02, -0.01, 0.009, "luces", { w: 0.015, h: 0.013 }); }
  yield;
  consola(t, X, E, sitio);
  yield;
  columna(t, X, E);
}

function consola(t, X, E, sitio) {
  const { P, borde, tab, c } = X, K = E.color, C = E.consola, y0 = P.y - 0.1, w = C.ancho, z0 = borde - 0.03, z1 = P.z + (E.epoca < 1985 ? -0.12 : 0.16), pz = P.z - 0.3, yt = y0 + C.alto * 0.35,
    cara = C.laca ? de(laca, 0x101113) : C.madera ? de(madera, 0x6a4122) : de(satinado, 0x222427);
  // El cuerpo: baja del tablero, corre entre las butacas y termina en el apoyabrazos o el hueco.
  t.en(0, 0, 0).sabana(8, 14, (u, v) => {
    const a = u * Math.PI, z = z0 + v * (z1 - z0), sube = (1 - suave(0, 0.32, v)) * Math.max(0, (tab - 0.27 - yt) * 0.8), h = yt + sube, e = Math.sign(Math.cos(a)) * Math.min(1, Math.abs(Math.cos(a)) ** 0.35);
    return [e * w * 0.5 * (1 - 0.12 * suave(0.5, 1, v)), Math.sin(a) > 0.01 ? c.piso + (h - c.piso) * Math.sin(a) ** 0.3 : c.piso, z];
  }, K.abajo);
  t.en(0, 0, 0).sabana(4, 1, (u, v) => { const y = c.piso + v * (yt - c.piso - 0.004); return [(2 * u - 1) * w * 0.43, y, z1]; }, K.abajo);
  if (C.radio) {
    // En los de antes la radio va en la consola, abajo del tablero.
    const B = sitio(0, C.radio, 0, -0.16).setPosition(0, tab + C.radio, borde + 0.012);
    t.de(B, 0, 0, -0.03).caja(w, 0.075, 0.07, 0.006, cara, { n: [1, 1, 1] });
    t.de(B, 0, 0, 0.0056).cartel(0.182, 0.058, LUGAR.radio, 0.6);
    for (const s of [-1, 1]) perilla(t, B, s * 0.078, -0.002, 0.006, 0.0125, s * 0.9, de(satinado, 0x2b2d30), CROMO);
  }
  // La base de la palanca: la placa, el fuelle y el pasador.
  t.en(0, yt + 0.001, pz, -Math.PI / 2 + 0.03).placa(marco4(w * 0.62, 0.15, 0.03), 0.01, 0.003, cara, { seg: 2 });
  const M = 9, F = [];
  for (let k = 0; k <= M; k++) { const v = k / M; F.push([0, yt + 0.006 + 0.075 * v, pz + 0.012 * v, 0.05 * (1 - 0.72 * v) + (k % 2 ? 0.0035 : 0), 0.056 * (1 - 0.74 * v) + (k % 2 ? 0.0035 : 0)]); }
  t.en(0, 0, 0).tubo(F, 14, de(E.epoca < 1985 ? goma : cuerina, 0x1c1d1f), { tapas: false });
  P.palanca = V(0, yt + 0.035, pz);
  P.consola = yt;
  if (C.vaso) for (const s of [-1, 1]) { t.en(s * 0.04, yt + 0.001, pz + 0.155, -Math.PI / 2).torno([[0.041, 0], [0.04, 0.004], [0.036, 0.005], [0.034, 0.001]], de(satinado, 0x55585c), { seg: 22 }); t.pone(new T.CircleGeometry(0.0355, 20).translate(0, 0, 0.0008), HONDO); }
  if (E.palanca.traccion) {
    // La palanca chica de la doble tracción.
    t.en(0, 0, 0).tubo([[0.055, yt, pz + 0.05, 0.02, 0.02], [0.055, yt + 0.03, pz + 0.054, 0.009, 0.009]], 10, de(goma, 0x1b1c1e)).tubo([[0.055, yt + 0.02, pz + 0.05, 0.005, 0.005], [0.056, yt + 0.12, pz + 0.075, 0.005, 0.005]], 8, CROMO);
    t.en(0.056, yt + 0.135, pz + 0.079).caja(0.03, 0.036, 0.03, 0.012, NEGRO, { n: [2, 2, 2] });
  }
  if (E.epoca > 2005) tecla(t, new T.Matrix4().makeRotationX(-1.2).setPosition(-0.03, yt + 0.006, pz - 0.1), 0, 0, 0, "candado"), tecla(t, new T.Matrix4().makeRotationX(-1.2).setPosition(0.03, yt + 0.006, pz - 0.1), 0, 0, 0, "usb");
  // El freno de mano: la funda, la palanca y el botón.
  const x = E.epoca < 1985 ? 0.07 : 0.05, zf = P.z + 0.04;
  t.en(0, 0, 0).tubo([[x, yt - 0.01, zf - 0.02, 0.02, 0.026], [x, yt + 0.03, zf - 0.075, 0.012, 0.015]], 10, de(goma, 0x1a1b1d));
  t.tubo([[x, yt + 0.022, zf - 0.06, 0.009, 0.009], [x, yt + 0.048, zf - 0.11, 0.0125, 0.014], [x, yt + 0.082, zf - 0.21, 0.013, 0.0155], [x, yt + 0.086, zf - 0.222, 0.01, 0.012]], 12, NEGRO).tubo([[x, yt + 0.086, zf - 0.22, 0.0055, 0.0055], [x, yt + 0.0895, zf - 0.231, 0.005, 0.005]], 8, E.epoca < 1985 ? CROMO : de(satinado, 0x777b7f));
}

function columna(t, X, E) {
  const { P, borde } = X, B = P.base, moderna = E.epoca > 2000;
  // El cubrecolumna, en los ejes del volante: por atrás de la maza hasta el tablero.
  t.de(B, 0, -0.012, -0.12).caja(0.105, 0.105, 0.17, 0.03, de(plastico, 0x26282b), { n: [2, 2, 2], deforma: (v) => { if (v.z > 0) v.x *= 0.86; } });
  t.de(B, 0, -0.012, -0.036).torno([[0.05, -0.004], [0.048, 0.004], [0.03, 0.006]], HONDO, { seg: 20 });
  // Las palancas: luces y limpiaparabrisas, con sus marcas.
  for (const s of [-1, 1]) {
    if (E.epoca < 1980 && s > 0) continue; // el 12 tenía una sola
    t.de(B).tubo([[s * 0.045, 0.004, -0.075, 0.007, 0.007], [s * 0.1, 0.012, -0.066, 0.0062, 0.0075], [s * 0.15, 0.018, -0.058, 0.0062, 0.0085], [s * 0.176, 0.021, -0.054, 0.0058, 0.0095], [s * 0.18, 0.0215, -0.053, 0.0035, 0.006]], 10, NEGRO);
    t.fino = true;
    for (const [k, i] of [[0.115, s < 0 ? "luces" : "ventana"], [0.152, s < 0 ? "niebla" : "luneta"]]) t.de(B, s * k, 0.0145 + (k - 0.115) * 0.1, -0.0525 + (k - 0.115) * 0.15, -0.1).cartel(0.0085, 0.0085, ICONOS[i], 0.3);
    t.fino = false;
  }
  if (!E.llave) return;
  // El tambor con la llave puesta, su llavero y la chapita.
  t.de(B, 0.058, -0.03, -0.075, 0, 0.7).torno([[0.017, -0.01], [0.017, 0.006], [0.014, 0.009], [0.0125, 0.0095], [0.0125, 0.0085], [0, 0.0085]], moderna ? NEGRO : CROMO, { seg: 20 });
  t.de(B, 0.0665, -0.03, -0.065, 0, 0.7).caja(0.004, 0.017, 0.024, 0.0015, CROMO, { n: [1, 1, 1] });
  t.de(B, 0.078, -0.03, -0.0535, 0, 0.7).caja(0.009, 0.026, 0.026, 0.004, NEGRO, { n: [1, 1, 1] });
  t.de(B, 0.0845, -0.047, -0.046, 0, 0.7).pone(new T.TorusGeometry(0.009, 0.0009, 5, 16), CROMO);
  t.de(B, 0.0855, -0.078, -0.052, 0, 0.7, 0.1).caja(0.022, 0.044, 0.003, 0.0012, de(cuerina, 0x8a2a22), { n: [1, 2, 1] });
}

/** La palanca, en los ejes de su hueso, con la perilla de cada uno. Devuelve dónde queda (para la mano). */
export function palanca(t, nombre) {
  const { l, perilla: q } = tableroDe(nombre).palanca, z = 0.03 + 0.03 * (l > 0.2);
  t.en(0, 0, 0).tubo([[0, 0, 0, 0.0065, 0.0065], [0, l * 0.5, z * 0.35, 0.006, 0.006], [0, l, z, 0.0055, 0.0055]], 8, CROMO);
  const y = l + 0.012, tilt = 0.18;
  if (q === "bola") t.en(0, y, z).pone(new T.SphereGeometry(0.0225, 18, 12), de(laca, 0x17181a));
  else if (q === "pera") t.en(0, y - 0.024, z, tilt - Math.PI / 2).torno([[0.009, -0.004], [0.012, 0.004], [0.018, 0.022], [0.0235, 0.038], [0.0225, 0.047], [0.0165, 0.0515], [0, 0.0525]], NEGRO, { seg: 18 });
  else t.en(0, y, z, tilt).caja(0.044, 0.056, 0.05, 0.019, de(cuero, 0x202225), { n: [3, 3, 3], deforma: (v) => { const s = v.y / 0.056 + 0.5; v.x *= 0.72 + 0.28 * suave(0, 0.75, s); v.z = v.z * (0.7 + 0.3 * suave(0, 0.7, s)) + 0.004 * s; } }), t.en(0, y - 0.03, z).torno([[0.0125, -0.003], [0.013, 0.001], [0.0115, 0.0035]], CROMO, { seg: 16 });
  const cima = q === "bola" ? 0.0227 : 0.0285;
  t.en(0, y + (q === "pera" ? 0.0285 : cima) * 1, z + (q === "bola" ? 0.004 : 0.0056), tilt - Math.PI / 2).cartel(0.026, 0.026, LUGAR.perilla, 0.12);
  return V(0, y + 0.012, z + 0.012);
}

// El contorno del aro en `a`: el achatado del 208 le saca arriba y abajo, no donde van las manos.
const chato = (a, k) => { const s = Math.abs(Math.sin(a)); return s > k ? 1 - (s - k) * 0.72 * (s - k + 0.55) : 1; };
/** El aro: r, el grueso (de costado y de frente) y su contorno. color(a, b): a, la vuelta del aro; b, la del grueso. */
export function aro(t, r, gx, gz, color, { forma = () => 1, seg = 64, n = 12 } = {}) {
  t.de(t.base).sabana(seg, n, (u, v) => { const a = u * 2 * Math.PI, b = v * 2 * Math.PI, R = r * forma(a) + gx * Math.cos(b); return [R * Math.cos(a), R * Math.sin(a), gz * Math.sin(b)]; }, typeof color === "function" ? (m) => color(Math.atan2(m.y, m.x), Math.atan2(m.z, Math.hypot(m.x, m.y) - r)) : color);
}
/** El volante de cada uno, en los ejes de su hueso: el centro en 0, el aro en el plano xy, el que maneja en +z. */
export function volanteDe(t, nombre, r) {
  const E = tableroDe(nombre), tipo = E.volante, negro = de(plastico, 0x232528), c = E.color;
  t.base = new T.Matrix4();
  const rayo = (a, r0, r1, w0, w1, g, color, z0 = -0.014, z1 = -0.002) => t.en(0, 0, 0, 0, 0, a).sabana(1, 1, () => [0, 0, 0], color) && t.en(0, 0, 0, 0, 0, a).tubo(Array.from({ length: 6 }, (_, i) => { const k = i / 5; return [r0 + (r1 - r0) * k, 0, z0 + (z1 - z0) * k * k, w0 + (w1 - w0) * k, g]; }), 12, color),
    tapa = (C, d, color, o = {}) => t.en(0, 0, -0.022).placa(C, d, 0.007, color, { panza: 0.006, seg: 3, fino: 0.035, ...o }),
    maza = (w = 0.036) => t.en(0, 0, 0).tubo([[0, 0, -0.012, w, w], [0, 0, -0.045, w * 1.12, w * 1.12]], 18, negro),
    bocina = (x, y, z = 0.012) => t.en(x, y, z).cartel(0.017, 0.017, ICONOS.bocina, 0.1);
  if (tipo === "dosRayos") {
    // El del 12: aro fino y grande, dos rayos anchos caídos y la almohadilla rectangular.
    aro(t, r, 0.0105, 0.0115, de(goma, 0x1f2023));
    for (const a of [-0.36, Math.PI + 0.36]) rayo(a, 0.03, r - 0.004, 0.027, 0.02, 0.0045, de(goma, 0x222326), -0.022);
    maza(0.04);
    tapa(marco4(0.15, 0.076, 0.012, 0, -0.018), 0.032, de(cuerina, 0x26272a));
    t.en(0, -0.018, 0.0165).placa(marco4(0.1, 0.034, 0.006), 0.002, 0.0006, de(satinado, 0x3a3c3f), { seg: 1 });
    bocina(0, -0.018, 0.0192);
  } else if (tipo === "clasico") {
    // El del 504: tres rayos de chapa con agujeros y el botón redondo.
    aro(t, r, 0.011, 0.012, de(goma, 0x1c1b1b));
    for (const a of [-0.12, Math.PI + 0.12, -Math.PI / 2]) { rayo(a, 0.03, r - 0.004, 0.019, 0.013, 0.0026, de(metal, 0xb4b7ba), -0.026); for (const k of [0.44, 0.58, 0.71]) t.en(Math.cos(a) * r * k, Math.sin(a) * r * k, -0.022 + 0.022 * k * k + 0.0012).pone(new T.CircleGeometry(0.0058, 12), HONDO); }
    maza(0.044);
    t.en(0, 0, -0.012).torno([[0.052, -0.014], [0.054, 0.0], [0.05, 0.012], [0.036, 0.021], [0.018, 0.024], [0, 0.0245]], de(cuerina, 0x232222), { seg: 28 });
    t.en(0, 0, 0.0118).torno([[0.02, -0.004], [0.0205, 0.001], [0.018, 0.0018], [0.017, 0.0008], [0, 0.0008]], de(metal, 0xc4c7ca), { seg: 22 });
    bocina(0, 0, 0.0138);
  } else if (tipo === "tresCuero") {
    // El deportivo de los noventa: chico, forrado en cuero con costura roja, tres rayos y una almohadilla cuadrada.
    aro(t, r, 0.0135, 0.0145, de(cuero, 0x222427));
    for (const a of [0.1, Math.PI - 0.1, -Math.PI / 2]) rayo(a, 0.05, r - 0.006, 0.024, 0.016, 0.0085, negro);
    maza();
    tapa(contorno([[-0.064, 0.042, 0.012], [0.064, 0.042, 0.012], [0.056, -0.05, 0.012], [-0.056, -0.05, 0.012]]), 0.034, de(cuerina, 0x26282b));
    t.en(0, 0.002, 0.0185).placa(marco4(0.03, 0.012, 0.003), 0.0018, 0.0005, de(satinado, 0x7c1c1a), { seg: 1 });
    costura(t, Array.from({ length: 25 }, (_, i) => { const a = -0.55 + (i / 24) * (Math.PI + 1.1); return [Math.cos(a) * (r - 0.0136), Math.sin(a) * (r - 0.0136), 0.002]; }), 0xa8322c, 0.007);
  } else if (tipo === "tresRayos") {
    aro(t, r, 0.0145, 0.0155, (a, b) => de(cuero, Math.abs(Math.sin(a)) < 0.62 ? 0x2a2c30 : 0x222427));
    for (const a of [0.02, Math.PI - 0.02]) rayo(a, 0.05, r - 0.006, 0.03, 0.019, 0.009, negro);
    rayo(-Math.PI / 2, 0.05, r - 0.006, 0.03, 0.022, 0.008, negro);
    rayo(-Math.PI / 2, 0.066, r - 0.012, 0.014, 0.012, 0.0098, de(satinado, 0x9ba0a4));
    maza();
    tapa(contorno([[-0.072, 0.045, 0.03], [0.072, 0.045, 0.03], [0.074, -0.02, 0.03], [0.036, -0.066, 0.022], [-0.036, -0.066, 0.022], [-0.074, -0.02, 0.03]]), 0.036, negro);
    t.en(0, 0.002, 0.0185).torno([[0.0195, -0.003], [0.0195, 0.0004], [0.0175, 0.0012], [0.0165, 0.0004], [0, 0.0006]], de(satinado, 0xa9adb1), { seg: 24 });
    bocina(-0.046, 0.004, 0.0165), bocina(0.046, 0.004, 0.0165);
  } else if (tipo === "cuatro" || tipo === "cuatroBajo") {
    const bajo = tipo === "cuatroBajo", claro = bajo ? de(plastico, 0x4a4843) : negro;
    aro(t, r, 0.0135, 0.0145, bajo ? de(plastico, 0x44423e) : de(plastico, 0x2a2c30));
    for (const a of bajo ? [-0.1, Math.PI + 0.1, -1.02, Math.PI + 1.02] : [0.14, Math.PI - 0.14, -0.92, Math.PI + 0.92]) rayo(a, 0.05, r - 0.006, 0.02, 0.0135, 0.0085, claro);
    maza();
    tapa(bajo ? contorno([[-0.094, 0.028, 0.03], [0.094, 0.028, 0.03], [0.082, -0.07, 0.034], [-0.082, -0.07, 0.034]]) : contorno([[-0.083, 0.052, 0.034], [0.083, 0.052, 0.034], [0.07, -0.064, 0.036], [-0.07, -0.064, 0.036]]), 0.036, claro, { panza: 0.009 });
    t.en(0, bajo ? -0.016 : 0, 0.0205).torno([[0.017, -0.004], [0.017, 0.0004], [0.0155, 0.001], [0, 0.0008]], bajo ? claro : de(satinado, 0x8d9195), { seg: 22 });
    for (const s of [-1, 1]) bocina(s * 0.052, bajo ? -0.01 : 0.006, 0.0172);
    if (E.volanteTeclas) for (const s of [-1, 1]) { t.en(s * 0.1, 0.018, 0.0).placa(marco4(0.034, 0.03, 0.007), 0.009, 0.002, de(satinado, 0x15161a), { seg: 1 }); for (const [y, i] of [[0.025, "mas"], [0.011, "menos"]]) t.en(s * 0.1, y, 0.0096).cartel(0.009, 0.009, ICONOS[i], 0.5); }
  } else {
    // El del 208: chico, achatado arriba y abajo, con dos rayos anchos y el de abajo abierto.
    const forma = (a) => chato(a, 0.74);
    aro(t, r, 0.0155, 0.0165, (a) => (Math.abs(Math.sin(a)) > 0.86 ? de(laca, 0x15161a) : de(cuero, Math.abs(Math.sin(a)) < 0.6 ? 0x26282c : 0x2b2d31)), { forma });
    for (const a of [0.04, Math.PI - 0.04]) rayo(a, 0.05, r - 0.006, 0.031, 0.02, 0.0095, negro);
    const yb = -r * forma(-Math.PI / 2);
    for (const s of [-1, 1]) t.en(0, 0, 0).tubo([[s * 0.026, -0.045, -0.01, 0.009, 0.007], [s * 0.029, -0.1, -0.006, 0.0085, 0.006], [s * 0.032, yb + 0.006, -0.001, 0.01, 0.006]], 10, de(satinado, 0x8f959a));
    maza();
    tapa(contorno([[-0.066, 0.043, 0.028], [0.066, 0.043, 0.028], [0.07, -0.012, 0.03], [0.04, -0.058, 0.024], [-0.04, -0.058, 0.024], [-0.07, -0.012, 0.03]]), 0.037, de(cuerina, 0x26282c));
    t.en(0, 0.0, 0.0195).torno([[0.0175, -0.004], [0.0175, 0.0004], [0.016, 0.001], [0, 0.0007]], de(laca, 0x24272b), { seg: 24 });
    for (const s of [-1, 1]) { t.en(s * 0.1, 0.004, 0.001).placa(marco4(0.036, 0.034, 0.008), 0.009, 0.002, de(laca, 0x0c0d0f), { seg: 1 }); for (const [x, y, i] of s < 0 ? [[0, 0.01, "mas"], [0, -0.01, "menos"]] : [[0, 0.01, "pista"], [0, -0.01, "fono"]]) t.en(s * 0.1 + x, y + 0.004, 0.0106).cartel(0.0095, 0.0095, ICONOS[i], 0.6); }
    costura(t, Array.from({ length: 13 }, (_, i) => { const a = -0.5 + i / 12; return [Math.cos(a) * (r - 0.0158), Math.sin(a) * (r - 0.0158), 0.002]; }), E.costura, 0.007);
    costura(t, Array.from({ length: 13 }, (_, i) => { const a = Math.PI - 0.5 + i / 12; return [Math.cos(a) * (r - 0.0158), Math.sin(a) * (r - 0.0158), 0.002]; }), E.costura, 0.007);
  }
}
/** Lo que se mueve en el cuadro, cada cosa en los ejes de su hueso: las dos agujas y las flechas. */
export function agujas(t, nombre, P, huesos) {
  const E = tableroDe(nombre), color = de(satinado, E.aguja);
  P.dial.forEach((d, i) => {
    t.hueso = huesos.aguja[i];
    const l = d.r * (d.que === "n" ? 0.74 : 0.84), w = Math.max(0.0013, d.r * 0.03);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute([-w, -l * 0.2, 0, w, -l * 0.2, 0, w * 0.35, l, 0, -w, -l * 0.2, 0, w * 0.35, l, 0, -w * 0.35, l, 0], 3));
    g.computeVertexNormals();
    t.en(0, 0, 0).pone(g, color, 1);
    t.torno([[d.r * 0.15, -0.0025], [d.r * 0.15, 0.001], [d.r * 0.12, 0.0024], [0, 0.0026]], de(satinado, 0x141517), { seg: 16 });
  });
  huesos.flecha.forEach((h, i) => { const s = i ? 1 : -1; t.hueso = h; t.en(0, 0, 0).pone(new T.ShapeGeometry(new T.Shape([[0.0055, 0], [0, 0.005], [0, 0.0022], [-0.0045, 0.0022], [-0.0045, -0.0022], [0, -0.0022], [0, -0.005]].map(([x, y]) => new T.Vector2(s * x, y)))), de(satinado, 0x27e04a), 2.2); });
}
export { tela, alfombra };
