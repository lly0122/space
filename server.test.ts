import test from "node:test";
import assert from "node:assert/strict";
import { Race } from "./server.ts";

test("同场加入、独立拾取、动作广播与退出重置", () => {
  const race = new Race(() => 0);
  const a = race.join("甲", 1);
  const b = race.join("乙", 2);
  assert.deepEqual(race.snapshot(a).platforms, race.snapshot(b).platforms);
  const coin = race.objects[0]!;
  a.x = coin.x;
  race.tick();
  assert.equal(a.coins, 1);
  assert(!race.snapshot(a).objects.includes(coin));
  assert(race.snapshot(b).objects.includes(coin));
  race.action(a, "jump");
  race.action(a, "jump");
  race.action(a, "jump");
  assert.equal(race.snapshot(b).players[0]!.jumps, 2);
  race.action(a, "dash");
  race.tick();
  race.action(a, "dash");
  assert(a.cooldown < 5 && a.speed > 450);
  race.leave(a);
  race.leave(b);
  assert.equal(race.players.length, 2);
  assert.equal(race.players[0]!.x, 90);
});

test("冰冻、护盾、陷阱与加速", () => {
  const race = new Race(() => 0.5);
  const a = race.join("甲", 1);
  const b = race.join("乙", 2);
  b.x = -40;
  race.tick();
  b.internal.safe = a.internal.safe = 0;
  a.item = "shield";
  race.action(a, "use");
  b.item = "ice";
  race.action(b, "use");
  assert.equal(a.shield, 0);
  assert.equal(a.slow, 0);
  a.internal.safe = 0;
  b.item = "ice";
  race.action(b, "use");
  assert(a.slow > 0);
  a.item = "boost";
  race.action(a, "use");
  assert(a.boost > 0 && !a.slow);
  a.item = "trap";
  race.action(a, "use");
  b.x = a.x - 25;
  race.tick();
  assert(b.slow > 0);
  assert(!race.snapshot(b).objects.some((o) => o.type === "trap"));
});

test("落坑救援及长时间赛道回收", () => {
  const race = new Race(() => 0.5);
  const a = race.join("甲", 1);
  a.y = -230;
  race.tick();
  assert.equal(a.speed, 0);
  assert.equal(a.y, 0);
  for (let i = 0; i < 18000; i++) race.tick();
  assert(a.x > 40000);
  assert(race.platforms.length < 25);
  assert(race.objects.length < 200);
  assert(race.players.every((p, i) => !i || p.x <= race.players[i - 1]!.x));
});

test("30 秒连续结算，平分共享冠军，迟到者下一轮恢复纪录资格", () => {
  const race = new Race(() => 0.3);
  assert.equal(race.snapshot().remaining, 30);
  for (let i = 0; i < 100; i++) race.tick();
  assert.equal(race.ticks, 0);
  const a = race.join("甲", 0);
  for (let i = 0; i < 1799; i++) race.tick();
  const b = race.join("乙", 1);
  assert.equal(b.score, 0);
  assert.equal(race.round, 1);
  a.score = b.score = 3000;
  a.internal.wait = b.internal.wait = 1;
  race.tick();
  assert.equal(race.round, 2);
  assert.deepEqual([...race.snapshot().winners].sort(), ["乙", "甲"].sort());
  assert.equal(a.prevScore, 3000);
  assert.equal(a.score, 0);
  assert.equal(a.prevRank, 1);
  assert.equal(b.wins, 1);
  assert.equal(a.fullRound, true);
  assert.equal(b.fullRound, false);
  // 距离领先的机器人未必是积分最高的机器人。
  const bots = race.players
    .filter((p) => p.bot)
    .sort((a, b) => b.prevScore - a.prevScore);
  assert.equal(bots[0].prevRank, 3);
  assert.equal(
    bots[1].prevRank,
    bots[0].prevScore === bots[1].prevScore ? 3 : 4,
  );
  for (let i = 0; i < 1800; i++) race.tick();
  assert.equal(race.round, 3);
  assert.equal(b.fullRound, true);
  race.leave(a);
  race.leave(b);
  assert.equal(race.round, 1);
  assert.deepEqual(race.winners, []);
});

