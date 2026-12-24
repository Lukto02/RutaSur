// Cada taller, distinto: nombre, rubro, colores, techo y lo que tiene en la puerta. Sale todo de su semilla (fija por lugar).
const APODOS = ["Cacho", "Tito", "Beto", "Pocho", "Coco", "Lito", "Quique", "Toto", "Chiche", "Pepe", "Nacho", "Rulo", "Mingo", "Cholo", "Tincho", "Pancho", "Lalo", "Nito", "Horacio", "Rubén", "Osvaldo", "Oscar", "Norma", "Mirta", "Raúl", "Hugo"],
  APELLIDOS = ["Pereyra", "Giménez", "Ferrari", "Sosa", "Bianchi", "Ledesma", "Rossi", "Acosta", "Villalba", "Moretti", "Quiroga", "Benítez"],
  LUGARES = ["El Cruce", "La Curva", "El Trébol", "La Posta", "El Rayo", "La Bajada", "El Pistón", "La Biela", "El Embrague", "La Esquina"],
  RUBROS = ["MECÁNICA GENERAL", "TREN DELANTERO", "FRENOS Y EMBRAGUES", "ALINEACIÓN Y BALANCEO", "ELECTRICIDAD DEL AUTO", "CHAPA Y PINTURA", "SUSPENSIÓN Y GOMAS", "INYECCIÓN Y ESCAPES", "LUBRICENTRO"],
  PERSIANAS = ["NO ESTACIONAR", "GARAGE", "GOMERÍA", "ENTRADA DE AUTOS", "", ""];
// muro, zócalo y dintel, filo, fondo y letra del cartel.
export const PALETAS = [
  { muro: 0xd9d6cc, oscuro: 0x1d262c, filo: 0xd5fa48, cartel: "#1d262c", letra: "#d5fa48", chica: "#f2f3f2" },
  { muro: 0xe6dcc0, oscuro: 0x7d2a22, filo: 0xe8c04a, cartel: "#8d2b22", letra: "#fff3d6", chica: "#f0c95a" },
  { muro: 0xcfd8dc, oscuro: 0x1f4468, filo: 0xf2f3f2, cartel: "#f3f1e8", letra: "#1d4f86", chica: "#b3261e" },
  { muro: 0xc9b995, oscuro: 0x4a4036, filo: 0xc8641e, cartel: "#f0b323", letra: "#1b1b1b", chica: "#8a1f17" },
  { muro: 0xbfcdb4, oscuro: 0x25462f, filo: 0xf0e6c8, cartel: "#25462f", letra: "#f4ecd2", chica: "#e6b84a" },
  { muro: 0xe9e7e1, oscuro: 0x2b2b2d, filo: 0xc8211b, cartel: "#c8211b", letra: "#ffffff", chica: "#ffe9b0" },
  { muro: 0x9a583f, oscuro: 0x5b5a56, filo: 0xd8d3c6, cartel: "#ece7d9", letra: "#26303a", chica: "#a33a22" },
  { muro: 0xa9c4cf, oscuro: 0x35424a, filo: 0xf0a63c, cartel: "#35424a", letra: "#ffb84d", chica: "#e9eef0" },
];
export const TECHOS = ["plano", "parapeto", "aguas", "curvo"];

function azar(a) {
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Todo lo que cambia de un taller a otro. */
export function fichaTaller(semilla) {
  const r = azar(semilla >>> 0),
    de = (l) => l[Math.floor(r() * l.length)],
    k = r();
  const nombre =
    k < 0.5 ? "Taller " + de(APODOS)
    : k < 0.6 ? "Lo de " + de(APODOS)
    : k < 0.7 ? "Mecánica " + de(APODOS)
    : k < 0.8 ? "Taller Hnos. " + de(APELLIDOS)
    : k < 0.87 ? "Taller " + de(APELLIDOS) + " e Hijos"
    : "Taller " + de(LUGARES);
  const uno = de(RUBROS);
  let dos = de(RUBROS);
  if (dos === uno) dos = RUBROS[(RUBROS.indexOf(uno) + 1) % RUBROS.length];
  return { nombre, rubros: [uno, dos], paleta: Math.floor(r() * PALETAS.length), techo: Math.floor(r() * TECHOS.length), tanque: r() < 0.5, afuera: Math.floor(r() * 3), persiana: de(PERSIANAS), desde: 1958 + Math.floor(r() * 58) };
}
