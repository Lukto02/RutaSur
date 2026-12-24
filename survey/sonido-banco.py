"""Arma public/sonido/motores.bin: los ciclos de motores de verdad que usa sintesis.js.

  python survey/sonido-banco.py <carpeta con las grabaciones>     (numpy, scipy y ffmpeg)

Las grabaciones no van al proyecto: la lista, con dirección, autor y licencia, está en public/sonido/creditos.html.
Por cada tramo: sigue el motor ciclo por ciclo (dos vueltas de cigüeñal), empareja el timbre a un auto escuchado de
cerca (los micrófonos eran muy distintos), empareja el nivel y guarda el audio a 32 kHz en ADPCM de 4 bits con la
marca de cada ciclo. El archivo: "RSM1", largo de la cabecera (u32), cabecera JSON, ADPCM.
"""
import json, struct, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.signal import butter, sosfiltfilt, welch, firwin2, fftconvolve

SR = 32000
ORIG = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(".")
SALE = Path(__file__).resolve().parent.parent / "public" / "sonido" / "motores.bin"

# banco: [(archivo, desde, hasta, un instante con el ciclo bien marcado, sus rpm)]
HONDA, LADA = "honda-f20c.ogg", "lada-1500.wav"
BANCOS = {
    # Honda S2000 (F20C, 2.0 de 16 válvulas), micrófono en el vano, a fondo por las marchas.
    "nafta16": [(HONDA, 109.85, 114.15, 113.9, 8300), (HONDA, 47.25, 49.15, 49.0, 8400), (HONDA, 115.3, 117.5, 116.5, 7750),
                (HONDA, 118.6, 122.2, 121, 8290), (HONDA, 123.6, 126.55, 125, 7390)],
    # El mismo, soltando.
    "suelta16": [(HONDA, 127.2, 132.4, 130, 5600), (HONDA, 31.8, 37.2, 34, 3190), (HONDA, 5.2, 9.6, 7.5, 3140)],
    # Lada 1500 (4 cilindros en línea, 8 válvulas, carburador), saliendo en primera y segunda.
    "nafta8": [(LADA, 11.05, 15.3, 15.0, 4000), (LADA, 16.0, 19.5, 18.5, 4100)],
    # Ralentíes de cerca (nafta y diésel) y dos diésel acelerando.
    "ralenti": [("nafta-27.wav", 0.05, 4.95, 2.8, 900)],
    "ralentiB": [("nafta-194.wav", 0.05, 4.95, 2.8, 768)],
    "ralentiC": [("nafta-25.wav", 0.05, 4.95, 2.3, 819)],
    "ralentiD": [("diesel-61.wav", 0.02, 3.4, 1.3, 801)],
    "diesel": [("diesel-229.wav", 0.35, 2.75, 0.8, 1608), ("diesel-163.wav", 0.0, 1.55, 0.3, 1500)],
}
# Timbre de un auto a unos metros: el promedio de las tomas de calle (Lada, Fiesta y Evo de rally, los del garaje).
TERCIOS = 50 * 2 ** (np.arange(0, 17) / 2)
CERCA = np.array([-10, -4, -3, -4, -3, -1, 0, -5, -8, -10, -12, -13, -14, -16, -18, -25, -34.0])


def cargar(archivo, sr, desde, hasta):
    r = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(desde), "-t", str(hasta - desde), "-i", str(ORIG / archivo), "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).astype(float)