test("赛道有序，星星需够到高度，双倍金币与加速带仅触发一次", () => {
  const race = new Race(() => 0.5);
  race.extend(15000);
  assert(race.objects.every((o, i) => !i || o.x >= race.objects[i - 1].x));
  const p = race.join("甲", 1);
  const star = race.objects.find((o) => o.type === "star")!;
  p.x = star.x;
  p.y = star.y - 70;
  race.collect(p, star);
  assert.equal(p.stars, 0);
  p.y = star.y;
  race.collect(p, star);
  race.collect(p, star);
  assert.equal(p.stars, 1);
  assert.equal(p.score, 30);
  const pad = race.objects.find((o) => o.type === "pad")!;
  p.x = pad.x;
  p.y = pad.y;
  race.collect(p, pad);
  assert.equal(p.boost, 1.25);
  p.boost = 0;
  race.collect(p, pad);
  assert.equal(p.boost, 0);
  race.finishRound();
  assert.equal(p.stars, 1);
  const coin = race.objects[0];
  p.x = coin.x;
  p.y = coin.y;
  race.collect(p, coin);
  assert.equal(p.score, 10);
});

test("精准跨越奖励与连击，冲刺、过高、擦伤不计，救援不送距离分", () => {
  const race = new Race(() => 0.9);
  const p = race.join("甲", 3);
  const pass = (height: number) => {
    race.objects = [{ type: "spike", x: 120, y: 0 }];
    p.x = 119;
    p.y = height;
    p.vy = 0;
    p.internal.partialMeter = 0;
    const score = p.score;
    for (let i = 0; i < 10; i++) race.tick();
    return p.score - score;
  };
  assert.equal(pass(90), 24);
  assert.equal(pass(110), 4);
  race.action(p, "dash");
  pass(80);
  assert.equal(p.perfect, 1);
  p.internal.dash = 0;
  race.round = 3;
  assert.equal(pass(80), 44);
  pass(80);
  assert.equal(p.combo, 3);
  assert(p.boost > 1.5);
  p.internal.safe = 0;
  pass(36);
  assert.equal(p.combo, 0);
  assert.equal(p.perfect, 3);
  p.combo = 2;
  p.x = 695;
  p.y = -230;
  p.internal.partialMeter = 0;
  const before = p.score;
  race.tick();
  assert(p.x > 770);
  assert.equal(p.score, before);
  assert.equal(p.combo, 0);
});

function advance(race: Race, frames: number) {
  for (let i = 0; i < frames; i++) race.tick();
}
function flatRace() {
  const race = new Race(() => 0.9);
  race.platforms = [{ x: -500, y: 0, w: 20000 }];
  race.objects = [];
  race.hazards = [];
  for (const bot of race.players) bot.internal.wait = 30;
  return race;
}

test("金鱼全场唯一，冲刺抢夺、保护、受伤掉落和退出", () => {
  const race = flatRace();
  const a = race.join("持有者", 3, 6);
  const b = race.join("追逐者", 1, 9);
  assert.equal(a.cosmetic, 6);
  assert.equal(b.cosmetic, 0);
  advance(race, 179);
  assert.equal(race.snapshot().party.active, false);
  race.tick();
  assert.equal(race.snapshot().party.active, true);
  const fish = race.party.items[0];
  assert.equal(fish.type, "fish");
  a.x = fish.x;
  b.x = a.x - 80;
  race.tick();
  assert.equal(race.snapshot().party.carrier, a.id);
  assert.equal(race.snapshot().party.guard, 1.5);
  assert.equal(
    race.snapshot(b).objects.some((o) => o.type === "fish"),
    false,
  );
  race.action(b, "dash");
  advance(race, 60);
  assert.equal(a.partyCount, 1);
  assert.equal(a.partyPoints, 12);
  assert.equal(race.snapshot().party.carrier, a.id);
  advance(race, 30);
  b.x = a.x - 64;
  b.cooldown = 0;
  race.action(b, "dash");
  race.tick();
  assert.equal(race.snapshot().party.carrier, b.id);
  b.internal.dash = 0;
  b.internal.safe = 0;
  race.collect(b, { type: "spike", x: b.x, y: b.y });
  race.tick();
  assert.equal(race.snapshot().party.carrier, null);
  assert.equal(race.party.items.length, 1);
  a.x = race.party.items[0].x;
  race.tick();
  assert.equal(race.snapshot().party.carrier, a.id);
  race.leave(a);
  assert.equal(race.snapshot().party.carrier, null);
  race.tick();
  assert.equal(race.party.items.length, 1);
  advance(race, 1620 - race.ticks);
  assert.equal(race.snapshot().party.active, false);
  assert(!race.party.items.length);
  race.finishRound();
  assert.equal(b.partyPoints, 0);
  assert.equal(race.snapshot().party.kind, "dragon");
});

