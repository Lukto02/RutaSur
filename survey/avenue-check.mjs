import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1200, height: 700 } });
  const errors = [],
    loaded = new Set();
  p.on("pageerror", (e) => {
    console.log(e);
    errors.push(e);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 180));
  });
  p.on("response", (r) => {
    if (r.url().endsWith(".webp") && r.ok()) loaded.add(r.url());
  });
  await p.goto("http://localhost:5194");
  await p.waitForFunction(() => document.querySelector("#coords").textContent);
  await p.waitForLoadState("networkidle");
  await p.screenshot({ path: "arrival.jpg" });
  console.log(await p.innerText("#coords"), loaded.size);
  assert.equal(loaded.size, 8);
  await p.mouse.move(710, 330);
  await p.mouse.down();
  await p.mouse.move(615, 330);
  await p.waitForTimeout(600);
  await p.screenshot({ path: "side.jpg" });
  await p.mouse.up();
  await p.keyboard.down("w");
  await p.waitForFunction(
    () => Number(document.querySelector("#speed").textContent) > 24,
  );
  await p.keyboard.down("a");
  await p.waitForFunction(
    () => Number(document.querySelector("#speed").textContent) > 30,
  );
  await p.keyboard.up("a");
  await p.keyboard.up("w");
  await p.screenshot({ path: "driving.jpg" });
  console.log(await p.innerText("#coords"), await p.innerText("#dash"));
  assert.equal(await p.locator("#street").isVisible(), false);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