def encadenar(x, sr, t0, rpm0, S=128, cambio=0.035, corte=0.3):
    """Desde un ciclo bueno sigue hacia los dos lados: el largo del siguiente es el que más se parece a los últimos."""
    t = np.arange(len(x)) / sr
    u = np.arange(S) / S

    def ciclo(a, L):
        c = np.interp(a + u * L, t, x)
        c = c - c.mean()
        return c / (np.linalg.norm(c) + 1e-9)

    Ls = 120 / rpm0 * np.linspace(0.96, 1.04, 161)
    L0 = Ls[np.argmax([ciclo(t0, L) @ ciclo(t0 + L, L) + ciclo(t0 + L, L) @ ciclo(t0 + 2 * L, L) for L in Ls])]
    lados = {}
    for s in (-1, 1):
        a, L, T, v, malo, sale = t0, L0, ciclo(t0, L0), 0.0, 0, []
        while True:
            Ls = L * (1 + v) * np.linspace(1 - cambio, 1 + cambio, 57)
            q = np.array([(ciclo(a + L, l) if s > 0 else ciclo(a - l, l)) @ T for l in Ls]) - 0.06 * np.abs(np.linspace(-1, 1, 57))
            i = int(q.argmax())
            l = Ls[i]
            na = a + L if s > 0 else a - l
            if na < 0 or na + l * 1.02 > t[-1]:
                break
            malo = malo + 1 if q[i] < corte else 0
            if malo > 4:
                break
            v = float(np.clip(0.75 * v + 0.25 * (l / L - 1), -0.03, 0.03))
            a, L = na, l
            sale.append((a, L, q[i]))
            T = 0.6 * T + 0.4 * ciclo(a, L)
            T /= np.linalg.norm(T)
        lados[s] = sale
    M = lados[-1][::-1] + [(t0, L0, 1.0)] + lados[1]
    m = np.array([a for a, _, _ in M] + [M[-1][0] + M[-1][1]])
    return m, np.array([q for _, _, q in M])


def formas(x, sr, m, S=128):
    t = np.arange(len(x)) / sr
    C = np.array([np.interp(a + (b - a) * np.arange(S) / S, t, x) for a, b in zip(m[:-1], m[1:])])
    C -= C.mean(1, keepdims=True)
    return C / (np.linalg.norm(C, axis=1, keepdims=True) + 1e-9)


def tercios(x):
    f, P = welch(x, SR, nperseg=8192)
    return np.array([10 * np.log10(P[(f > c * 2**-0.25) & (f < c * 2**0.25)].sum() + 1e-14) for c in TERCIOS])


def emparejar(x, tope):
    """Filtro de fase lineal que lleva el timbre medio al de CERCA, a lo sumo `tope` dB por banda."""
    d = CERCA - tercios(x)
    d -= np.median(d[3:11])
    d = np.clip(gaussian_filter1d(d, 0.7), -tope, tope)
    f = np.concatenate([[0], TERCIOS, [SR / 2]])
    g = 10 ** (np.concatenate([[d[0] - 12], d, [d[-1]]]) / 20)
    h = firwin2(1025, f, g, fs=SR)
    return fftconvolve(x, h, "same"), d


def alisar(x, tramos):
    """Timbre según las vueltas y nada más. Dos momentos de la grabación a las mismas vueltas no suenan igual (el pie,
    la marcha, la distancia al micrófono) y saltar de uno a otro se oía como si cambiara de auto: cada banda se lleva a
    una curva suave de las vueltas, ajustada con todo el banco. tramos: [(desde, hasta, marcas)] en muestras."""
    N, H = 2048, 512
    f = np.fft.rfftfreq(N, 1 / SR)
    w = np.sqrt(np.hanning(N + 1)[:N])
    B = np.array([(np.abs(np.log2(np.maximum(f, 1) / c)) < 0.25) for c in TERCIOS], float)
    piezas, todos, rpms = [], [], []
    for a, b, m in tramos:
        y = np.concatenate([np.zeros(N), x[a:b], np.zeros(N)])
        ini = np.arange(0, len(y) - N, H)
        F = np.array([np.fft.rfft(y[i : i + N] * w) for i in ini])
        cen = ini - N + N / 2 + a
        L = 10 * np.log10((np.abs(F) ** 2) @ B.T + 1e-9)
        L = gaussian_filter1d(L, 4, axis=0)
        r = np.interp(cen, (np.array(m[:-1]) + np.array(m[1:])) / 2, 120 * SR / np.diff(m))
        ok = (cen > a + N) & (cen < b - N)
        piezas.append((a, b, ini, F, L, r))
        todos.append(L[ok])
        rpms.append(r[ok])
    T, R = np.concatenate(todos), np.concatenate(rpms)
    ancho = np.log2(R.max() / R.min())
    grado = 2 if ancho > 1 else 1 if ancho > 0.4 else 0
    c = np.polyfit(np.log2(R), T, grado)
    falta = 0
    for a, b, ini, F, L, r in piezas:
        meta = sum(c[i][None] * np.log2(np.clip(r, R.min(), R.max()))[:, None] ** (grado - i) for i in range(grado + 1))
        # Entre las propias vueltas, menos de la mitad del cambio: abajo el micrófono del vano sólo oía el zumbido.
        meta = T.mean(0) + 0.45 * (meta - T.mean(0))
        d = np.clip(meta - L, -16, 16)
        # Lo que está debajo del encendido no se levanta: ahí no hay motor, sólo ruido.
        d = np.where(TERCIOS[None] < 0.7 * r[:, None] / 30, np.minimum(d, 0), d)
        falta = max(falta, float(np.abs(meta - L).mean()))
        g = np.array([np.interp(np.log2(np.maximum(f, 20)), np.log2(TERCIOS), v) for v in d])
        y = np.zeros(ini[-1] + N)
        s = np.zeros(len(y))
        for i, G, h in zip(ini, F, g):
            y[i : i + N] += np.fft.irfft(G * 10 ** (h / 20), N) * w
            s[i : i + N] += w * w
        x[a:b] = (y / np.maximum(s, 1e-3))[N : N + b - a]
    return x, falta