test("掉鱼时就近接力，原持有者不能立刻捡回", () => {
  const race = flatRace();
  const p = race.join("持鱼", 0);
  const q = race.join("接力", 1);
  advance(race, 180);
  p.x = race.party.items[0].x;
  race.tick();
  q.x = p.x + 500;
  p.internal.safe = 0;
  race.collect(p, { x: p.x, y: p.y, type: "spike" });
  race.tick();
  const fish = race.party.items.find((o) => o.type === "fish")!;
  assert(Math.abs(fish.x - p.x) <= 100);
  p.x = fish.x;
  race.tick();
  assert.equal(race.snapshot().party.carrier, null);
  q.x = fish.x;
  race.tick();
  assert.equal(race.snapshot().party.carrier, q.id);
});
test("投票需真人或已观战，支持改票、锁票、平票和最后一人离线重置", () => {
  const race = flatRace();
  const p = race.join("一号", 0);
  const viewer = {};
  race.party.audience(viewer, "watch", race);
  race.ticks = 1079;
  race.action(p, "vote1");
  assert.equal(race.snapshot(p).myVote, -1);
  race.tick();
  race.action(p, "vote0");
  race.action(p, "vote1");
  race.action(p, "vote1");
  race.party.audience({}, "vote0", race);
  assert.deepEqual(race.snapshot().party.votes, [0, 1]);
  assert.equal(race.snapshot(p).myVote, 1);
  race.party.audience(viewer, "vote0", race);
  assert.deepEqual(race.snapshot().party.votes, [1, 1]);
  assert.equal(race.snapshot(undefined, viewer).myVote, 0);
  assert.equal(race.snapshot().party.next, "dragon");
  race.party.audience(viewer, "unwatch", race);
  assert.deepEqual(race.snapshot().party.votes, [0, 1]);
  race.ticks = 1680;
  race.action(p, "vote0");
  assert.equal(race.snapshot().party.next, "moon");
  race.finishRound();
  assert.equal(race.snapshot().party.kind, "moon");
  assert.equal(race.snapshot(p).myVote, -1);
  assert.equal(race.snapshot().party.next, "fish");
  race.leave(p);
  assert.equal(race.snapshot().party.kind, "fish");
  assert.deepEqual(race.snapshot().party.votes, [0, 0]);
});

test("只有观众能助威，冷却全局共享，心形各自拾取", () => {
  const race = flatRace();
  const a = race.join("甲", 1);
  const b = race.join("乙", 2);
  const viewer = {},
    other = {};
  race.party.audience(viewer, "cheer", race);
  assert.equal(race.party.items.length, 0);
  race.party.audience(viewer, "watch", race);
  race.party.audience(other, "watch", race);
  race.party.audience(viewer, "cheer", race);
  race.party.audience(other, "cheer", race);
  assert.equal(race.party.items.length, 5);
  assert.equal(race.snapshot().party.cheer, 8);
  const heart = race.party.items[0];
  a.x = heart.x;
  advance(race, 2);
  assert.equal(a.partyPoints, 10);
  assert(!race.snapshot(a).objects.includes(heart));
  assert(race.snapshot(b).objects.includes(heart));
  advance(race, 478);
  assert.equal(race.snapshot().party.cheer, 0);
  race.party.audience(other, "cheer", race);
  assert.equal(race.snapshot().party.cheer, 8);
});

test("喂龙合作重复达标、个人分与跨轮结算", () => {
  const race = flatRace(),
    a = race.join("甲", 1),
    b = race.join("乙", 2);
  race.finishRound();
  advance(race, 180);
  assert(race.party.items.some((o) => o.type === "rice"));
  const target = race.snapshot().party.target;
  for (let i = 0; i < target * 2; i++) {
    race.party.items = [{ type: "rice", x: a.x, y: a.y }];
    race.tick();
  }
  assert.equal(race.snapshot().party.feasts, 2);
  assert.equal(race.snapshot().party.fed, 0);
  assert.equal(a.partyCount, target * 2);
  assert.equal(a.partyPoints, 8 * target * 2 + 60);
  assert.equal(b.partyPoints, 60);
  assert.equal(b.boost, 1);
  race.finishRound();
  assert.equal(a.prevPartyPoints, 8 * target * 2 + 60);
  assert.equal(a.partyCount, 0);
  assert.equal(a.partyPoints, 0);
});

