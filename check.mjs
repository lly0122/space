import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", headless: true });
try {
  const a = await b.newPage({ viewport: { width: 1280, height: 800 } }),
    m = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
  const errors = [];
  let lan = "";
  for (const p of [a, m]) {
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(p === a ? "http://localhost:3210" : lan);
    await p.waitForSelector("#status.ok", { timeout: 5000 });
    await p.screenshot({ path: p === a ? "check.png" : "checkm.png" });
    await p.click("#invite");
    lan = await p.inputValue("article input");
    console.log(lan);
    await p.click("#close");
    await p.fill("form input", p === a ? "跑跑" : "追追");
  }
  await Promise.all([a.click("#start"), m.tap("#start")]);
  await a.waitForSelector(".row:nth-child(4)", { timeout: 3000 });
  await m.waitForSelector(".row:nth-child(4)", { timeout: 3000 });
  await a.waitForTimeout(1910);
  console.log(await a.innerText("body"));
  await a.keyboard.press("e");
  await m.tap("[data-act=jump]");
  await a.keyboard.press("Shift");
  await a.waitForTimeout(180);
  await a.screenshot({ path: "checkrun.png" });
  await m.screenshot({ path: "checkmr.png" });
  assert.match(await a.innerText("[data-act=dash]"), /冷却/);
  await a.click("#exit");
  await m.waitForFunction(() => document.querySelectorAll(".row").length === 3);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