def limpiar(x, tramos):
    """Baja el viento y la cinta de una toma de lejos: cada ciclo, promediado con sus vecinos estirados a su largo (lo que
    se repite queda, el ruido baja unos 4 dB). Por encima de 2500 Hz se deja como estaba."""
    y = x.copy()
    t = np.arange(len(x))
    for a, b, m in tramos:
        for i in range(1, len(m) - 2):
            p0, p1 = int(np.ceil(m[i])), int(np.ceil(m[i + 1]))
            u = (np.arange(p0, p1) - m[i]) / (m[i + 1] - m[i])
            y[p0:p1] = 0.36 * x[p0:p1] + 0.32 * np.interp(m[i - 1] + u * (m[i] - m[i - 1]), t, x) + 0.32 * np.interp(m[i + 1] + u * (m[i + 2] - m[i + 1]), t, x)
    agudo = butter(2, 2500, "hp", fs=SR, output="sos")
    return y + sosfiltfilt(agudo, x - y)


PASOS = [7]
while PASOS[-1] < 32767:
    PASOS.append(min(32767, max(PASOS[-1] + 1, int(PASOS[-1] * 1.1))))
PASOS = PASOS[:89]
INDICE = [-1, -1, -1, -1, 2, 4, 6, 8]


def adpcm(x):
    """IMA ADPCM: una muestra, cuatro bits. Devuelve los bytes y lo que va a leer el juego."""
    v = np.clip(np.round(x * 32767), -32768, 32767).astype(int)
    pred = i = 0
    cod = np.zeros(len(v) + len(v) % 2, np.uint8)
    sale = np.zeros(len(v))
    for n, s in enumerate(v):
        p = PASOS[i]
        d = s - pred
        c = 8 if d < 0 else 0
        d = abs(d)
        q = p >> 3
        if d >= p:
            c |= 4; d -= p; q += p
        if d >= p >> 1:
            c |= 2; d -= p >> 1; q += p >> 1
        if d >= p >> 2:
            c |= 1; q += p >> 2
        pred = max(-32768, min(32767, pred - q if c & 8 else pred + q))
        i = max(0, min(88, i + INDICE[c & 7]))
        cod[n] = c
        sale[n] = pred / 32767
    return (cod[::2] | (cod[1::2] << 4)).tobytes(), sale