test("月球支持三段跳、限高及连续月亮奖励", () => {
  const race = flatRace(),
    p = race.join("甲", 1);
  race.finishRound();
  race.finishRound();
  advance(race, 180);
  assert(race.party.items.some((o) => o.type === "moon"));
  for (let i = 0; i < 5; i++) {
    race.party.items = [{ type: "moon", x: p.x, y: 26 }];
    race.tick();
  }
  assert.equal(p.partyPoints, 55);
  for (let i = 0; i < 3; i++) {
    race.action(p, "jump");
    for (let tick = 0; tick < 22; tick++) {
      race.tick();
      assert(p.y <= 300);
    }
  }
  const vy = p.vy;
  race.action(p, "jump");
  assert.equal(p.jumps, 3);
  assert.equal(p.vy, vy);
  advance(race, 80);
  assert.equal(p.y, 0);
  assert.equal(p.jumps, 0);
  advance(race, 1620 - race.ticks);
  assert(!race.party.lunar);
  assert(!race.party.items.length);
});

test("俯冲打断空中跳跃，同一屋顶不重复奖励，掉坑恢复", () => {
  const race = flatRace(),
    p = race.join("甲", 1);
  race.action(p, "dive");
  assert(!p.diving);
  race.platforms = [
    { x: 0, w: 700, y: 0 },
    { x: 800, w: 20000, y: 0 },
  ];
  function land() {
    p.x = 790;
    p.y = 100;
    p.jumps = 1;
    p.vy = 200;
    p.cooldown = 3;
    race.action(p, "dive");
    race.action(p, "jump");
    assert(p.diving);
    assert.equal(p.vy, -950);
    advance(race, 7);
    assert(!p.diving);
    assert.equal(p.jumps, 0);
  }
  land();
  assert.equal(p.score, 15);
  assert(p.cooldown < 2);
  land();
  assert.equal(p.score, 18);
  assert(p.cooldown > 2);
  p.y = -219;
  p.vy = -500;
  p.jumps = 1;
  race.action(p, "dive");
  race.tick();
  assert(!p.diving);
  assert.equal(p.speed, 0);
});

test("连续 18 轮回收物体、玩家数据及观众投票", () => {
  const race = new Race(() => 0.4);
  const p = race.join("领跑者", 0),
    viewer = {};
  race.party.audience(viewer, "watch", race);
  for (let round = 0; round < 18; round++) {
    advance(race, 1100);
    race.party.audience(viewer, "vote0", race);
    race.party.audience(viewer, "cheer", race);
    assert(race.party.items.length < 150);
    assert(p.internal.seen.size < 100);
    advance(race, 700);
    assert.equal(race.snapshot(undefined, viewer).myVote, -1);
    assert(race.party.items.length < 20);
    assert.equal(race.snapshot().party.carrier, null);
  }
  assert.equal(race.round, 19);
});

function deliveryRound() {
  const race = flatRace();
  const a = race.join("寄件人", 0, 8);
  const b = race.join("收件人", 1, 1, "balloon");
  advance(race, 180);
  return { race, a, b };
}

