import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const a = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const m = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  });
  const errors = [];
  const send = "[data-act=sendGift]";
  let frame;
  a.on("websocket", (socket) =>
    socket.on("framereceived", ({ payload }) => {
      frame = JSON.parse(payload);
    }),
  );
  await m.addInitScript(() => {
    Object.defineProperty(document, "fullscreenEnabled", { value: false });
    Object.defineProperty(screen.orientation, "lock", {
      value: async () => {},
    });
  });
  for (const p of [a, m]) {
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (msg) => {
      if (msg.type() === "error" && !msg.text().includes("404"))
        errors.push(msg.text());
    });
    await p.goto("http://localhost:3210");
    await p.waitForSelector("#status.ok");
    await p.fill("form input", p === a ? "寄件猫" : "收件猫");
  }
  await a.click("#loadout button[data-kind=magnet]");
  assert.match(await a.innerText("#loadout"), /吸分磁铁/);
  await a.screenshot({ path: "check-gift.png" });
  await m.tap("#loadout button[data-kind=ink]");
  await m.screenshot({ path: "check-gift-m.png" });
  await Promise.all([a.click("#start"), m.tap("#start")]);
  await a.waitForSelector(".row:nth-child(4)");
  await m.waitForSelector(".row:nth-child(4)");
  await a.locator(".row").filter({ hasText: "收件猫" }).click();
  await a.waitForSelector(".row.pinned");
  assert.match(await a.innerText("#rival"), /锁定 收件猫/);
  await m.locator(".row").filter({ hasText: "寄件猫" }).tap();
  await m.waitForSelector(".row.pinned");
  assert.match(await m.innerText("#rival"), /锁定 寄件猫/);
  await a.waitForSelector(send + "[data-mode=ready]");
  await a.keyboard.press("f");
  await m.waitForSelector("#mail[data-mode=catch]");
  assert.match(await m.innerText("#mail"), /寄件猫 寄来 吸分磁铁/);
  await m.screenshot({ path: "check-mail.png" });
  // 等进度进入金色区再按。手机退回、电脑按 F 减半签收。
  await m.waitForSelector("#mail[data-mode=return]", { timeout: 1800 });
  await m.tap(send, { timeout: 500 });
  await a.waitForSelector("#mail.returned", { timeout: 1600 });
  assert.match(await a.innerText("#mail"), /收件猫 退回 吸分磁铁/);
  await a.screenshot({ path: "check-back.png" });
  await a.keyboard.press("f");
  await a.waitForSelector("#mail", { state: "hidden" });
  await a.waitForFunction(
    () => document.querySelector("#msg").textContent.includes("减半"),
    null,
    { timeout: 1100 },
  );
  const sender = frame.players.find((p) => p.name === "寄件猫");
  const target = frame.players.find((p) => p.name === "收件猫");
  assert.equal(sender.sentGifts, 1);
  assert.equal(sender.incoming, null);
  assert(sender.giftCooldown > 0);
  assert.equal(target.returns, 1);
  assert.equal(target.sentGifts, 0);
  assert.equal(target.incoming, null);
  assert.match(sender.mail, /磁铁 17 分/);
  await a.keyboard.press("r");
  await m.tap("[data-act=cycleGift]");
  await a.waitForFunction(() => localStorage.prank === "spring");
  await m.waitForFunction(() => localStorage.prank === "balloon");
  assert.equal(
    await m.evaluate(() => localStorage.getItem("night-hat-8")),
    "1",
  );
  await a.keyboard.press("q");
  await a.waitForFunction(
    () => !document.querySelector("#rival").textContent.includes("收件猫"),
  );
  await a.screenshot({ path: "check-post.png" });
  await m.screenshot({ path: "check-post-m.png" });
  await m.tap("#exit");
  await m.waitForSelector("#start");
  await m.screenshot({ path: "check-gift-lobby.png" });
  await m.tap("#album");
  await m.waitForSelector(".outfits button:nth-child(9):not(:disabled)");
  await m.locator(".outfits button:nth-child(9)").scrollIntoViewIfNeeded();
  await m.screenshot({ path: "check-gift-hat.png" });
  await m.tap("#close");
  await a.click("#exit");
  await a.waitForSelector("#start");
  await m.waitForFunction(() => document.querySelectorAll(".row").length === 2);
  // 开新场，用另一种方式接件。先入场的猫在第一道屋顶间隙完成救援后拆包。
  await m.tap("#start");
  await m.waitForSelector("#hud");
  await a.click("#start");
  await a.waitForSelector(".row:nth-child(4)");
  await a.locator(".row").filter({ hasText: "收件猫" }).click();
  await a.waitForSelector(".row.pinned");
  await a.waitForSelector(send + "[data-mode=ready]");
  await a.keyboard.press("f");
  await m.waitForSelector("#mail[data-mode=return]", { timeout: 2200 });
  await m.tap("[data-act=jump]");
  await m.waitForSelector("[data-act=dive].unpack", { timeout: 500 });
  await m.tap("[data-act=dive]", { timeout: 440 });
  await m.waitForFunction(
    () => document.querySelector("#msg").textContent.includes("空中拆包"),
    null,
    { timeout: 1250 },
  );
  await m.screenshot({ path: "check-unpack.png" });
  const cat = frame.players.find((p) => p.name === "收件猫");
  assert.equal(cat.unpacked, 1);
  assert.equal(cat.returns, 0);
  assert.equal(cat.incoming, null);
  await m.tap("#exit");
  await m.tap("#replay");
  assert.match(await m.innerText("article h2"), /空中拆包/);
  assert.deepEqual(errors, []);
  console.log(
    "双人定向快递、手机完美退回、减半签收、冷却中换包、Q 切换目标、退件装扮、空中拆包及回放通过",
  );
} finally {
  await browser.close();
}
