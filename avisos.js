// Los avisos en pantalla: un solo lugar, de a uno, con prioridad y cola. La lógica (Cola) no toca la página: avisos.test.js.
// En main.js, note(texto, ms, { tipo, clave }). "Título · detalle": lo de antes del primer punto va más fuerte.

// p: el más alto interrumpe al más bajo; con el mismo, espera su turno. vence: cuánto puede esperar en la cola antes de no importar más (ms).
export const TIPOS = {
  peligro: { p: 4, vence: 6000 }, // te detienen, volcaste
  policia: { p: 3, vence: 4000 },
  auto: { p: 3, vence: 8000 }, // nafta, gomas, agua
  ruta: { p: 2, vence: 5000 }, // peajes, animales, contramano
  viaje: { p: 2, vence: 8000 }, // GPS, viajes, rally, vueltas
  juego: { p: 1, vence: 2500 }, // cámara, hora, clima, auto elegido
};
const MINIMO = 1100; // lo que se deja leer a cada uno si hay otro esperando

export class Cola {
  constructor() {
    this.va = null;
    this.espera = [];
  }
  /** ms 0: queda hasta que venga otro o se borre. clave: uno nuevo con la misma pisa al anterior, esté donde esté. */
  poner(texto, { ms = 3200, tipo = "juego", clave = tipo === "juego" ? "juego" : "" } = {}, ahora = 0) {
    const { p, vence } = TIPOS[tipo] || TIPOS.juego,
      a = { texto, ms, tipo, p, clave, llego: ahora, vence: ahora + vence, desde: 0 };
    // El mismo texto otra vez (se avisa en cada cuadro que sigue pasando): se estira, no se repite.
    if (this.va?.texto === texto) {
      this.va.ms = ms ? Math.max(this.va.ms, ahora - this.va.desde + ms) : 0;
      return;
    }
    const igual = this.espera.find((q) => q.texto === texto);
    if (igual) return void (igual.vence = a.vence);
    if (clave) this.espera = this.espera.filter((q) => q.clave !== clave);
    const v = this.va;
    if (!v || (clave && v.clave === clave) || p > v.p || (!v.ms && p >= v.p)) {
      // El que queda interrumpido vuelve si todavía no se había podido leer.
      if (v && !(clave && v.clave === clave) && ahora - v.desde < MINIMO && ahora < v.vence) this.espera.unshift(v);
      this.#mostrar(a, ahora);
    } else {
      this.espera.push(a);
      this.espera.sort((x, y) => y.p - x.p);
      if (this.espera.length > 4) this.espera.pop();
    }
  }
  /** Saca el que está si queda fijo (o todos los fijos): terminó lo que se avisaba. */
  soltar() {
    this.espera = this.espera.filter((q) => q.ms);
    if (this.va && !this.va.ms) this.va = null;
  }
  limpiar() {
    this.va = null;
    this.espera = [];
  }
  #mostrar(a, ahora) {
    a.desde = ahora;
    this.va = a;
  }
  /** El que tiene que verse ahora, o null. */
  tick(ahora) {
    const v = this.va;
    this.espera = this.espera.filter((q) => q.vence > ahora);
    if (v) {
      const lleva = ahora - v.desde,
        apura = this.espera.some((q) => q.p >= v.p);
      if ((v.ms && lleva >= v.ms) || (apura && lleva >= Math.max(MINIMO, Math.min(v.ms || Infinity, 1800)))) this.va = null;
    }
    if (!this.va && this.espera.length) this.#mostrar(this.espera.shift(), ahora);
    return this.va;
  }
}

/** El cartel. box: #notice. Devuelve { note(texto, ms, o), limpiar() }. */
export function avisos(box) {
  const cola = new Cola();
  let visto = null,
    reloj = 0;
  function pintar() {
    clearTimeout(reloj);
    const a = cola.tick(performance.now());
    if (a !== visto) {
      visto = a;
      if (a) {
        const [t, ...d] = a.texto.split(" · ");
        box.dataset.tipo = a.tipo;
        box.replaceChildren(Object.assign(document.createElement("b"), { textContent: t }), ...(d.length ? [" ", Object.assign(document.createElement("span"), { textContent: d.join(" · ") })] : []));
        for (const q of box.getAnimations?.() || []) q.cancel();
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches) box.animate?.([{ opacity: 0, transform: "translate(-50%, 6px)" }, { opacity: 1, transform: "translate(-50%, 0)" }], { duration: 160, easing: "cubic-bezier(.2,.8,.2,1)" });
      } else box.replaceChildren();
    }
    if (a) reloj = setTimeout(pintar, 120);
  }
  return {
    cola,
    note(texto, ms = 3200, o = {}) {
      if (!texto) cola.soltar();
      else cola.poner(texto, { ms, ...o }, performance.now());
      pintar();
    },
    limpiar() {
      cola.limpiar();
      pintar();
    },
  };
}
