import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { extname } from "node:path";
import type { WebSocket as Socket } from "ws";
import { Party, type PartyObject } from "./party.ts";
import {
  Weather,
  hazardKind,
  hazards,
  touchesHazard,
  windSpeed,
  weatherGravity,
  type Hazard,
  type WeatherFrame,
} from "./weather.ts";
import {
  catchGift,
  cycleGift,
  forgetParcels,
  parcelState,
  pranks,
  selectOpponent,
  sendGift,
  tickParcels,
  unpackGift,
  type Prank,
} from "./parcel.ts";

type Item = "boost" | "ice" | "shield" | "trap" | "vacuum" | "mirror";
type Prop = {
  x: number;
  y: number;
  type: "coin" | "box" | "spike" | "trap" | "star" | "pad";
};
export type Platform = { x: number; y: number; w: number };
export type Runner = ReturnType<typeof runner>;
const items: Item[] = ["boost", "ice", "shield", "trap", "vacuum", "mirror"];
const labels = {
  boost: "加速",
  ice: "冰冻",
  shield: "护盾",
  trap: "陷阱",
  vacuum: "吸星",
  mirror: "反射镜",
};
const vacuumRadius = 210;
const dt = 1 / 60;
const roundTicks = 30 * 60;
function runner(id: string, name: string, color: number, bot = false) {
  return {
    id,
    name,
    color,
    cosmetic: 0,
    ...parcelState(),
    bot,
    x: 0,
    y: 0,
    vy: 0,
    speed: 0,
    item: "" as Item | "",
    boost: 0,
    slow: 0,
    shield: 0,
    cooldown: 0,
    jumps: 0,
    diving: false,
    msg: "",
    coins: 0,
    score: 0,
    partyPoints: 0,
    prevPartyPoints: 0,
    partyCount: 0,
    combo: 0,
    wins: 0,
    stars: 0,
    perfect: 0,
    stormPlays: 0,
    prevScore: 0,
    prevRank: 0,
    fullRound: false,
    internal: {
      mailTime: 0,
      sentThisRound: false,
      floating: false,
      partialMeter: 0,
      struck: false,
      eligible: true,
      crossing: null as Prop | null,
      seen: new Set<Prop | PartyObject | Hazard>(),
      diveY: 0,
      lastDiveRoof: -Infinity,
      notice: 0,
      safe: 0,
      grace: 0,
      dash: 0,
      think: 0,
      wait: 0,
    },
  };
}
function say(p: Runner, msg: string) {
  p.msg = msg;
  p.internal.notice = 1.1;
}
function hit(p: Runner, duration: number, msg: string) {
  if (p.internal.safe > 0 || p.internal.dash > 0) return;
  p.internal.safe = 1.25;
  if (p.shield > 0) {
    p.shield = 0;
    say(p, "护盾抵挡！");
  } else {
    p.combo = 0;
    p.internal.struck = true;
    p.internal.crossing = null;
    p.slow = duration;
    p.boost = 0;
    say(p, msg);
  }
}

export class Race {
  party = new Party();
  weather: Weather;
  hazards: Hazard[] = [];
  round = 1;
  ticks = 0;
  winners: string[] = [];
  players = [runner("a", "橘子汽水", 1, true), runner("b", "薄荷糖", 2, true)];
  platforms: Platform[] = [{ x: -2400, y: 0, w: 3090 }];
  objects: Prop[] = [
    { x: 180, y: 10, type: "coin" },
    { x: 235, y: 10, type: "coin" },
    { x: 290, y: 10, type: "coin" },
    { x: 430, y: 15, type: "box" },
  ];
  traps: (Prop & { owner: string; ttl: number })[] = [];
  nextId = 1;
  section = 0;
  random: () => number;

  constructor(random = Math.random) {
    this.random = random;
    this.weather = new Weather(random);
    this.players[0]!.x = 90;
    this.players[1]!.x = -85;
    this.players[0].prank = "balloon";
    this.players[1].prank = "spring";
    this.extend(2800);
  }