def main():
    paso = butter(2, [35, 900], "bp", fs=16000, output="sos")
    cabeza, datos = {"sr": SR, "bancos": {}}, b""
    for nombre, tramos in BANCOS.items():
        ax, am, aq, ac = [], [], [], []
        for archivo, a, b, t0, rpm0 in tramos:
            grave = sosfiltfilt(paso, cargar(archivo, 16000, a, b))
            m, q = encadenar(grave, 16000, t0 - a, rpm0)
            x = cargar(archivo, SR, a, b)
            C = formas(grave, 16000, m)
            # El cilindro que arranca el ciclo, el mismo en todos los tramos: de los cuatro corrimientos, el más parecido.
            if ac:
                C0, r0 = np.concatenate(ac), np.concatenate([120 / np.diff(n) for n in am])
                r = 120 / np.diff(m)
                voto = np.zeros(16)
                for i in range(0, len(C), 2):
                    j = np.argsort(abs(r0 - r[i]))[:6]
                    for k in range(16):
                        voto[k] += (C0[j] @ np.roll(C[i], -k * 8)).sum()
                k = int(voto.argmax())
                L = np.diff(m)
                m = np.append(m[:-1] + L * k / 16, m[-1] + L[-1] * k / 16)
                m, q = m[m < len(x) / SR], q[: len(m[m < len(x) / SR]) - 1]
                C = formas(grave, 16000, m)
            am.append(m); aq.append(q); ac.append(C); ax.append(x)
        # Quieto o a pocas vueltas, un motor tiene de verdad más agudos (inyectores, válvulas) que la referencia.
        junto, d = emparejar(np.concatenate(ax), 5 if rpm0 < 1000 else 8 if nombre == "diesel" else 16)
        i0, tr = 0, []
        for x, m in zip(ax, am):
            tr.append((i0, i0 + len(x), m * SR + i0))
            i0 += len(x)
        junto, corregido = alisar(junto, tr)
        if nombre in ("nafta8", "diesel"):
            junto = limpiar(junto, tr)
        i0, marcas, largos = 0, [], []
        for x, m, q in zip(ax, am, aq):
            y = junto[i0 : i0 + len(x)]
            # Nivel parejo: el del ciclo, suavizado. El volumen según vueltas y carga lo pone el juego.
            r = np.array([np.sqrt((y[int(a * SR) : int(b * SR)] ** 2).mean()) for a, b in zip(m[:-1], m[1:])])
            r = np.exp(gaussian_filter1d(np.log(r + 1e-6), 4))
            g = np.interp(np.arange(len(x)) / SR, (m[:-1] + m[1:]) / 2, 0.16 / r)
            y = np.tanh(y * g * 1.1) / 1.1
            junto[i0 : i0 + len(x)] = y
            marcas.append([round((v * SR) + i0, 1) for v in m])
            largos.append([1 if v > 0.5 else 0 for v in q])
            i0 += len(x)
        # Entre bancos, el encendido en la misma fase: se corren las marcas para que el orden 2 quede en cero.
        fases = []
        for m in marcas:
            C = formas(junto, 1.0, np.array(m))
            z = (C * np.exp(-2j * np.pi * 4 * np.arange(128) / 128)).sum(1)
            f = np.angle(gaussian_filter1d(z.real, 3) + 1j * gaussian_filter1d(z.imag, 3))
            fases.append(np.unwrap(f))
        i0 = 0
        for m, f, q, x in zip(marcas, fases, largos, ax):
            L = np.diff(m)
            c = -f / (2 * np.pi * 4)
            m[:] = [round(float(v), 1) for v in np.array(m) + np.append(c, c[-1]) * np.append(L, L[-1])]
            # Al correrlas, alguna puede salirse de su tramo.
            while m[0] < i0 + 4:
                del m[0], q[0]
            while m[-1] > i0 + len(x) - 6:
                del m[-1], q[-1]
            i0 += len(x)
        cod, sale = adpcm(junto)
        ruido = 10 * np.log10((junto**2).mean() / ((sale - junto) ** 2).mean())
        rp = np.concatenate([120 * SR / np.diff(m) for m in marcas])
        print(f"{nombre:9} {len(junto) / SR:5.1f} s {len(cod) / 1024:5.0f} KB  {len(rp)} ciclos, {rp.min():.0f} a {rp.max():.0f} rpm, buenos {100 * np.mean(sum(largos, [])):.0f} %, ADPCM {ruido:.0f} dB, alisado {corregido:.1f} dB, filtro {d.round().astype(int).tolist()}")
        cabeza["bancos"][nombre] = {"de": len(datos), "n": len(junto), "tramos": [{"m": m, "q": "".join(map(str, q))} for m, q in zip(marcas, largos)]}
        datos += cod
    j = json.dumps(cabeza, separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    SALE.write_bytes(b"RSM1" + struct.pack("<I", len(j)) + j + datos)
    print(f"{SALE}: {SALE.stat().st_size / 1024:.0f} KB")


main()
