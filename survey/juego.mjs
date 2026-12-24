// Ayudas para las pruebas en el juego (con el servidor en 5194) cuando otros agentes guardan
// archivos y vite recarga la página en el medio.
//
// - `listo(p)`: espera el mundo, el auto propio, el tránsito y #coords, y marca la página
//   (`__marca`). Una recarga borra la marca.
// - `gameWait(p, s)`: espera s de tiempo de juego (`__time` de main.js; con SwiftShader cada cuadro
//   avanza como mucho 0,09 s, así que el tiempo real no sirve). Si la página se recargó, tira
//   `Recarga`.
// - `intentos(p, url, fn)`: abre la página y corre fn; si se recargó en el medio, espera que vuelva a
//   estar lista y la corre de nuevo (hasta 6 veces).
export class Recarga extends Error {}

export async function listo(p) {
  await p.waitForFunction(() => globalThis.__world && globalThis.__car && globalThis.__traffic && document.querySelector("#coords")?.textContent, undefined, {
    timeout: 300000,
    polling: 250,
  });
  await p.evaluate(() => (globalThis.__marca = 1));
}

export async function gameWait(p, secs) {
  const t0 = await p.evaluate(() => (globalThis.__marca ? globalThis.__time || 0 : -1)).catch(() => -1);
  if (t0 < 0) throw new Recarga("recargó");
  try {
    await p.waitForFunction(([t, s]) => !globalThis.__marca || (globalThis.__time || 0) >= t + s, [t0, secs], { timeout: 240000, polling: 100 });
  } catch {
    throw new Recarga("recargó o se colgó");
  }
  if (!(await p.evaluate(() => globalThis.__marca).catch(() => 0))) throw new Recarga("recargó");
}

const reload = (e) => e instanceof Recarga || /context was destroyed|navigat|Target closed|frame was detached/i.test(e?.message || "");

export async function intentos(p, url, fn, veces = 6) {
  await p.goto(url, { timeout: 180000 });
  for (let k = 0; k < veces; k++) {
    try {
      await listo(p);
      await gameWait(p, 1.5);
      return await fn();
    } catch (e) {
      if (!reload(e)) throw e;
      console.log("(se recargó la página: otra vez)");
      for (const key of ["KeyW", "KeyS", "KeyA", "KeyD", "Space"]) await p.keyboard.up(key).catch(() => 0);
    }
  }
  throw new Error("la página se recargó " + veces + " veces");
}