  extend(until: number) {
    while (this.platforms.at(-1)!.x < until) {
      const prev = this.platforms.at(-1)!;
      const n = ++this.section;
      const difficulty = Math.min(1, n / 18);
      const gap = 85 + Math.floor(this.random() * 80 * difficulty);
      const x = prev.x + prev.w + gap;
      const w = 460 + Math.floor(this.random() * 235);
      const y = Math.max(
        -65,
        Math.min(115, prev.y + (Math.floor(this.random() * 3) - 1) * 55),
      );
      this.platforms.push({ x, w, y });
      // 跳跃弧线给出落点提示，障碍留在平台中段
      for (let i = 0; i < 3; i++)
        this.objects.push({
          x: x - gap / 2 + (i - 1) * 52,
          y: Math.max(y, prev.y) + (i === 1 ? 98 : 70),
          type: "coin",
        });
      // 分段排序后追加，确保碰撞检测按 x 提前退出时不会漏掉金币。
      const mid = x + Math.round(w / 2);
      const features: Prop[] = [];
      // 保留摘星屋顶的精准飞跃。其余两种屋顶分别摆常驻陷阱和天气触发点。
      const even = n % 2 === 0;
      let lowCoins = n % 3 === 0;
      if (n % 3 === 1) features.push({ type: "spike", x: mid, y });
      else {
        const seasonal = n % 3 === 0;
        if (seasonal) features.push({ type: "pad", x: x + 110, y });
        const kind = seasonal
          ? "weather"
          : hazards[Math.floor(this.random() * hazards.length)];
        // 流星下方保留贴地路线。带加速板的金币屋顶把陷阱错开到金币之后。
        if (kind === "meteor") lowCoins = true;
        const center = seasonal && even ? x + w * 0.76 : mid;
        const spread = seasonal && even ? 12 : 35;
        this.hazards.push({
          kind,
          x: Math.round(center + (this.random() * 2 - 1) * spread),
          y,
        });
      }
      if (n % 3 === 1) features.push({ x: mid, y: y + 190, type: "star" });
      if (!even) features.push({ x: x + w - 100, y: y + 24, type: "box" });
      else
        for (let i = 0; i < 3; i++)
          features.push({
            x: mid + (i - 1) * 53 - (n % 3 === 0 ? 30 : 0),
            y: y + (lowCoins ? 10 : 80),
            type: "coin",
          });
      this.objects.push(...features.sort((a, b) => a.x - b.x));
    }
  }

  ground(x: number) {
    return this.platforms.find((g) => x >= g.x && x <= g.x + g.w);
  }

  join(name: string, color: number, cosmetic = 0, prank: Prank = "ink") {
    const id = String(this.nextId++);
    const p = runner(
      id,
      name
        .replace(/[\p{Cc}\p{Cf}]/gu, "")
        .trim()
        .slice(0, 12) || "玩家" + id,
      Number.isInteger(color) && color >= 0 && color <= 5 ? color : 0,
    );
    if (Number.isInteger(cosmetic) && cosmetic >= 0 && cosmetic <= 8)
      p.cosmetic = cosmetic;
    if (pranks.includes(prank)) p.prank = prank;
    const leader = this.players.find((v) => !v.bot);
    if (leader) {
      p.x = Math.max(-190, leader.x - 85 - this.random() * 95);
      p.y = this.ground(p.x)?.y ?? 110;
      if (!this.ground(p.x)) p.vy = 220;
    }
    p.internal.safe = 2;
    p.internal.eligible = this.ticks <= 120;
    this.players.push(p);
    this.players.sort((a, b) => b.x - a.x);
    return p;
  }

  leave(p: Runner) {
    forgetParcels(this.players, p);
    this.party.forget(p, this.ticks);
    this.players = this.players.filter((q) => q !== p);
    if (this.players.length === 2) {
      const next = this.nextId;
      Object.assign(this, new Race(this.random));
      this.nextId = next;
    }
  }

