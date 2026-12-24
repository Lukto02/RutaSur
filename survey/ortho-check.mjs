// Capturas de control de la ortofoto del IGN: calle y vista aérea en varios lugares del país.
// Uso, con el servidor en 5194: node survey/ortho-check.mjs [nombre...]. Capturas en survey/cache/orto-*.jpg
import { chromium } from "playwright";
const spots = [
  ["escobar", -34.351408, -58.792659, 40],
  ["tierra", -34.307157, -58.786511, 117],
  ["cordoba", -31.4135, -64.1987, 90],
  ["mendoza", -32.8908, -68.8443, 0],
];
const pick = process.argv.slice(2);
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const [name, lat, lon, h] of spots) {
    if (pick.length && !pick.includes(name)) continue;
    const p = await browser.newPage({ viewport: { width: 1100, height: 640 } });
    p.on("pageerror", (e) => console.error(name, e.stack));
    p.on("console", (m) => {
      if (m.type() === "error" || m.type() === "warning")
        console.error(name, m.type(), m.text().slice(0, 200));
    });
    await p.goto(
      `http://localhost:5194/?lat=${lat}&lon=${lon}&rumbo=${h}`,
    );
    await p.waitForFunction(
      () => document.querySelector("#coords").textContent,
      undefined,
      { timeout: 90000 },
    );
    // Espera a que se mida la ortofoto de la tesela del auto (≈5 s de descarga más el worker).
    await p
      .waitForFunction(() => (globalThis.orthoStats || []).length >= 2, undefined, {
        timeout: 150000,
      })
      .catch(() => console.error(name, "sin ortofoto a tiempo"));
    await p.waitForTimeout(3000);
    console.log(name, JSON.stringify(await p.evaluate(() => globalThis.orthoStats)));
    await p.screenshot({ path: `survey/cache/orto-${name}-calle.jpg`, timeout: 90000 });
    for (const key of ["h", "f"]) await p.keyboard.press(key);
    await p.waitForTimeout(4000);
    await p.screenshot({ path: `survey/cache/orto-${name}-aerea.jpg`, timeout: 90000 });
    console.log(name, await p.innerText("#coords"));
    await p.close();
  }
} finally {
  await browser.close();
}