test("快递开局冷却、换装、目标校验、默认追前、拒收件冲突、免打扰和截单", () => {
  const race = flatRace();
  const a = race.join("甲", 0, 8, "spring");
  const b = race.join("乙", 1);
  const c = race.join("丙", 2);
  assert.equal(a.cosmetic, 8);
  race.action(a, "cycleGift");
  assert.equal(a.prank, "ink");
  assert.equal(a.giftCooldown, 3);
  advance(race, 179);
  race.action(a, "sendGift", b.id);
  assert.equal(a.sentGifts, 0);
  race.tick();
  for (const wrong of [
    "",
    a.id,
    "不存在",
    1 as unknown as string,
    null as unknown as string,
  ]) {
    race.action(a, "sendGift", wrong);
    assert.equal(a.giftCooldown, 0);
  }
  a.x = 1150;
  b.x = 1050;
  c.x = 950;
  race.tick();
  race.action(a, "sendGift");
  assert.equal(b.incoming?.from, a.id);
  assert.equal(a.giftCooldown, 9);
  race.action(c, "sendGift");
  assert.equal(c.sentGifts, 0);
  race.action(a, "cycleGift");
  assert.equal(a.prank, "balloon");
  assert.equal(a.giftCooldown, 9);
  assert.equal(b.incoming?.kind, "ink");
  advance(race, 95);
  assert.equal(b.ink, 0);
  race.tick();
  assert.equal(b.ink, 3);
  assert.equal(b.immunity, 2.5);
  assert.match(a.mail, /墨汁/);
  race.action(c, "sendGift", b.id);
  assert.equal(c.giftCooldown, 0);
  advance(race, 150);
  assert.equal(b.immunity, 0);
  assert.equal(b.mail, "");
  race.ticks = 1680;
  race.action(c, "sendGift", b.id);
  assert.equal(c.sentGifts, 0);
});

test("收寄意图不会因按键到达前的状态变化而串台", () => {
  const { race, a, b } = deliveryRound();
  const c = race.join("第三名", 2);
  a.internal.wait = 0.5;
  race.action(a, "sendGift", b.id);
  race.action(b, "sendGift", c.id);
  assert.equal(b.incoming?.from, a.id);
  assert.equal(c.incoming, null);
  advance(race, 96);
  assert.equal(b.ink, 3);
  race.action(b, "catchGift");
  assert.equal(b.sentGifts, 0);
  assert.equal(b.giftCooldown, 0);
});

test("最后 39 帧完美退回不耗本人冷却，摔倒可接招，退回件不能再反弹", () => {
  const { race, a, b } = deliveryRound();
  race.action(a, "sendGift", b.id);
  advance(race, 57);
  assert.equal(b.incoming?.remaining, 0.65);
  b.internal.wait = 0.5;
  b.giftCooldown = 7;
  b.internal.dash = 0.2;
  race.action(b, "catchGift");
  assert.equal(b.returns, 1);
  assert.equal(b.giftCooldown, 7);
  assert.equal(b.incoming, null);
  assert.equal(a.incoming?.returned, true);
  assert.equal(a.incoming?.from, b.id);
  advance(race, 70);
  race.action(a, "catchGift");
  assert.equal(a.ink, 1.5);
  assert.equal(a.returns, 0);
  assert.equal(b.incoming, null);
  assert.equal(a.incoming, null);
});

test("原件进入金色窗口后空中急坠可拆出道具，满格保留道具且只加一次分", () => {
  for (const [prank, item] of [
    ["ink", "ice"],
    ["balloon", "vacuum"],
    ["magnet", "mirror"],
    ["spring", "boost"],
  ] as const) {
    const { race, a, b } = deliveryRound();
    a.prank = prank;
    race.action(a, "sendGift", b.id);
    advance(race, 57);
    race.action(b, "dive");
    assert(b.incoming); // 在地面按键无效。
    race.action(b, "jump");
    advance(race, 6);
    race.action(b, "dive");
    assert.equal(b.incoming, null);
    assert.equal(b.diving, true);
    assert.equal(b.item, item);
    assert.equal(b.unpacked, 1);
    assert.equal(b.burst, 0.75);
    assert.equal(b.returns, 0);
    assert.match(a.mail, /拆了/);
    advance(race, 45);
    assert.equal(b.burst, 0);
  }
  const { race, a, b } = deliveryRound();
  b.item = "trap";
  race.action(a, "sendGift", b.id);
  advance(race, 57);
  race.action(b, "jump");
  advance(race, 6);
  const score = b.score;
  race.action(b, "dive");
  race.action(b, "dive");
  assert.equal(b.score, score + 20);
  assert.equal(b.item, "trap");
});

test("跳跃和急坠同帧触发不能在屋顶直接拆包", () => {
  const { race, a, b } = deliveryRound();
  race.action(a, "sendGift", b.id);
  advance(race, 57);
  race.action(b, "jump");
  race.action(b, "dive");
  assert(b.incoming);
  assert.equal(b.unpacked, 0);
});

