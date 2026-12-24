import test from "node:test";
import assert from "node:assert/strict";
import { Automatica, Graficos, LIMITES, NOMBRES, OPCIONES, PERFILES, Ritmo, ajustes, clave, escalaDe, leer, radioCasas } from "./graficos.js";

test("alta y baja son las de siempre: las usan todas las comparaciones", () => {
  const a = ajustes(PERFILES.alta, { dpr: 1, fuerza: 0.6 }),
    b = ajustes(PERFILES.baja, { dpr: 1, fuerza: 0.6, fijo: true });
  assert.deepEqual([a.directo, a.escala, a.sombra.mapa, a.sombra.lejos, a.limite, a.niebla, a.transito, a.gente, a.suavizado, a.faroSombra, a.lamparas, a.hondo], [false, 1, 2048, 300, 1100, 0.0009, 42, 60, 4, true, 24, 0]);
  assert.deepEqual([b.directo, b.escala, b.sombra.mapa, b.sombra.lejos, b.limite, b.niebla, b.transito, b.gente, b.faroSombra, b.lamparas, b.hondo], [true, 0.87, 1024, 170, 560, 0.0016, 20, 30, false, 24, 0]);
  assert.deepEqual([a.sombra.cada, a.sombra.giro, b.sombra.cada, b.sombra.giro], [3, 0.9985, 5, 0.993]);
  assert.deepEqual([a.detalle.arbol, a.detalle.barrio, a.detalle.frentes, a.detalle.chico, a.detalle.motos], [380, 330, 168, 1, 90]);
  assert.deepEqual(a.detalle, b.detalle);
  assert.deepEqual([escalaDe(1, 2), escalaDe(0.87, 2), escalaDe(1, 1.25)], [1.5, 0.87, 1.25]);
  assert.deepEqual([500, 560, 1100, 1500].map(radioCasas), [465, 465, 680, 1250]);
});
test("cada perfil usa valores que existen y pide más que el anterior", () => {
  const orden = ["muybaja", "baja", "media", "alta", "ultra"];
  for (const n of orden) for (const [k, o] of Object.entries(OPCIONES)) assert.ok(o.valores.some(([v]) => v === PERFILES[n][k]), n + " " + k);
  for (const k of ["escala", "sombras", "distancia", "transito", "gente", "detalles"]) for (let i = 1; i < orden.length; i++) assert.ok(PERFILES[orden[i]][k] >= PERFILES[orden[i - 1]][k], k + " " + orden[i]);
  for (const n of orden) assert.ok(NOMBRES[n]);
});
test("de alta a media no se compila nada; a baja y a muy baja, sí", () => {
  const c = (n) => clave(ajustes(PERFILES[n], { fuerza: 0.6 }));
  assert.equal(c("alta"), c("media"));
  assert.notEqual(c("alta"), c("ultra"));
  assert.notEqual(c("alta"), c("baja"));
  assert.notEqual(c("baja"), c("muybaja"));
  // Sólo con el desenfoque también hay que pasar por post.js, y sin fuerza no.
  const op = { ...PERFILES.baja, desenfoque: true };
  assert.equal(ajustes(op, { fuerza: 0.5 }).directo, false);
  assert.equal(ajustes(op, { fuerza: 0 }).directo, true);
});
test("lo guardado roto o de otra versión vuelve a algo que anda", () => {
  for (const t of [null, "", "{", "null", "3", '"alta"', "[]", '{"perfil":"toString"}', '{"perfil":"__proto__"}', '{"perfil":7,"limite":"60","nivel":"ultra"}']) assert.deepEqual(leer(t), { perfil: "auto", opciones: null, nivel: "alta", limite: 0, fps: false }, t);
  const e = leer('{"perfil":"personalizada","opciones":{"sombras":9,"escala":"1","gente":0,"otra":1,"desenfoque":"si"},"limite":60,"fps":true,"nivel":"baja"}');
  assert.deepEqual(e.opciones, { ...PERFILES.alta, gente: 0 });
  assert.deepEqual([e.limite, e.fps, e.nivel], [60, true, "baja"]);
  // Personalizada sin opciones.
  assert.deepEqual(new Graficos({ texto: '{"perfil":"personalizada"}' }).opciones, PERFILES.alta);
});
test("tocar una opción pasa a personalizada partiendo de lo que se ve, y se guarda", () => {
  let texto = null;
  const g = new Graficos({ guarda: (t) => (texto = t) });
  assert.ok(g.auto);
  g.perfil("baja");
  g.opcion("sombras", 0);
  assert.equal(g.estado.perfil, "personalizada");
  assert.deepEqual(g.opciones, { ...PERFILES.baja, sombras: 0 });
  const otro = new Graficos({ texto, guarda: (t) => (texto = t) });
  assert.deepEqual(otro.opciones, g.opciones);
  // Ir a un perfil y volver: quedan las propias. Los perfiles no se ensucian.
  otro.perfil("ultra");
  otro.perfil("personalizada");
  assert.deepEqual(otro.opciones, g.opciones);
  assert.equal(PERFILES.baja.sombras, 1);
  // Lo que no existe no cambia nada.
  otro.opcion("sombras", 17);
  otro.opcion("nada", 1);
  otro.perfil("nada");
  otro.general("limite", 45);
  assert.deepEqual([otro.opciones.sombras, otro.estado.perfil, otro.estado.limite], [0, "personalizada", 0]);
  otro.general("limite", 30);
  otro.general("fps", true);
  assert.equal(otro.estado.perfil, "personalizada");
  assert.deepEqual([leer(texto).limite, LIMITES.includes(30)], [30, true]);
});
test("?calidad= fija el perfil sin mirar lo guardado ni guardar", () => {
  let n = 0;
  const g = new Graficos({ url: "alta", texto: '{"perfil":"muybaja","limite":30,"fps":true}', guarda: () => n++ });
  assert.deepEqual([g.estado.perfil, g.auto, g.estado.limite, g.estado.fps, n], ["alta", false, 0, false, 0]);
  assert.equal(new Graficos({ url: "cualquiera", texto: '{"perfil":"media"}' }).estado.perfil, "media");
  assert.equal(new Graficos({ url: "constructor" }).estado.perfil, "auto");
  assert.equal(g.ventana(200), false);
});
test("la automática: primero la resolución, después el perfil, y no insiste con lo que no aguantó", () => {
  const a = new Automatica();
  assert.equal(a.ventana(40), null); // una sola ventana lenta no alcanza
  assert.deepEqual(a.ventana(40), { nivel: "alta", factor: 0.87 });
  // Mejoró pero no alcanza: un paso más.
  a.ventana(33);
  assert.deepEqual(a.ventana(33), { nivel: "alta", factor: 0.75 });
  // Con menos píxeles anda igual: era el procesador, vuelve la resolución y baja el perfil.
  a.ventana(33);
  assert.deepEqual(a.ventana(33), { nivel: "media", factor: 1 });
  // Sobra un rato: no vuelve a alta, que ya falló.
  for (let i = 0; i < 40; i++) assert.equal(a.ventana(10), null);
  // Hasta el fondo, y ahí se queda.
  for (let i = 0; i < 40; i++) a.ventana(90);
  assert.deepEqual([a.nivel, a.ventana(90), a.ventana(90)], ["muybaja", null, null]);
});
test("la automática sube de a un paso si sobra, y una lenta suelta no cuenta", () => {
  const a = new Automatica("baja");
  for (let i = 0; i < 9; i++) assert.equal(a.ventana(12), null);
  assert.deepEqual(a.ventana(12), { nivel: "media", factor: 1 });
  for (let i = 0; i < 20; i++) assert.equal(a.ventana(i % 2 ? 60 : 12), null);
  assert.equal(new Automatica("ultra").nivel, "alta");
});
test("con límite de 30 la automática no toma por lentos los cuadros de 33 ms", () => {
  const a = new Automatica();
  for (let i = 0; i < 30; i++) assert.equal(a.ventana(33.4, 30), null);
  a.ventana(45, 30);
  assert.ok(a.ventana(45, 30));
});
test("el límite reparte los cuadros parejo en pantallas de 60, 144 y 75", () => {
  for (const [hz, tope, min, max] of [[60, 30, 29, 31], [60, 60, 59, 61], [144, 60, 57, 62], [75, 60, 55, 62], [60, 120, 59, 61]]) {
    const r = new Ritmo();
    let n = 0;
    for (let i = 0; i < hz * 4; i++) if (r.toca((i * 1000) / hz + (i % 3) * 0.2, tope)) n++;
    assert.ok(n / 4 >= min && n / 4 <= max, `${hz} Hz con tope ${tope}: ${n / 4}`);
  }
  const r = new Ritmo();
  assert.ok(r.toca(0, 0) && r.toca(0.1, 0));
  // Después de una pausa larga no recupera los atrasados de golpe.
  r.toca(1000, 30);
  let n = 0;
  for (let t = 9000; t < 9100; t += 5) if (r.toca(t, 30)) n++;
  assert.ok(n <= 5, String(n));
});