  action(p: Runner, type: string, target?: string) {
    if (type === "cycleGift") {
      cycleGift(p);
      return;
    }
    if (type === "catchGift") {
      catchGift(this.players, p);
      return;
    }
    if (type === "sendGift") {
      sendGift(this.players, p, this.ticks >= roundTicks - 120, target);
      return;
    }
    if (type === "vote0" || type === "vote1") {
      this.party.vote(p, type, this.ticks);
      return;
    }
    const s = p.internal;
    if (s.wait > 0) return;
    if (type === "dive" && !p.diving && (p.jumps > 0 || p.vy !== 0)) {
      unpackGift(this, p);
      p.balloon = 0;
      s.floating = false;
      p.diving = true;
      p.vy = -950;
      s.diveY = p.y;
    }
    if (type === "jump" && !p.diving && p.jumps < (this.party.lunar ? 3 : 2)) {
      p.vy = this.party.lunar
        ? [565, 470, 380][p.jumps]
        : p.jumps === 0
          ? 615
          : 550;
      const weather = this.weather.at(this.ticks);
      if (weather.phase === "active" && weather.kind === "blizzard")
        p.vy *= 0.88;
      if (p.balloon > 0 && !s.floating) {
        p.vy *= 1.2;
        s.floating = true;
      }
      if (p.spring > 0) p.vy *= 1.15;
      p.jumps++;
      s.grace = 0;
    }
    if (type === "dash" && p.cooldown <= 0) {
      s.crossing = null;
      p.cooldown = 5;
      s.dash = 0.55;
      p.slow = 0;
      say(p, "冲刺！");
    }
    if (type !== "use" || !p.item) return;
    switch (p.item) {
      case "vacuum":
        p.vacuum = 4;
        say(p, "吸星开启！");
        break;
      case "mirror":
        p.mirror = 6;
        say(p, "反射镜开启！");
        break;
      case "boost":
        p.slow = 0;
        p.boost = 2.2;
        say(p, "极速！");
        break;
      case "shield":
        p.slow = 0;
        p.shield = 5;
        say(p, "护盾开启");
        break;
      case "ice": {
        const victim = selectOpponent(this.players, p, target);
        if (!victim) {
          say(p, "目标无效，请重新选择");
          return;
        }
        if (victim.mirror > 0) {
          victim.mirror = 0;
          hit(p, 1.8, "冰冻被反弹！");
          say(victim, "反弹冰冻 → " + p.name);
        } else {
          hit(victim, 1.8, "冰冻减速！");
          say(p, "冰冻 → " + victim.name);
        }
        break;
      }
      case "trap": {
        const g = this.platforms
          .slice()
          .reverse()
          .find((v) => v.x <= p.x - 20)!;
        this.traps.push({
          x: Math.min(p.x - 20, g.x + g.w - 20),
          y: g.y,
          type: "trap",
          owner: p.id,
          ttl: 12,
        });
        say(p, "放置陷阱");
        break;
      }
    }
    p.item = "";
  }

  collect(p: Runner, o: Prop) {
    const s = p.internal;
    if (s.seen.has(o)) return;
    const dx = o.x - p.x;
    const dy = o.y + (o.type === "star" ? 16 : 12) - (p.y + 23);
    const pull =
      p.vacuum > 0 &&
      (o.type === "coin" || o.type === "star") &&
      dx * dx + dy * dy <= vacuumRadius * vacuumRadius;
    if (
      !pull &&
      (Math.abs(dx) > (o.type === "coin" ? 28 : o.type === "pad" ? 54 : 35) ||
        p.y + 46 < o.y ||
        p.y >
          o.y +
            { coin: 24, spike: 32, box: 38, trap: 20, star: 32, pad: 10 }[
              o.type
            ])
    )
      return;
    if (o.type === "star") {
      p.stars++;
      if (p.sentGifts) p.giftCooldown = Math.max(0, p.giftCooldown - 1);
      p.score += 30;
      say(p, "摘星 +30");
    } else if (o.type === "pad") {
      p.slow = 0;
      p.boost = Math.max(p.boost, 1.25);
      say(p, "加速带！");
    } else if (o.type === "box") {
      if (p.item) return;
      p.item = items[Math.floor(this.random() * items.length)]!;
      say(p, "获得" + labels[p.item]);
    } else if (o.type === "coin") {
      p.score += this.round % 3 === 2 ? 10 : 5;
      if (++p.coins % 5 === 0) {
        p.boost = Math.max(p.boost, 0.8);
        say(p, "金币加速！");
      }
    } else {
      s.crossing = null;
      hit(p, 1.25, "撞到尖刺！");
    }
    s.seen.add(o);
  }

