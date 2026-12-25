// El lado del juego del viaje por satélite: el lienzo encima de todo, el cartel y los avisos del hilo que dibuja.
import { FADE, plan, rising, when } from "./swoop-plan.js";

const $ = (id) => document.getElementById(id),
  epoch = () => (performance.timeOrigin + performance.now()) / 1000;
// Cuándo se funde al subir, en segundos desde que arranca la cámara del juego.
export const LIFT = { in: when(rising, FADE[1]), out: when(rising, FADE[0]) };
export class Flight {
  constructor(onCut) {
    this.onCut = onCut;
    this.active = false;
  }
  open() {
    if (this.worker) return;
    const canvas = $("swoop");
    this.worker = new Worker(new URL("./swoop.worker.js", import.meta.url), { type: "module" });
    this.worker.onmessage = ({ data }) => {
      if (data.type === "land") this.landed?.(data.land);
      else this.onCut?.(data.type);
    };
    this.worker.onerror = (e) => {
      console.warn("vuelo", e.message);
      this.landed?.(null);
    };
    const off = canvas.transferControlToOffscreen();
    this.worker.postMessage({ canvas: off }, [off]);
    this.size = () => this.worker.postMessage({ size: [innerWidth, innerHeight, Math.min(devicePixelRatio, 1.5)] });
    addEventListener("resize", this.size);
    this.size();
  }
  /** Va bajando las fotos de un lugar al que quizá se viaje. */
  warm(lat, lon) {
    this.open();
    this.worker.postMessage({ warm: [lat, lon] });
  }
  /** rise: el momento (epoch) en que la cámara del juego empieza a subir; sin él, el satélite aparece ya. load: hay que cargar. */
  start(from, to, title, sub, { rise, load = true } = {}) {
    this.open();
    this.active = true;
    this.touched = false;
    this.worker.postMessage({ plan: plan(from, to, innerWidth, load), rise });
    const box = $("flight");
    // Recién abierta la página, el cartel de carga ya está: sólo aparece el satélite atrás (style.css, .arranque).
    const primera = box.classList.contains("arranque");
    this.fade?.cancel();
    box.classList.remove("landing", "tapa");
    box.classList.add("on");
    if (primera) setTimeout(() => box.classList.remove("arranque"), 150);
    const wait = rise === undefined ? 0 : (rise + LIFT.in - epoch()) * 1000,
      ms = rise === undefined ? 200 : (LIFT.out - LIFT.in) * 1000;
    // En el compositor: sigue pareja aunque el hilo principal se trabe.
    this.fade = box.animate([{ opacity: primera ? 1 : 0 }, { opacity: 1 }], { delay: wait, duration: ms, fill: "both", easing: "ease-in-out" });
    this.caption(title, sub);
    $("flightBar").style.transform = "scaleX(0)";
    this.progress(0, "Cargando el terreno");
    return this.fade.finished.catch(() => {});
  }
  /** La misma pantalla sin satélite: para los viajes sin vuelo y si algo no cargó. */
  cover(title, sub, paso = "Cargando el terreno") {
    const box = $("flight"),
      estaba = box.classList.contains("on");
    this.active = true;
    this.fade?.cancel();
    this.fade = null;
    box.classList.remove("landing", "arranque");
    box.classList.add("on", "tapa");
    if (!estaba) box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
    this.caption(title, sub);
    $("flightStep").textContent = paso;
    this.progress(0);
  }
  caption(title, sub = "") {
    $("flightTitle").textContent = title;
    $("flightSub").textContent = sub;
  }
  /** x: de 0 a 1. eta: segundos que se calcula que faltan (la bajada se reparte en ese tiempo). */
  progress(x, text, eta) {
    if (eta !== undefined) this.worker?.postMessage({ eta });
    $("flightBar").style.transform = `scaleX(${x})`;
    if (text) $("flightStep").textContent = text;
  }
  /** Con el juego listo: que termine de bajar sobre (lat, lon). Da los tiempos de la llegada (swoop-plan.js, landing) o null. */
  land(lat, lon) {
    return new Promise((ok) => {
      const late = setTimeout(() => this.landed(null), 9000);
      this.landed = (l) => {
        clearTimeout(late);
        this.landed = null;
        if (l) this.melt(l);
        ok(l);
      };
      const n = Math.PI / 180;
      this.worker.postMessage({ land: [(lon + 180) / 360, (1 - Math.asinh(Math.tan(lat * n)) / Math.PI) / 2] });
    });
  }
  // La fundida: el satélite se abre desde el centro (swoop.worker.js, `abre`) mientras el juego, que está debajo, entra en foco. Acá sólo
  // se apaga el final, por si el hilo del satélite se atrasa.
  melt(l) {
    const box = $("flight"),
      delay = (l.t0 + l.in - epoch()) * 1000,
      duration = (l.out - l.in) * 1000;
    box.classList.add("landing");
    this.fade = $("swoop").animate([{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { delay, duration, fill: "both" });
    // Desenfoca lo de atrás desde acá: con `filter` en el lienzo del juego entraba negro por los bordes.
    box.animate([{ backdropFilter: "blur(8px)" }, { backdropFilter: "blur(0px)" }], { delay, duration: duration * 1.15, fill: "backwards", easing: "ease-in-out" });
  }
  back(lat, lon) {
    this.worker?.postMessage({ back: [lat, lon] });
  }
  hide() {
    if (!this.active) return;
    this.active = false;
    const box = $("flight"),
      done = () => {
        if (this.active) return;
        box.classList.remove("on", "landing", "tapa", "free");
        this.fade?.cancel();
        this.fade = null;
        this.worker?.postMessage({ stop: true });
      };
    // Sin llegada (falló la carga, o se fue al mapa): se va enseguida.
    if (box.classList.contains("landing")) return done();
    const now = getComputedStyle(box).opacity;
    this.fade?.cancel();
    this.fade = box.animate([{ opacity: now }, { opacity: 0 }], { duration: 260, fill: "both" });
    this.fade.finished.then(done, () => {});
  }
}

// La ráfaga de cada salto. Va directo a la salida: durante el viaje el sonido del juego está callado.
let noise;
export function whoosh(sound, long = false) {
  const ctx = sound?.on && sound.ctx;
  if (!ctx || ctx.state !== "running") return;
  if (noise?.sampleRate !== ctx.sampleRate) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime,
    len = long ? 1.5 : 0.5,
    src = ctx.createBufferSource(),
    band = ctx.createBiquadFilter(),
    vol = ctx.createGain();
  src.buffer = noise;
  band.type = "bandpass";
  band.Q.value = 0.9;
  band.frequency.setValueAtTime(260, t);
  band.frequency.exponentialRampToValueAtTime(long ? 700 : 1500, t + len * 0.4);
  band.frequency.exponentialRampToValueAtTime(200, t + len);
  vol.gain.setValueAtTime(0.0001, t);
  vol.gain.exponentialRampToValueAtTime(long ? 0.1 : 0.2, t + len * 0.35);
  vol.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(band).connect(vol).connect(ctx.destination);
  src.start(t);
  src.stop(t + len);
}
