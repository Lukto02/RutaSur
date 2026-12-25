// Turno de la GPU: con GPU=1, a lo sumo dos Chromium usan la placa a la vez (la Intel integrada pierde el
// contexto WebGL con más: casas negras, árboles sin hojas, "Shader Error 1282" y CONTEXT_LOST_WEBGL).
// Se importa primero en cada herramienta que abre Chromium con la GPU:
//   import "./turno-gpu.mjs";
// Espera un lugar libre antes de seguir y lo suelta al salir el proceso. Un lugar de un proceso muerto o de
// más de 20 minutos se toma igual. TURNOS_GPU=1 cambia la cantidad. Por orden de llegada (espera-*.json): antes ganaba el que
// justo preguntaba, y con seis agentes una captura esperó 40 minutos sin turno.
// Tampoco arranca otro navegador con menos de 6 GB libres (cada uno usa de 1,5 a 3): el 25/12 quedó 1,3 GB. RAM_MIN=0 lo apaga.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "cache", "turnos-gpu");
const lugares = Math.max(1, +(process.env.TURNOS_GPU || 2));
const RAM_MIN = +(process.env.RAM_MIN ?? 6) * 2 ** 30;
const vivo = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === "EPERM";
  }
};
const vencido = (f) => {
  try {
    const { pid, t } = JSON.parse(fs.readFileSync(f, "utf8"));
    return !vivo(pid) || Date.now() - t > 20 * 60 * 1000;
  } catch {
    return false; // a medio escribir: es de alguien vivo
  }
};

let mio = null;
if (process.env.GPU) {
  fs.mkdirSync(dir, { recursive: true });
  // PRIMERO=1: adelante de la fila (sólo para lo que frena una publicación).
  const llegada = Date.now(),
    inicio = process.env.PRIMERO ? 1 : llegada;
  let avisado = false;
  const papel = `espera-${inicio}-${process.pid}.json`;
  fs.writeFileSync(path.join(dir, papel), "{}");
  const romper = () => fs.rmSync(path.join(dir, papel), { force: true });
  process.on("exit", romper);
  // ¿Cuántos vivos llegaron antes?
  const antes = () => {
    let k = 0;
    for (const f of fs.readdirSync(dir)) {
      const m = /^espera-(\d+)-(\d+)\.json$/.exec(f);
      if (!m || f === papel) continue;
      if (!vivo(+m[2])) fs.rmSync(path.join(dir, f), { force: true });
      else if (+m[1] < inicio || (+m[1] === inicio && +m[2] < process.pid)) k++;
    }
    return k;
  };
  while (!mio) {
    const turno = antes() < lugares && os.freemem() >= RAM_MIN;
    for (let i = 0; turno && i < lugares && !mio; i++) {
      const f = path.join(dir, `lugar-${i}.json`);
      if (fs.existsSync(f) && vencido(f)) fs.rmSync(f, { force: true });
      try {
        fs.writeFileSync(f, JSON.stringify({ pid: process.pid, t: Date.now(), quien: process.argv[1] }), { flag: "wx" });
        mio = f;
      } catch {}
    }
    if (!mio) {
      if (!avisado) console.error("turno-gpu: esperando lugar en la GPU…"), (avisado = true);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  romper();
  if (avisado) console.error(`turno-gpu: lugar tomado después de ${Math.round((Date.now() - llegada) / 1000)} s`);
  const soltar = () => {
    if (!mio) return;
    try {
      const { pid } = JSON.parse(fs.readFileSync(mio, "utf8"));
      if (pid === process.pid) fs.rmSync(mio, { force: true });
    } catch {}
    mio = null;
  };
  process.on("exit", soltar);
  for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(s, () => (soltar(), process.exit(130)));
}