  private encounter(p: Runner, weather: WeatherFrame, wasDiving: boolean) {
    const s = p.internal;
    for (const trap of this.hazards) {
      if (trap.x > p.x + 44) break;
      if (trap.x < p.x - 44 || s.seen.has(trap)) continue;
      if (trap.kind === "weather" && weather.phase !== "active") continue;
      const kind = hazardKind(trap, weather);
      if (!kind || !touchesHazard(p, trap, kind)) continue;
      // 每只猫独立结算一次。前方选手不会替后方选手消耗陷阱。
      s.seen.add(trap);
      if (
        (s.dash && (kind === "bolt" || kind === "meteor")) ||
        (wasDiving && kind === "vent" && s.diveY - trap.y >= 32)
      ) {
        p.score += 18;
        p.stormPlays++;
        say(
          p,
          (kind === "bolt"
            ? "冲刺引雷"
            : kind === "meteor"
              ? "冲碎流星"
              : "急坠压风") + " +18",
        );
      } else if (!s.dash) {
        if (kind === "vent") {
          p.diving = false;
          p.vy = 685;
          p.jumps = 1;
          s.grace = 0;
          say(p, "风口弹射！");
        } else if (kind === "bolt") hit(p, 0.9, "触电减速！");
        else if (kind === "sand") hit(p, 1.5, "陷入流沙！");
        else hit(p, 1.2, "撞上流星！");
      }
    }
  }

  finishRound() {
    forgetParcels(this.players);
    const order = [...this.players].sort((a, b) => b.score - a.score);
    this.winners = [];
    let rank = 1;
    let lastScore = -1;
    for (const [i, p] of order.entries()) {
      if (p.score !== lastScore) rank = i + 1;
      if (rank === 1) {
        p.wins++;
        this.winners.push(p.name);
      }
      lastScore = p.score;
      p.prevScore = p.score;
      p.prevPartyPoints = p.partyPoints;
      p.partyCount = p.partyPoints = 0;
      p.prevRank = rank;
      p.fullRound = p.internal.eligible;
      p.internal.eligible = true;
      p.score = p.internal.partialMeter = 0;
    }
    this.party.nextRound();
    this.weather.nextRound(this.random);
    this.round++;
    this.ticks = 0;
  }

