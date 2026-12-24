// Línea de nieve de verano (la mayoría de las fotos son de verano y en invierno el juego no
// cambia): ~3.800 m en Mendoza, ~2.000 m en Bariloche (el Catedral, de 2.100 m, sin nieve en la
// foto br1 de enero), ~1.500 m en Esquel y ~850 m en el sur de Santa Cruz. Al norte de los 30°
// sólo los picos de más de 5.000 m.
export function snowline(lat) {
  const a = Math.abs(lat);
  return a >= 38 ? Math.max(600, 2400 - (a - 38) * 130) : a >= 30 ? 4600 - (a - 30) * 275 : 5000;
}