test("提前急坠及对退回件急坠均不能拆包", () => {
  const { race, a, b } = deliveryRound();
  race.action(a, "sendGift", b.id);
  advance(race, 50);
  race.action(b, "jump");
  advance(race, 6);
  race.action(b, "dive");
  assert(b.incoming);
  assert.equal(b.unpacked, 0);
  advance(race, 1);
  race.action(b, "catchGift");
  advance(race, 57);
  race.action(a, "jump");
  advance(race, 6);
  race.action(a, "dive");
  assert(a.incoming?.returned);
  assert.equal(a.unpacked, 0);
});

test("过早签收减半，护盾抵消，冲刺躲过，镜面反射和回件拦截", () => {
  for (const defense of ["early", "shield", "dash", "mirror"]) {
    const { race, a, b } = deliveryRound();
    race.action(a, "sendGift", b.id);
    advance(race, 56);
    if (defense === "early") {
      race.action(b, "catchGift");
      assert.equal(b.ink, 1.5);
      assert.equal(b.returns, 0);
      continue;
    }
    if (defense === "dash") {
      advance(race, 25);
      race.action(b, "dash");
      advance(race, 15);
    } else {
      b.item = defense === "mirror" ? "mirror" : "shield";
      race.action(b, "use");
      advance(race, 40);
    }
    assert.equal(b.incoming, null);
    assert.equal(b.ink, 0);
    assert.equal(b.shield, 0);
    if (defense === "mirror") {
      assert.equal(b.mirror, 0);
      assert.equal(a.incoming?.remaining, 1.6);
      a.item = "mirror";
      race.action(a, "use");
      advance(race, 96);
      assert.equal(a.ink, 0);
      assert.equal(a.mirror, 0);
      assert.equal(b.incoming, null);
    }
  }
});

test("磁铁只转移当前轮可用分数，无负数；气球和发条可改变跳跃手感", () => {
  const { race, a, b } = deliveryRound();
  a.prank = "magnet";
  race.action(a, "sendGift", b.id);
  b.score = 4;
  const original = a.score;
  race.action(b, "catchGift");
  assert.equal(a.score, original + 4);
  assert.equal(b.score, 0);
  const other = deliveryRound();
  other.a.prank = "magnet";
  other.race.action(other.a, "sendGift", other.b.id);
  advance(other.race, 95);
  const oldScore = other.b.score;
  other.race.tick();
  assert(oldScore - other.b.score === 35 || oldScore - other.b.score === 34);
  race.action(b, "sendGift", a.id);
  advance(race, 96);
  assert.equal(a.balloon, 5);
  race.action(a, "jump");
  assert.equal(a.vy, 615 * 1.2);
  race.tick();
  assert(a.vy > 715);
  race.action(a, "dive");
  assert.equal(a.balloon, 0);
  assert(!a.internal.floating);
  const spring = deliveryRound();
  spring.a.prank = "spring";
  spring.race.action(spring.a, "sendGift", spring.b.id);
  advance(spring.race, 96);
  assert.equal(spring.b.spring, 2.4);
  assert(spring.b.speed > 340);
  spring.race.action(spring.b, "jump");
  assert.equal(spring.b.vy, 615 * 1.15);
});

test("吸星只拾取附近金币和星星，摘星及精准飞跃缩短快递冷却", () => {
  const { race, a, b } = deliveryRound();
  race.action(a, "sendGift", b.id);
  const x = a.x;
  a.item = "vacuum";
  race.action(a, "use");
  assert.equal(a.vacuum, 4);
  race.objects = [
    { x: x + 100, y: 0, type: "box" },
    { x: x + 110, y: 0, type: "spike" },
    { x: x + 125, y: 120, type: "coin" },
    { x: x + 165, y: 124, type: "star" },
    { x: x + 300, y: 0, type: "coin" },
  ];
  race.tick();
  assert.equal(a.item, "");
  assert.equal(a.stars, 1);
  assert.equal(a.coins, 1);
  assert(a.giftCooldown < 8);
  assert.equal(a.slow, 0);
  a.x = x + 109;
  a.y = 90;
  advance(race, 10);
  assert.equal(a.perfect, 1);
  assert(a.giftCooldown < 7);
});

