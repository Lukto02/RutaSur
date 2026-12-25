// La caja de cada calle de una tesela, en un solo arreglo de números: [x mín, x máx, z mín, z máx, medio ancho] por calle, en el orden de
// `roads`. `World.nearest` con más de 12 m de radio las recorre todas (la policía lo pide en cada cuadro), y leerlas de a una de cada
// calle era el 7 % del procesador andando por el centro. Las calles de una tesela ya cargada no se mueven.
export const CAJA = 5;
export function cajasDe(tesela) {
  const R = tesela.roads;
  let C = tesela.cajas;
  if (C?.de === R && C.length === R.length * CAJA) return C;
  C = tesela.cajas = new Float64Array(R.length * CAJA);
  C.de = R;
  for (let n = 0, k = 0; n < R.length; n++, k += CAJA) {
    const r = R[n];
    (C[k] = r[6]), (C[k + 1] = r[7]), (C[k + 2] = r[8]), (C[k + 3] = r[9]);
    C[k + 4] = r[4] / 2 + (r.cuna ? 6 : 0);
  }
  return C;
}
