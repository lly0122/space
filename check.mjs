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
  const weatherKinds = new Set();
  const warnings = new Set();
  const weatherFrames = new Map();
  let snapshot;
  a.on("websocket", (socket) =>
    socket.on("framereceived", ({ payload }) => {
      snapshot = JSON.parse(payload);
      const { weather, round, remaining } = snapshot;
      if (weather.phase === "active") weatherKinds.add(weather.kind);
      if (weather.phase === "warning") warnings.add(weather.kind);
      if (snapshot.id) weatherFrames.set(round + "-" + remaining, weather);
    }),
  );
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
    if (p === a) {
      for (const kind of ["dragon", "moon", "fish"]) {
        await p.click("[data-preview=" + kind + "]");
        await p.waitForTimeout(130);
        await p.screenshot({ path: "check-" + kind + ".png" });
      }
      for (const kind of [
        "gale",
        "sand",
        "storm",
        "blizzard",
        "typhoon",
        "meteor",
      ]) {
        await p.click("#weather-demo");
        await p.screenshot({ path: "check-sky-" + kind + ".png" });
      }
      await p.click("#weather-demo");
      assert.match(await p.innerText("#weather-demo"), /天气预览/);
      await p.click("#help");
      assert.equal(await p.locator("#weather-guide canvas").count(), 10);
      await p.screenshot({ path: "check-guide.png" });
      await p.click("#close");
    } else {
      await p.setViewportSize({ width: 320, height: 568 });
      await p.tap("#weather-demo");
      await p.screenshot({ path: "check-demo-small.png" });
      await p.setViewportSize({ width: 390, height: 844 });
    }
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
  await m.tap("[data-act=dive]");
  await a.keyboard.press("Shift");
  await a.waitForTimeout(180);
  await a.screenshot({ path: "checkrun.png" });
  await m.screenshot({ path: "checkmr.png" });
  assert.match(await a.innerText("[data-act=dash]"), /冷却/);
  assert.match(await m.innerText("[data-act=dash]"), /冷却/);
  assert.deepEqual(actions.filter((x) => x !== "join").sort(), [
    "dash",
    "dive",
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
  const observed = [];
  observer.on("websocket", (socket) =>
    socket.on("framereceived", ({ payload }) => {
      const { round, remaining, weather } = JSON.parse(payload);
      if (weather.phase === "active")
        observed.push([round + "-" + remaining, weather]);
    }),
  );
  observer.on("pageerror", (e) => errors.push(e.message));
  await observer.goto(lan);
  await observer.click("#watch", { timeout: 4000 });
  await observer.waitForSelector(".watching #cup");
  assert.match(await observer.innerText("#gap"), /领跑者 · 领先/);
  assert.equal(await observer.locator(".row").count(), 4);
  await observer.screenshot({ path: "checkwatch.png" });
  await observer.click("#cheer");
  await observer.waitForSelector("#cheer:disabled", { timeout: 2000 });
  await a.waitForTimeout(500);
  assert(snapshot.party.cheer > 0);
  await a.screenshot({ path: "check-heart.png" });
  await a.waitForSelector("#forecast[data-phase=active]", { timeout: 6000 });
  await a.waitForTimeout(1300);
  const sky = snapshot.weather.kind;
  for (const p of [m, a, observer]) {
    assert.equal(await p.getAttribute("#forecast", "data-sky"), sky);
    assert.match(await p.innerText("#forecast"), /\d+s/);
  }
  await m.screenshot({ path: "check-weather-mobile.png" });
  await a.screenshot({ path: "check-weather.png" });
  await a.waitForSelector("#ballot:not([hidden])", { timeout: 20000 });
  await a.keyboard.press("2");
  await m.tap("#ballot button:first-of-type");
  await observer.click("#ballot button:nth-of-type(2)");
  await a.waitForTimeout(400);
  assert.deepEqual(snapshot.party.votes, [1, 2]);
  await m.screenshot({ path: "check-vote.png" });
  await m.setViewportSize({ width: 320, height: 568 });
  await verifyLandscape();
  await m.screenshot({ path: "check-small.png" });
  for (const key of [
    "[data-act=dash]",
    "[data-act=use]",
    "[data-act=sendGift]",
    "[data-act=cycleGift]",
    "[data-act=dive]",
    "[data-act=jump]",
    "#ballot button:first-of-type",
    "#ballot button:last-of-type",
  ]) {
    const reachable = await m.locator(key).evaluate((el) => {
      const r = el.getBoundingClientRect();
      return el.contains(
        document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
      );
    });
    assert(reachable, key);
  }
  await m.setViewportSize({ width: 844, height: 390 });
  await a.keyboard.press("1");
  await a.waitForTimeout(220);
  assert.deepEqual(snapshot.party.votes, [2, 1]);
  await a.waitForSelector("#forecast[data-phase=active]", { timeout: 3500 });
  await a.waitForTimeout(1000);
  assert.equal(weatherKinds.size, 2);
  assert.equal(warnings.size, 2);
  await m.screenshot({ path: "check-weather-vote.png" });
  await a.waitForSelector("#finish", { timeout: 36000 });
  await m.waitForSelector("#finish", { timeout: 2000 });
  assert.match(await a.innerText("#finish"), /夺冠.*你第/);
  assert.match(await m.innerText("#cup"), /金币双倍/);
  assert.ok(
    await a.evaluate(() => Number(localStorage.getItem("best-fish-0")) > 0),
  );
  await a.screenshot({ path: "checkcup.png" });
  assert.equal(snapshot.party.kind, "dragon");
  await a.waitForTimeout(5400);
  await a.screenshot({ path: "check-dragon-run.png" });
  await m.screenshot({ path: "check-dragon-mobile.png" });
  if (process.env.LONG_RUN) {
    await a.waitForFunction(
      () => document.querySelector("#objective b").textContent.includes("月球"),
      null,
      { timeout: 35000 },
    );
    await a.waitForTimeout(5100);
    assert(snapshot.party.active);
    assert.ok(
      await a.evaluate(() => Number(localStorage.getItem("best-dragon-1")) > 0),
    );
    await a.keyboard.press("Space");
    await a.waitForTimeout(200);
    await a.keyboard.press("Space");
    await a.waitForTimeout(200);
    await a.keyboard.press("Space");
    await a.waitForTimeout(120);
    await a.screenshot({ path: "check-moon-run.png" });
    await m.screenshot({ path: "check-moon-mobile.png" });
    await a.waitForSelector("#ballot:not([hidden])", { timeout: 16000 });
    await a.waitForSelector("#forecast[data-phase=active]", { timeout: 4000 });
    await a.waitForTimeout(1200);
    assert.equal(weatherKinds.size, 6);
    assert.equal(warnings.size, 6);
    await a.screenshot({ path: "check-weather-moon.png" });
  }
  const synced = observed.filter(([key]) => weatherFrames.has(key));
  assert(synced.length > 40);
  for (const [key, weather] of synced)
    assert.deepEqual(weatherFrames.get(key), weather);
  console.log("同步天气", [...weatherKinds], "一致的观战帧", synced.length);
  await observer.click("#exit");
  await observer.waitForSelector("#start");
  await observer.close();
  await a.click("#exit");
  await a.click("#replay", { timeout: 3500 });
  await a.click(".transport button:last-of-type");
  await a.click(".transport button:first-of-type");
  await a.screenshot({ path: "check-replay.png" });
  await a.click("#close");
  await a.click("#album");
  await a.click(".outfits button:nth-child(2)", { timeout: 3000 });
  await a.screenshot({ path: "check-outfits.png" });
  await a.click("#close");
  await m.waitForFunction(() => document.querySelectorAll(".row").length === 3);
  await m.tap("#exit");
  await m.waitForSelector("#start");
  await a.click("#start");
  await a.waitForSelector("#hud");
  assert.equal(snapshot.players.find((p) => p.id === snapshot.id).cosmetic, 1);
  await a.click("#exit");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
