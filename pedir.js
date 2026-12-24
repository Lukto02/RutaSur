/**
 * fetch con reintentos: un solo pedido lento o cortado (12 s, un 503, un parpadeo del Wi-Fi) tiraba la carga entera de la zona ("No se pudo
 * cargar la zona"). Cada intento espera más que el anterior. Un 404 u otro 4xx no se repite: el dato no está. El cuerpo se baja acá adentro, así
 * un corte a mitad de camino también se reintenta.
 */
export async function pedir(url, { intentos = 3, espera = 12000, pausa = 600, traer = fetch } = {}) {
  for (let k = 0; ; k++) {
    let r;
    try {
      r = await traer(url, { signal: AbortSignal.timeout(Math.round(espera * (1 + k * 0.6))) });
      if (r.ok) return new Response(await r.arrayBuffer(), { status: 200, headers: { "content-type": r.headers.get("content-type") || "" } });
    } catch (e) {
      if (k + 1 >= intentos) throw e;
      r = null;
    }
    if (r && ((r.status < 500 && r.status !== 429 && r.status !== 408) || k + 1 >= intentos)) throw Error(r.status + " " + url);
    await new Promise((s) => setTimeout(s, pausa * (k + 1) ** 2));
  }
}