test("冰冻选人、镜面和离场清理，下一轮保留累计及冷却", () => {
  const { race, a, b } = deliveryRound();
  const c = race.join("临时", 3);
  a.item = "ice";
  race.action(a, "use", a.id);
  race.action(a, "use", "已离场");
  assert.equal(a.item, "ice");
  b.item = "mirror";
  race.action(b, "use");
  race.action(a, "use", b.id);
  assert.equal(b.mirror, 0);
  assert(a.slow > 0);
  assert.equal(b.slow, 0);
  race.action(b, "sendGift", c.id);
  assert(c.incoming);
  race.leave(b);
  assert.equal(c.incoming, null);
  race.action(a, "sendGift", c.id);
  advance(race, 57);
  race.action(c, "catchGift");
  const cd = a.giftCooldown;
  race.finishRound();
  assert.equal(a.incoming, null);
  assert.equal(c.returns, 1);
  assert.equal(a.sentGifts, 1);
  assert.equal(a.giftCooldown, cd);
});

test("机器人前7秒不寄件，每轮最多一次，能正常接收快递", () => {
  const race = new Race(() => 0);
  race.join("甲", 2);
  const bots = race.players.filter((p) => p.bot);
  advance(race, 420);
  assert(bots.every((p) => p.sentGifts === 0));
  advance(race, 1380);
  assert(bots.some((p) => p.sentGifts > 0));
  assert(bots.every((p) => p.sentGifts <= 1));
  advance(race, 1800);
  assert(bots.every((p) => p.sentGifts <= 2));
});

test("同场预警无伤，生效后独立判定，迟到玩家和观众同步，空场重置", () => {
  // 固定抽到雷暴，首场从第 204 帧预警，354 帧开始生效。
  const race = new Race(() => 0.4);
  const a = race.join("冲刺", 1),
    b = race.join("跑步", 2);
  a.internal.safe = b.internal.safe = 0;
  b.x = a.x;
  race.hazards = [
    { x: 12, y: 0, kind: "weather" },
    { x: 300, y: 0, kind: "sand" },
  ];
  race.ticks = 203;
  assert.deepEqual(
    race.snapshot(a).hazards.map((h) => h.kind),
    ["sand"],
  );
  race.tick();
  const preview = race.snapshot(a);
  assert.equal(preview.weather.phase, "warning");
  assert.equal(preview.weather.remaining, 2.5);
  assert.deepEqual(
    preview.hazards.map((h) => h.warning),
    [true, false],
  );
  assert.deepEqual(preview.weather, race.snapshot(b).weather);
  race.ticks = 353;
  race.action(a, "dash");
  race.tick();
  assert.equal(a.stormPlays, 0);
  assert.equal(b.slow, 0);
  const active = race.snapshot(a);
  assert.equal(active.weather.phase, "active");
  assert.equal(active.weather.remaining, 8);
  assert.deepEqual(active.hazards[0], {
    x: 12,
    y: 0,
    kind: "bolt",
    warning: false,
  });
  assert(preview.hazards[0].warning);
  const late = race.join("迟到", 3);
  assert.deepEqual(race.snapshot(late).weather, active.weather);
  assert.deepEqual(race.snapshot(undefined, {}).hazards, active.hazards);
  race.tick();
  assert.equal(a.stormPlays, 1);
  assert(b.slow > 0);
  race.ticks = 834;
  assert.deepEqual(
    race.snapshot(a).hazards.map((h) => h.kind),
    ["sand"],
  );
  for (const p of [a, b, late]) race.leave(p);
  assert.equal(race.ticks, 0);
  assert.equal(race.snapshot().weather.phase, "clear");
});

test("六种天气影响地面和空中速度、跳高、重力、急坠和冲刺冷却", () => {
  const profiles = [
    ["gale", 1.16, 1.3],
    ["sand", 0.84, 1.08],
    ["storm", 0.94, 0.94],
    ["blizzard", 1.18, 1],
    ["typhoon", 0.9, 1.12],
    ["meteor", 1.13, 1],
  ] as const;
  for (const [i, [kind, ground, air]] of profiles.entries()) {
    const race = new Race(() => (i + 0.5) / profiles.length);
    // 固定领跑位置，使这几帧的基础跑速一致。
    for (const bot of race.players) bot.internal.wait = 2;
    const p = race.join("追风", 1);
    race.tick();
    const base = p.speed;
    race.ticks = 420;
    assert.equal(race.snapshot(p).weather.kind, kind);
    p.cooldown = 3;
    race.tick();
    assert.equal(p.speed, base * ground, kind);
    assert.equal(p.cooldown, 3 - (kind === "storm" ? 2 : 1) / 60, kind);
    race.action(p, "jump");
    const impulse = p.vy;
    assert.equal(impulse, kind === "blizzard" ? 615 * 0.88 : 615, kind);
    race.tick();
    const gravity = kind === "typhoon" ? 0.62 : kind === "meteor" ? 1.3 : 1;
    assert(Math.abs(p.vy - (impulse - (1550 * gravity) / 60)) < 1e-8, kind);
    assert.equal(p.speed, base * air, kind);
    race.action(p, "dive");
    race.tick();
    assert.equal(p.speed, base * (kind === "gale" ? 0.84 : air), kind);
    p.cooldown = 0;
    race.action(p, "dash");
    race.tick();
    assert.equal(p.speed, base * 1.95, kind);
  }
});