  tick() {
    if (this.players.length === 2) return;
    tickParcels(this.players);
    const weather = this.weather.at(this.ticks);
    const active = weather.phase === "active" ? weather.kind : undefined;
    const lead = this.players[0]!.x;
    const tail = this.players.at(-1)!.x;
    this.extend(lead + 2400);
    while (this.platforms[0]!.x + this.platforms[0]!.w < tail - 2200)
      this.platforms.shift();
    while (this.objects.length && this.objects[0]!.x < tail - 2200)
      this.objects.shift();
    while (this.hazards.length && this.hazards[0].x < tail - 2200)
      this.hazards.shift();
    this.traps = this.traps.filter((t) => (t.ttl -= dt) > 0);
    for (const p of this.players) {
      const s = p.internal;
      p.cooldown = Math.max(0, p.cooldown - dt * (active === "storm" ? 2 : 1));
      for (const k of ["boost", "shield", "slow"] as const)
        p[k] = Math.max(0, p[k] - dt);
      for (const k of [
        "notice",
        "safe",
        "grace",
        "dash",
        "think",
        "wait",
      ] as const)
        s[k] = Math.max(0, s[k] - dt);
      if (!s.notice) p.msg = "";
      if (s.wait > 0) continue;
      if (p.bot && s.think <= 0) {
        s.think = 0.08 + this.random() * 0.1;
        // 机器人和玩家使用相同收件规则，随机反应，可能错过完美窗口。
        if (p.incoming) {
          if (p.incoming.remaining < 1.2 && this.random() < 0.06)
            this.action(p, "catchGift");
        } else if (
          this.ticks >= 7 * 60 &&
          this.ticks < roundTicks - 120 &&
          !s.sentThisRound &&
          !p.giftCooldown &&
          this.random() < 0.008
        ) {
          this.action(p, "sendGift");
        }
        const g = this.ground(p.x);
        if (
          ((g && g.x + g.w - p.x < 70) ||
            this.objects.some(
              (o) => o.type === "spike" && o.x - p.x > 40 && o.x - p.x < 104,
            ) ||
            this.hazards.some((h) => {
              if (
                h.x - p.x < 46 ||
                h.x - p.x > 116 ||
                (h.kind === "weather" && !active)
              )
                return false;
              const kind = hazardKind(h, weather);
              return kind === "sand" || kind === "bolt";
            })) &&
          !p.jumps &&
          this.random() < 0.76
        )
          this.action(p, "jump");
        if (p.jumps === 1 && p.vy < 0 && !g && p.y < 55) this.action(p, "jump");
        if (p.item && this.random() < 0.09) this.action(p, "use");
        if (
          (this.party.canChase(p) && this.random() < 0.16) ||
          (lead - p.x > 240 && this.random() < 0.07)
        )
          this.action(p, "dash");
      }
      const gap = lead - p.x;
      const base = (p.bot ? 224 : 260) + Math.min(66, lead / 650);
      const catchup = Math.min(165, Math.max(0, gap - 100) * 0.24);
      const speedScale = s.dash
        ? 1.95
        : p.slow
          ? 0.42
          : p.boost
            ? 1.47
            : p.spring
              ? 1.35
              : 1;
      p.speed =
        (base + catchup) *
        speedScale *
        (p.ink && !s.dash ? 0.88 : 1) *
        windSpeed(p, active);
      const oldX = p.x;
      p.x += p.speed * dt;
      // 只累计实际跑动，排除入场坐标和救援位移。
      s.partialMeter += (p.speed * dt) / 10;
      const meters = Math.floor(s.partialMeter);
      p.score += meters;
      s.partialMeter -= meters;
      const oldY = p.y;
      const wasDiving = p.diving;
      p.vy -=
        (this.party.lunar ? 1080 : 1550) *
        (s.floating ? 0.7 : 1) *
        (p.diving ? 1 : weatherGravity(active)) *
        dt;
      p.y += p.vy * dt;
      if (
        (this.party.lunar || s.floating || p.spring || active === "typhoon") &&
        p.y > 300
      ) {
        p.y = 300;
        p.vy = 0;
      }
      const g = this.ground(p.x);
      if (g && p.vy <= 0 && oldY >= g.y && p.y <= g.y) {
        if (
          p.diving &&
          s.diveY - g.y >= 65 &&
          p.x <= g.x + 100 &&
          s.lastDiveRoof !== g.x
        ) {
          s.lastDiveRoof = g.x;
          p.score += 12;
          p.cooldown = Math.max(0, p.cooldown - 1);
          say(p, "精准俯冲 +12");
        }
        p.diving = false;
        if (s.floating) {
          p.balloon = 0;
          s.floating = false;
        }
        p.y = g.y;
        p.vy = 0;
        p.jumps = 0;
        s.grace = 0.1;
      } else if (!s.grace && !p.jumps) p.jumps = 1;
      if (p.y < -220) {
        p.combo = 0;
        p.diving = false;
        p.balloon = 0;
        s.floating = false;
        s.crossing = null;
        // 落坑后由最近的前方平台接住，短暂停顿
        const landing = g ?? this.platforms.find((v) => v.x > p.x)!;
        p.x = Math.max(p.x, landing.x + 12);
        p.y = landing.y;
        p.jumps = p.vy = p.speed = 0;
        s.wait = 0.56;
        s.safe = 1.5;
        say(p, "救援中…");
        continue;
      }
      for (const prop of s.seen) if (prop.x < p.x - 2000) s.seen.delete(prop);
      this.encounter(p, weather, wasDiving);
      for (const o of this.objects) {
        if (o.x > p.x + (p.vacuum ? vacuumRadius : 54)) break;
        // 在尖刺中心测高度，完全离开碰撞范围后才兑现奖励。
        if (
          o.type === "spike" &&
          oldX < o.x &&
          p.x >= o.x &&
          !s.dash &&
          !s.seen.has(o) &&
          p.y > o.y + 32 &&
          p.y <= o.y + 92
        )
          s.crossing = o;
        this.collect(p, o);
      }
      if (s.crossing && p.x > s.crossing.x + 35) {
        s.crossing = null;
        p.perfect++;
        if (p.sentGifts) p.giftCooldown = Math.max(0, p.giftCooldown - 1);
        p.combo++;
        const points = this.round % 3 === 0 ? 40 : 20;
        p.score += points;
        if (p.combo % 3 === 0) {
          p.boost = Math.max(p.boost, 1.6);
          say(p, `${p.combo} 连击加速！`);
        } else say(p, `精准飞跃 +${points}`);
      }
      for (const t of this.traps) {
        if (
          t.ttl > 0 &&
          t.owner !== p.id &&
          Math.abs(t.x - p.x) < 39 &&
          p.y <= t.y + 20 &&
          p.y + 46 >= t.y
        ) {
          hit(p, 1.7, "踩中陷阱！");
          t.ttl = 0;
        }
      }
    }
    this.players.sort((a, b) => b.x - a.x);
    this.party.tick(this);
    if (++this.ticks === roundTicks) this.finishRound();
  }

