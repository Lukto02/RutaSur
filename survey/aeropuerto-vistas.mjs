// En ejes del aeropuerto: x a lo largo de la pista hacia el sudeste, -z hacia el rio. h: rumbo del auto respecto del frente (0 mira al rio, 90 al SE, -90 al NO)
export const LUGARES = { aep: { lat: -34.5592, lon: -58.4156, rumbo: 34 }, eze: { lat: -34.817043, lon: -58.539624, rumbo: 0 }, cba: { lat: -31.303639, lon: -64.206166, rumbo: 0 }, brc: { lat: -41.152711, lon: -71.154244, rumbo: 0 } };
const A = [60, -405];
export const VISTAS = { aep: {
  costaNO: { auto: [-330, -372], h: 85 }, costaB: { auto: [-60, -405], h: 90 }, costaSE: { auto: [330, -405], h: -90 }, acceso: { auto: [60, -386], h: 90 }, costaLejos: { auto: [-900, -205], h: 80 },
  lugones: { auto: [400, 318], h: -90 },
  frente: { auto: A, x: 60, z: -470, y: 6, mira: [60, -330], my: 9, fov: 70 }, frenteC: { auto: A, x: 170, z: -425, y: 2, mira: [30, -355], my: 9, fov: 65 },
  sectorC: { auto: A, x: 300, z: -425, y: 5, mira: [170, -345], my: 8, fov: 65 },
  arriba: { auto: A, x: -250, z: -620, y: 230, mira: [80, -260], my: 0, fov: 55 }, arribaS: { auto: A, x: 560, z: -480, y: 130, mira: [40, -230], my: 0, fov: 60 },
  cenital: { auto: A, x: 60, z: -395, y: 330, mira: [60, -400], my: 0, fov: 60 }, cenitalR: { auto: A, x: 330, z: -400, y: 330, mira: [330, -405], my: 0, fov: 60 },
  plataforma: { auto: A, x: -120, z: -120, y: 25, mira: [90, -300], my: 5, fov: 65 }, pista: { auto: A, x: -1150, z: -10, y: 60, mira: [-600, -10], my: 0, fov: 60 }, hangares: { auto: A, x: 330, z: 90, y: 35, mira: [450, 260], my: 0, fov: 70 },
}, 
  eze: { auto: { auto: [170, -300], h: 200 }, arriba: { auto: [170, -300], x: 350, z: -750, y: 260, mira: [0, -250], my: 0, fov: 60 }, plataforma: { auto: [170, -300], x: -330, z: 60, y: 30, mira: [-100, -200], my: 5, fov: 65 }, cab: { auto: [170, -300], x: -1400, z: 190, y: 45, mira: [-900, 303], my: 0, fov: 60 } },
  cba: { arriba: { auto: [-760, 1380], x: -950, z: 1650, y: 200, mira: [-560, 1250], my: 0, fov: 60 }, plataforma: { auto: [-760, 1380], x: -430, z: 1130, y: 25, mira: [-640, 1330], my: 5, fov: 65 }, cab: { auto: [-760, 1380], x: -190, z: 2600, y: 45, mira: [-190, 2200], my: 0, fov: 60 } },
  brc: { arriba: { auto: [-640, -830], x: -640, z: -1050, y: 170, mira: [-560, -600], my: 0, fov: 60 }, plataforma: { auto: [-640, -830], x: -420, z: -480, y: 25, mira: [-620, -720], my: 5, fov: 65 }, cab: { auto: [-640, -830], x: -1560, z: -760, y: 45, mira: [-1100, -550], my: 0, fov: 60 } } };
