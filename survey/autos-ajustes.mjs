// Cómo se pule cada modelo (survey/autos-pulir.mjs). L: largo real (el de MODELS, models.js). de: su carpeta en survey/cache/sketchfab.
// fuera: materiales que no van. pliegue: grados desde los que una arista queda marcada. quietos: materiales que no se curvan. propias: con las normales
// del modelo (las del Gol, el 208 y el 504 vienen por cara). cintura: abajo de esa altura (m) un vidrio es la tapa de un faro.
// juntas (survey/pulir.mjs): se marcan en píxeles sobre los planos a 250 px/m que saca survey/propio.mjs (cámara a 60 m, de lado con el auto
// centrado en 625 px y de arriba en 250 px) y acá pasan a metros.
const lado = (y0, solo, ...p) => ({ de: "lado", solo, p: p.map(([x, y]) => [(625 - x) / 250, 1.7 - (y - y0) / 250]) }),
  arriba = (y0, ...p) => ({ de: "arriba", p: p.map(([x, y]) => [(x - 250) / 250, 2.2 - (y - y0) / 250]) }),
  atras = (y0, solo, ...p) => ({ de: "atras", solo, p: p.map(([x, y]) => [(x - 1250) / 250, 1.9 - (y - y0) / 250]) });
export const AUTOS = {
  gol: { L: 3.89, parejo: {}, cintura: 0.7, fuera: /^(carpete|plastico)_spec1/, juntas: [lado(0, 0, [452, 197], [436, 214], [430, 290], [440, 352], [700, 352])] },
  p208: { L: 4.06, pliegue: 40, parejo: { vueltas: 8, tope: 14 },
    juntas: [
      lado(0, 0, [436, 185], [431, 230], [433, 300], [441, 353], [862, 353]),
      lado(0, 0, [690, 176], [691, 250], [696, 353]),
      lado(0, 0, [912, 168], [910, 215], [893, 262]),
      lado(0, -1, [975, 190], [1002, 190], [1002, 219], [972, 219], [972, 190], [980, 190]),
    ] },
  r12: { de: "r12b", L: 4.35, propias: true, parejo: {},
    juntas: [
      lado(900, 0, [404, 1080], [398, 1140], [400, 1200], [406, 1241], [818, 1241]),
      lado(900, 0, [657, 985], [657, 1085], [654, 1140], [655, 1241]),
      lado(900, 0, [868, 1078], [872, 1120], [862, 1155], [845, 1185]),
      arriba(1000, [75, 1035], [72, 1262], [250, 1262]),
      { de: "arriba", p: [[0, -1.5], [0.62, -1.5], [0.6, -2.03]] },
    ] },
  uno: { L: 3.69, propias: true, parejo: {}, cintura: 0.7, fuera: /^nterior/, alto: 1.12, juntas: [arriba(500, [84, 625], [81, 880])] },
  // tope: con más, lo negro de abajo se mete en el pasarruedas de atrás y frena a la rueda dibujada (ruedas.test.js).
  corolla: { L: 4.27, tope: 0.005, propias: true, parejo: {}, cintura: 0.65 },
  hilux: { L: 4.7, propias: true, parejo: {}, cintura: 1, yaw: 180, alto: 1.1,
    juntas: [
      lado(450, 0, [334, 575], [328, 640], [334, 700], [345, 739], [588, 739], [770, 739], [777, 700], [776, 600], [768, 520], [752, 464]),
      lado(450, 0, [588, 456], [588, 575], [588, 739]),
      arriba(500, [70, 524], [70, 680], [84, 726], [160, 712], [250, 707]),
      atras(500, 0, [1087, 680], [1087, 806], [1250, 806]),
    ] },
  // Las ruedas, de código (models.js): trae una sola, en el medio, para copiarla.
  ka: { L: 3.62, cintura: 0.8, propias: true, fuera: /^fh_(tire|rim3)/, saca: (p) => p.every((q) => Math.abs(q[0]) < 0.35 && q[1] < 0.5 && Math.abs(q[2]) < 1) },
  // Sin asientos, tablero ni pasamanos: no se ven detrás de los vidrios.
  o405: { L: 11.6, cintura: 0.9, propias: true, lado: 1600, minimo: 0.12, fuera: /interior|dash|gauges|pribor|tkan|salon/,
    // El frente está injertado: sus tiras de arriba se meten 2,5 m en la caja y la atravesaban en flecos.
    saca: (p) => { const z = p.map((q) => q[2]); return Math.min(...p.map((q) => q[1])) > 1.8 && Math.min(...z) < 2.1 && Math.min(...z) > 1.4 && Math.max(...z) > 3.9; } },
  p504: { L: 4.8, yaw: 180, parejo: {},
    juntas: [arriba(1500, [76, 1470], [76, 1742], [110, 1757], [250, 1757]), atras(1500, 0, [1108, 1712], [1104, 1800], [1110, 1828], [1250, 1828])] },
  furgon: { de: "doblo", L: 4.2, propias: true, parejo: {}, cintura: 0.95,
    // Una tabla de espejo a espejo, a la altura del volante.
    saca: (p, m) => !/GLASS/.test(m) && Math.max(...p.map((q) => q[0])) - Math.min(...p.map((q) => q[0])) > 1.2 && Math.min(...p.map((q) => q[1])) > 0.6 && Math.max(...p.map((q) => q[1])) < 1.4 && Math.abs(p[0][2] - 0.95) < 0.4,
    fuera: /^(CAR_AND_ENGINE_PARTS|MATTE_GREY)/,
    juntas: [
      lado(1350, 0, [410, 1522], [405, 1600], [410, 1692], [845, 1692]),
      lado(1350, 0, [675, 1352], [675, 1692]),
      lado(1350, 0, [886, 1352], [886, 1520], [872, 1580], [838, 1642]),
      atras(1500, 1, [1286, 1538], [1286, 1865]),
      atras(1500, 0, [1250, 1538], [1090, 1538], [1090, 1866], [1250, 1866]),
    ] },
};
// Los livianos (survey/autos-livianos.mjs): tris, los de la carrocería sin ruedas (models.js suma ~1.600 de ruedas y unos 600 de pasarruedas y piso).
// uv: cuánto pesa no correr el dibujo de la textura (el 208, el R12 y el Corolla traen ópticas y molduras pintadas).
export const LIVIANOS = {
  gol: { tris: 4800 },
  p208: { tris: 5000, uv: 1.2, modo: ["Prune", "Permissive"] },
  r12: { tris: 4000, uv: 1 },
  uno: { tris: 4200 },
  corolla: { tris: 4600, uv: 0.8 },
  hilux: { tris: 4400 },
  p504: { tris: 4000 },
  furgon: { tris: 4800 },
  ka: { tris: 4600 },
  // Con sus ruedas: las de código son de auto.
  o405: { tris: 9500, ruedas: false, uv: 1 },
};