  snapshot(p?: Runner, watcher?: object) {
    const x = p?.x ?? this.players[0]!.x;
    const weather = this.weather.at(this.ticks);
    return {
      id: p?.id ?? null,
      weather,
      hazards: this.hazards.flatMap((h) => {
        if (Math.abs(h.x - x) > 2000) return [];
        const kind = hazardKind(h, weather);
        return kind
          ? [
              {
                x: h.x,
                y: h.y,
                kind,
                warning: h.kind === "weather" && weather.phase === "warning",
              },
            ]
          : [];
      }),
      party: this.party.snapshot(),
      myVote: this.party.choice(p ?? watcher),
      round: this.round,
      remaining: (roundTicks - this.ticks) / 60,
      winners: this.winners,
      players: this.players.map(({ internal, ...v }) => ({
        ...v,
        dash: internal.dash,
      })),
      platforms: this.platforms.filter(
        (g) => g.x + g.w > x - 1800 && g.x < x + 2200,
      ),
      objects: [
        ...this.party.items.filter(
          (o) => Math.abs(o.x - x) < 2000 && !p?.internal.seen.has(o),
        ),
        ...this.objects.filter(
          (o) => Math.abs(o.x - x) < 2000 && !p?.internal.seen.has(o),
        ),
        ...this.traps.filter((t) => t.ttl > 0),
      ].sort((a, b) => a.x - b.x),
    };
  }
}

