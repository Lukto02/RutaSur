// Los dos puentes atirantados del Paraná: sólo torres, tirantes y sus pilotes. La calzada, las vigas y las pilas las hace bridges.js, así
// que acá las torres van por fuera del tablero del juego (`borde`) y los tirantes bajan hasta su altura (`tablero`, de puentes-grandes.js,
// la misma tabla que usa la calzada): x corre a lo largo del puente y el cero de y es el agua.
import { tablero as alto } from "../calles/puentes-grandes.js";
import { cana, quad } from "./patagonia-nea-piezas.js";

/** Pata de hormigón de sección rectangular entre dos puntos: a a lo largo del puente, b a lo ancho (en cada punta). */
function pata(l, p, q, [a0, b0], [a1, b1], color, foco = 0.6) {
  const c = ([x, y, z], a, b) => [[x - a / 2, y, z - b / 2], [x + a / 2, y, z - b / 2], [x + a / 2, y, z + b / 2], [x - a / 2, y, z + b / 2]],
    A = c(p, a0, b0),
    B = c(q, a1, b1);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quad(l, A[i], B[i], B[j], A[j], color, { foco, f: i % 2 ? 0.92 : 1 });
  }
  quad(l, B[3], B[2], B[1], B[0], color, { foco });
}
const tirante = (l, a, b, r, det) => cana(l, a, b, r, 0xc4c2ba, { lados: det ? 5 : 3, foco: 0.5 });

export default {
  *"puente-belgrano"({ cerca, lejos }) {
    const H = 0x9d978a,
      LUZ = 122.5,
      borde = 5.4,
      tablero = (x) => alto("belgrano", x);
    for (const [l, det] of [[cerca, true], [lejos, false]])
      for (const s of [-1, 1]) {
        const x0 = s * LUZ,
          D = tablero(x0),
          Y = (v) => D + v - 37; // las alturas de las torres se midieron con el tablero a 37 m
        // Cabezal de pilotes, y las patas en dos planos, uno a cada lado de la calzada.
        l.caja(x0, -4, 0, 36, 7.5, 24, 0x7d776c);
        if (det) for (const k of [-1, 1]) l.caja(x0 + k * 17.6, 0.6, 0, 1.2, 1.4, 25, 0x6a655c);
        for (const k of [-1, 1]) {
          const z = k * (borde + 1.3);
          for (const e of [-1, 1]) {
            // La A: del cabezal a la punta; y el puntal inclinado que toma el tablero más afuera.
            pata(l, [x0 + e * 8, 3, z * 1.12], [x0 + e * 2.3, Y(82), z * 0.86], [2.8, 2], [2.2, 1.7], H);
            pata(l, [x0 + e * 10, 3, z * 0.8], [x0 + e * 17, D - 2.2, z * 0.8], [2.2, 1.6], [2.2, 1.6], H);
          }
          // Traba de arriba, a lo largo.
          l.caja(x0, Y(79.5), z * 0.86, 6.8, 3.5, 1.8, H, { foco: 0.7 });
          // Dos tirantes por lado, cada uno de un par de cables.
          for (const e of [-1, 1])
            for (const [y, d] of [[77, 78], [70, 48]])
              for (const o of det ? [-0.35, 0.35] : [0]) {
                const x = x0 + e * d;
                tirante(l, [x0 + e * 2.6, Y(y), z * 0.88 + o], [x, tablero(x) - 0.6, k * (borde + 0.9) + o], det ? 0.14 : 0.28, det);
              }
          if (det) for (const e of [-1, 1]) for (const d of [78, 48]) cerca.caja(x0 + e * d, tablero(x0 + e * d) - 1.6, k * (borde + 0.9), 1.6, 1.8, 1.4, H);
        }
        // Pórtico entre los dos planos y viga bajo el tablero.
        for (const e of [-1, 1]) l.caja(x0 + e * 2.4, Y(78.8), 0, 2, 4.2, (borde + 1.3) * 1.75, H, { foco: 0.7 });
        for (const e of [-1, 1]) l.caja(x0 + e * 17, D - 4, 0, 2.4, 1.8, 15, H);
        l.caja(x0, D - 4.2, 0, 15, 1.6, (borde + 1.3) * 2, H);
        yield;
        if (det) {
          // Defensas flotantes amarradas alrededor de las pilas.
          for (const k of [-1, 1]) cerca.caja(x0 + 4, -0.4, k * 34, 40, 1.6, 4, 0x5c564e);
          for (const k of [-1, 1]) cerca.caja(x0 + k * 2.2, Y(83), 0, 0.12, 2.6, 0.12, 0xc8503c);
        }
        yield;
      }
  },
  *"puente-posadas"({ cerca, lejos }) {
    const H = 0xb5aa97,
      LUZ = 164,
      borde = 7.6,
      tablero = (x) => alto("san-roque", x);
    for (const [l, det] of [[cerca, true], [lejos, false]])
      for (const s of [-1, 1]) {
        const x0 = s * LUZ,
          D = tablero(x0),
          // Semiancho de la A a la altura y: pasa 1,6 m afuera del tablero.
          w = (y) => 0.9 + ((borde + 1.7) * (86 - y)) / (86 - D);
        l.caja(x0, -4, 0, 14, 6.8, 34, 0x8a7f70);
        for (const k of [-1, 1]) {
          pata(l, [x0, 2.8, k * w(2.8)], [x0, D, k * w(D)], [4.4, 2.4], [4, 2.2], H);
          pata(l, [x0, D, k * w(D)], [x0, 87, k * w(87)], [4, 2.2], [3, 1.7], H);
        }
        l.caja(x0, D - 4.4, 0, 3.4, 2.2, w(D) * 2, H).caja(x0, 60, 0, 3, 1.8, w(60) * 2, H, { foco: 0.7 }).caja(x0, 84, 0, 3.2, 4, 3.4, H, { foco: 0.7 });
        yield;
        // Abanico de tirantes en dos planos: 330 m de vano al medio y 115 de cada lado.
        const N = det ? 13 : 5;
        for (const k of [-1, 1])
          for (const e of [-1, 1]) {
            const largo = e === -s ? 155 : 112;
            for (let i = 1; i <= N; i++) {
              const t = i / N,
                x = x0 + e * largo * (0.1 + 0.9 * t),
                y = 63 + 21 * t;
              tirante(l, [x0 + e * 1.4, y, k * w(y)], [x, tablero(x) - 0.4, k * (borde + 0.3)], det ? 0.13 : 0.26, det);
            }
            yield;
          }
        if (det) cerca.caja(x0, 88, 0, 0.3, 2, 0.3, 0xc8503c);
      }
  },
};
