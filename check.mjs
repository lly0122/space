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
  const actions = [];
  m.on("websocket", (socket) =>
    socket.on("framesent", ({ payload }) =>
      actions.push(JSON.parse(payload).type),
    ),
  );
  // 强制走竖屏回退路径，覆盖不允许全屏和方向锁的浏览器。
  await m.addInitScript(() => {
    Object.defineProperty(document, "fullscreenEnabled", { value: false });
    Object.defineProperty(screen.orientation, "lock", {
      value: async () => {
        throw new Error("拒绝锁屏");
      },
    });
  });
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
  const verifyLandscape = async () => {
    await m.waitForFunction(
      () => {
        const scene = document.querySelector("#scene");
        return (
          scene.clientWidth > scene.clientHeight && scene.width > scene.height
        );
      },
      null,
      { timeout: 3000 },
    );
    const points = [];
    for (const act of ["jump", "dash", "use"]) {
      const box = await m.locator("[data-act=" + act + "]").boundingBox();
      assert(box && Math.min(box.width, box.height) >= 48);
      points.push({
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
        id: points.length,
      });
    }
    return points;
  };
  const points = await verifyLandscape();
  await m.tap("[data-act=use]");
  const session = await m.context().newCDPSession(m);
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: points.slice(0, 2),
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await m.tap("[data-act=jump]");
  await a.keyboard.press("Shift");
  await a.waitForTimeout(180);
  await a.screenshot({ path: "checkrun.png" });
  await m.screenshot({ path: "checkmr.png" });
  assert.match(await a.innerText("[data-act=dash]"), /冷却/);
  assert.match(await m.innerText("[data-act=dash]"), /冷却/);
  assert.deepEqual(actions.filter((x) => x !== "join").sort(), [
    "dash",
    "jump",
    "jump",
    "use",
  ]);
  await m.tap("#help");
  await m.tap("#close");
  await m.setViewportSize({ width: 844, height: 390 });
  await verifyLandscape();
  await m.touchscreen.tap(425, 190);
  await m.screenshot({ path: "checkland.png" });
  assert.equal(actions.filter((x) => x === "jump").length, 3);
  for (const page of [m, a]) {
    assert.match(await page.innerText("#gap"), /我 · (领先|落后) .+ 米/);
    await page.locator(".heading").click();
    await page.waitForFunction(
      () => document.querySelector(".row b").textContent.endsWith("m"),
      null,
      { timeout: 1200 },
    );
    await page.locator(".heading").click();
    await page.waitForFunction(
      () => document.querySelector(".row b").textContent.endsWith("分"),
      null,
      { timeout: 1200 },
    );
  }
  await a.locator(".row").filter({ hasText: "追追" }).click();
  await a.waitForSelector(".row.pinned", { timeout: 3000 });
  assert.match(await a.innerText("#gap"), /追追/);
  const observer = await b.newPage();
  observer.on("pageerror", (e) => errors.push(e.message));
  await observer.goto(lan);
  await observer.click("#watch", { timeout: 4000 });
  await observer.waitForSelector(".watching #cup");
  assert.match(await observer.innerText("#gap"), /领跑者 · 领先/);
  assert.equal(await observer.locator(".row").count(), 4);
  await observer.screenshot({ path: "checkwatch.png" });
  await a.waitForSelector("#finish", { timeout: 36000 });
  await m.waitForSelector("#finish", { timeout: 2000 });
  assert.match(await a.innerText("#finish"), /夺冠.*你第/);
  assert.match(await m.innerText("#cup"), /金币双倍/);
  assert.ok(await a.evaluate(() => Number(localStorage.getItem("best-0")) > 0));
  await a.screenshot({ path: "checkcup.png" });
  await observer.click("#exit");
  await observer.waitForSelector("#start");
  await observer.close();
  await a.click("#exit");
  await m.waitForFunction(() => document.querySelectorAll(".row").length === 3);
  await m.tap("#exit");
  await m.waitForSelector("#start");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