if (import.meta.main) {
  const { WebSocketServer, WebSocket } = await import("ws");
  const race = new Race();
  const port = Number(process.env.PORT || 3210);
  const addresses = Object.entries(networkInterfaces())
    .flatMap(([name, list]) =>
      (list ?? [])
        .filter((ip) => ip.family === "IPv4" && !ip.internal)
        .map((ip) => ({
          url: "http://" + ip.address + ":" + port,
          virtual:
            /virtual|vmware|docker|vpn|tailscale|wsl/i.test(name) ||
            /^(0a:00:27|08:00:27|00:15:5d|00:50:56)/i.test(ip.mac) ||
            ip.address.startsWith("169.254."),
        })),
    )
    .sort((a, b) => Number(a.virtual) - Number(b.virtual));
  const lan = addresses[0]?.url || "http://localhost:" + port;
  const types: Record<string, string> = {
    ".js": "text/javascript",
    ".css": "text/css",
    ".html": "text/html",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".woff2": "font/woff2",
    ".ico": "image/x-icon",
  };
  const server = createServer((req, res) => {
    const path = req.url?.split("?")[0] || "/";
    const file = path === "/" ? "/index.html" : path;
    const mime = types[extname(file)];
    if (!mime || !/^\/(?:[\w-]+\/)*[\w.-]+$/.test(file)) {
      res.writeHead(404).end();
      return;
    }
    readFile(new URL("./dist" + file, import.meta.url))
      .then((data) => res.writeHead(200, { "Content-Type": mime }).end(data))
      .catch(() => res.writeHead(404).end());
  });
  const sockets = new WebSocketServer({ server, maxPayload: 1024 });
  const clients = new Map<Socket, Runner | undefined>();
  const alive = new Set<Socket>();
  const instantActions = new Set([
    "jump",
    "dive",
    "dash",
    "use",
    "catchGift",
    "sendGift",
    "cycleGift",
  ]);
  sockets.on("connection", (ws, req) => {
    req.socket?.setNoDelay?.(true);
    if (
      req.headers.origin &&
      req.headers.origin !== "http://" + req.headers.host
    ) {
      ws.close();
      return;
    }
    clients.set(ws, undefined);
    alive.add(ws);
    ws.on("pong", () => alive.add(ws));
    ws.on("error", () => ws.terminate());
    ws.on("close", () => {
      const p = clients.get(ws);
      if (p) race.leave(p);
      else race.party.forget(ws, race.ticks);
      clients.delete(ws);
      alive.delete(ws);
    });
    ws.on("message", (data) => {
      try {
        const { type, name, color, cosmetic, prank, target } = JSON.parse(
          data.toString(),
        );
        const p = clients.get(ws);
        if (type === "join" && !p && typeof name === "string") {
          race.party.forget(ws, race.ticks);
          clients.set(ws, race.join(name, color, cosmetic, prank));
        } else if (p && type === "leave") {
          race.leave(p);
          clients.set(ws, undefined);
        } else if (p) {
          race.action(p, type, target);
          if (
            instantActions.has(type) &&
            ws.readyState === WebSocket.OPEN &&
            ws.bufferedAmount < 16000
          ) {
            ws.send(JSON.stringify({ ...race.snapshot(p, ws), lan }));
          }
        } else race.party.audience(ws, type, race);
      } catch {
        ws.close(1007);
      }
    });
  });
  setInterval(() => {
    for (const ws of clients.keys()) {
      if (!alive.delete(ws)) ws.terminate();
      else ws.ping();
    }
  }, 10000);
  let last = performance.now();
  let ticks = 0;
  setInterval(() => {
    const now = performance.now();
    last = Math.max(last, now - 200);
    while (now - last >= 1000 * dt) {
      last += 1000 * dt;
      race.tick();
      if (++ticks % 3 === 0) {
        for (const [ws, p] of clients)
          if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 16000)
            ws.send(JSON.stringify({ ...race.snapshot(p, ws), lan }));
      }
    }
  }, 8);
  server.listen(port, "0.0.0.0", () => {
    console.log("本机 http://localhost:" + port);
    for (const ip of addresses) console.log("局域网 " + ip.url);
  });
}