test("常驻地面陷阱能跳过，流星能贴地穿过，护盾能挡，冲刺反制只得一次分", () => {
  for (const kind of ["bolt", "sand", "meteor"] as const) {
    const race = flatRace();
    const a = race.join("直撞", 0),
      b = race.join("绕行", 1),
      c = race.join("护盾", 2),
      d = race.join("冲刺", 3);
    race.hazards = [{ kind, x: 100, y: 0 }];
    for (const p of [a, b, c, d]) {
      p.x = p.internal.safe = 0;
      if (kind === "meteor" ? p !== b : p === b) race.action(p, "jump");
    }
    c.item = "shield";
    race.action(c, "use");
    race.action(d, "dash");
    advance(race, 40);
    assert(a.slow > 0, kind);
    assert(b.x > 144 && !b.slow, kind);
    assert(!c.shield && !c.slow, kind);
    assert(!d.slow, kind);
    const counters = kind === "sand" ? 0 : 1;
    assert.equal(d.stormPlays, counters, kind);
    assert.equal(d.score, Math.floor(d.x / 10) + 18 * counters, kind);
  }
});

test("风口弹飞后仍可二段跳，主动急坠可压风得分", () => {
  const race = flatRace();
  const a = race.join("乘风", 1),
    b = race.join("压风", 2);
  b.x = a.x;
  race.hazards = [{ x: 110, y: 0, kind: "vent" }];
  race.action(b, "jump");
  advance(race, 14);
  race.action(b, "dive");
  advance(race, 12);
  assert(a.y > 0 && a.vy > 0);
  assert.equal(a.jumps, 1);
  race.action(a, "jump");
  assert.equal(a.jumps, 2);
  assert.equal(b.y, 0);
  assert.equal(b.stormPlays, 1);
  assert.equal(b.score, Math.floor(b.x / 10) + 18);
});

test("地面同帧跳跃和急坠不能刷压风分，弹射后可正常二段跳", () => {
  const race = flatRace();
  const p = race.join("跳跳", 0);
  race.hazards = [{ x: 10, y: 0, kind: "vent" }];
  race.action(p, "jump");
  race.action(p, "dive");
  race.tick();
  assert.equal(p.stormPlays, 0);
  assert.equal(p.diving, false);
  assert(p.vy > 0);
  race.action(p, "jump");
  assert.equal(p.jumps, 2);
});

test("连跑六轮每三轮集齐六种天气，换牌不连抽同种，旧陷阱持续回收", () => {
  let seed = 41;
  const race = new Race(
    () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  );
  const p = race.join("夜跑", 0);
  const first = race.hazards[0];
  const skies = new Set<string>(),
    kinds = new Set<string>();
  let last = "";
  for (let i = 1; i <= 6; i++) {
    for (const ticks of [420, 1200]) {
      advance(race, ticks - race.ticks);
      const { weather, hazards } = race.snapshot(p);
      assert.equal(weather.phase, "active");
      assert.notEqual(weather.kind, last);
      last = weather.kind;
      skies.add(last);
      for (const h of hazards) assert(Math.abs(h.x - p.x) <= 2000);
      for (const h of race.hazards) kinds.add(h.kind);
      assert(race.hazards.length < 30);
    }
    advance(race, 1800 - race.ticks);
    assert(!race.hazards.includes(first));
    assert.equal(race.snapshot(p).weather.phase, "clear");
    if (i % 3 === 0) {
      assert.equal(skies.size, 6);
      skies.clear();
    }
  }
  assert.deepEqual(
    kinds,
    new Set(["sand", "bolt", "vent", "meteor", "weather"]),
  );
});
