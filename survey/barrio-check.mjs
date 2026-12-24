import { chromium } from "playwright";
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 560 } });
  p.on("pageerror", (e) => console.error(e.stack));
  p.on("console", (m) => {
    if (m.type() === "error") console.error(m.text().slice(0, 120));
  });
  for (const [name, lat, lon, h] of [
    ["rejas", -34.355689, -58.793204, 131],
    ["barrio", -34.351408, -58.792659, null],
    ["puente", -34.357161, -58.798463, 28],
    ["arriba", -34.356572, -58.798538, 142],
  ]) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(name))
      continue;
    await p.goto(
      "http://localhost:5194/?lat=" +
        lat +
        "&lon=" +
        lon +
        (h ? "&rumbo=" + h : ""),
    );
    await p.waitForFunction(
      () => document.querySelector("#coords").textContent,
      undefined,
      { timeout: 60000 },
    );
    await p.waitForTimeout(1600);
    await p.screenshot({ path: "survey/cache/" + name + ".jpg" });
    if (name === "barrio") {
      await p.keyboard.press("b");
      await p.mouse.click(741, 278);
      const panel = p.locator("#fronts");
      await panel.waitFor({ timeout: 15000 });
      await panel.locator("input").setInputFiles("public/nueve/diagonal.webp");
      const cv = panel.locator("canvas");
      await cv.waitFor();
      const box = await cv.boundingBox();
      for (const [x, y] of [
        [0.04, 0.03],
        [0.95, 0.08],
        [0.89, 0.96],
        [0.09, 0.91],
      ])
        await p.mouse.click(box.x + box.width * x, box.y + box.height * y);
      await panel.locator("[data-save]").click();
      await panel.waitFor({ state: "hidden" });
      await p.waitForTimeout(1400);
      await p.screenshot({ path: "survey/cache/ensayo.jpg" });
    }
    console.log(
      name,
      await p.innerText("#coords"),
      await p.innerText("#surface"),
    );
  }
} finally {
  await browser.close();
}
