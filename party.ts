import type { Platform, Race, Runner } from "./server.ts";

export type Kind = "fish" | "dragon" | "moon";
export type PartyObject = {
  x: number;
  y: number;
  type: "fish" | "rice" | "moon" | "heart";
};
const themes: Kind[] = ["fish", "dragon", "moon"];
const hz = 60;
const activeFrom = 3 * hz,
  activeTo = 27 * hz;
const lockAt = 28 * hz;

function reward(p: Runner, points: number) {
  p.score += points;
  p.partyPoints += points;
}

function notice(p: Runner, text: string) {
  p.msg = text;
  p.internal.notice = 1.1;
}

// 世界、投票和物品生命周期均按服务端模拟帧推进，客户端只提交按键。
export class Party {
  kind: Kind = "fish";
  active = false;
  items: PartyObject[] = [];
  private carrier: Runner | null = null;
  private droppedBy: string | null = null;
  private guarded = 0;
  private held = 0;
  private loose = 0;
  private fed = 0;
  private target = 9;
  private feasts = 0;
  private applause = 0;
  private message = "";
  private noticeTime = 0;
  private audienceSet = new Set<object>();
  private ballots = new Map<object, number>();
  private tallies = [0, 0];
  private generated = new WeakSet<Platform>();
  private chains = new Map<Runner, { last: number; streak: number }>();

  get lunar() {
    return this.active && this.kind === "moon";
  }
  canChase(p: Runner) {
    return (
      this.carrier &&
      this.carrier !== p &&
      this.guarded < 10 &&
      this.carrier.x - p.x >= 0 &&
      this.carrier.x - p.x < 152 &&
      Math.abs(this.carrier.y - p.y) < 80
    );
  }
  private get choices() {
    const start = themes.indexOf(this.kind);
    return [themes[(start + 1) % 3], themes[(start + 2) % 3]];
  }
  private get next() {
    return this.choices[this.tallies[1] > this.tallies[0] ? 1 : 0];
  }

  snapshot() {
    return {
      kind: this.kind,
      active: this.active,
      choices: this.choices,
      votes: [...this.tallies],
      next: this.next,
      carrier: this.carrier?.id ?? null,
      guard: this.guarded / hz,
      fed: this.fed,
      target: this.target,
      feasts: this.feasts,
      cheer: this.applause / hz,
      announcement: this.message,
    };
  }

  choice(key?: object) {
    return key ? (this.ballots.get(key) ?? -1) : -1;
  }

  vote(key: object, type: "vote0" | "vote1", ticks: number) {
    if (ticks < 18 * hz || ticks >= lockAt) return;
    const last = this.choice(key),
      index = type === "vote0" ? 0 : 1;
    if (last === index) return;
    if (last !== -1) this.tallies[last]--;
    this.tallies[index]++;
    this.ballots.set(key, index);
  }

  forget(key: object, ticks: number) {
    this.audienceSet.delete(key);
    const last = this.choice(key);
    // 倒数两秒已锁定，不因离场而推翻决议。
    if (last !== -1 && ticks < lockAt) this.tallies[last]--;
    this.ballots.delete(key);
    if (this.carrier === key) this.drop();
    for (const runner of this.chains.keys())
      if (runner === key) this.chains.delete(runner);
  }

  audience(viewer: object, type: string, race: Race) {
    if (type === "unwatch") {
      this.forget(viewer, race.ticks);
      return;
    }
    if (race.players.length <= 2) return;
    if (type === "watch") {
      this.audienceSet.add(viewer);
      return;
    }
    if (!this.audienceSet.has(viewer)) return;
    if (type === "vote0" || type === "vote1")
      this.vote(viewer, type, race.ticks);
    if (type !== "cheer" || this.applause) return;
    this.applause = 8 * hz;
    this.announce("观众助威 · 红心雨！");
    // 掉队者也能接到欢呼。位置相近的选手共用同一波，独立拾取。
    let front = Infinity;
    for (const p of race.players) {
      if (front - p.x < 450) continue;
      front = p.x;
      const roof = race.platforms.find((g) => g.x + g.w - 100 >= p.x + 480);
      if (!roof) continue;
      const x = Math.max(roof.x + 75, p.x + 240);
      for (let i = 0; i < 5; i++)
        this.items.push({
          type: "heart",
          x: x + i * 58,
          y: roof.y + [18, 70, 112, 70, 18][i],
        });
    }
  }

  private announce(message: string) {
    this.message = message;
    this.noticeTime = 96;
  }

  private resetTheme() {
    this.active = false;
    this.carrier = null;
    this.droppedBy = null;
    this.guarded = this.held = this.loose = 0;
    this.items = this.items.filter((o) => o.type === "heart");
    this.chains.clear();
    this.generated = new WeakSet();
  }

  nextRound() {
    this.resetTheme();
    this.kind = this.next;
    this.tallies = [0, 0];
    this.ballots.clear();
    this.fed = this.feasts = 0;
    this.message = "";
    this.noticeTime = 0;
  }

  private placeFish(race: Race, former?: Runner) {
    // 失手先让附近的人有机会接鱼。无人接住时再把它移回队伍前方。
    this.droppedBy = former?.id ?? null;
    const target = former ? former.x + 70 : race.players[0].x + 330;
    const roof = race.platforms.find((g) => g.x + g.w > target + 50)!;
    const origin = Math.max(target, roof.x + 55);
    // 避开箱子和尖刺，以免鱼身盖住危险物。
    const x =
      [0, 65, -65, 125, -125]
        .map((d) => origin + d)
        .find(
          (pos) =>
            pos >= roof.x + 45 &&
            pos <= roof.x + roof.w - 45 &&
            pos >= (former?.x ?? target - 145) &&
            !race.objects.some(
              (o) => Math.abs(o.x - pos) < 66 && o.y <= roof.y + 68,
            ),
        ) ?? origin;
    this.items = this.items.filter((o) => o.type !== "fish");
    this.items.push({
      type: "fish",
      x,
      y: roof.y + 22,
    });
    this.loose = 0;
  }
  private drop() {
    this.carrier = null;
    this.guarded = this.held = 0;
    this.announce("金鱼溜走了！");
  }

  private takeFish(p: Runner) {
    this.announce(p.name + (this.carrier ? " 抢走金鱼！" : " 拿到金鱼！"));
    this.items = this.items.filter((o) => o.type !== "fish");
    this.carrier = p;
    this.guarded = 90;
    this.held = 0;
    this.loose = 0;
  }

  private chase(race: Race) {
    const owner = this.carrier;
    if (owner) {
      if (owner.internal.wait > 0 || owner.internal.struck) {
        this.drop();
        this.placeFish(race, owner);
        return;
      }
      if (++this.held === hz) {
        owner.partyCount++;
        reward(owner, 12);
        this.held = 0;
      }
      if (this.guarded > 0) this.guarded--;
      if (!this.guarded) {
        const thief = race.players.find(
          (p) =>
            p !== owner &&
            p.internal.dash > 0 &&
            Math.abs(p.x - owner.x) <= 80 &&
            Math.abs(p.y - owner.y) <= 80,
        );
        if (thief) this.takeFish(thief);
      }
      return;
    }
    const fish = this.items.find((o) => o.type === "fish");
    if (
      !fish ||
      ++this.loose > 3 * hz ||
      race.players.at(-1)!.x > fish.x + 55
    ) {
      this.placeFish(race);
      return;
    }
    const found = race.players.find(
      (p) =>
        (p.id !== this.droppedBy || this.loose > 45) &&
        !p.internal.wait &&
        !p.internal.struck &&
        Math.abs(p.x - fish.x) <= 51 &&
        p.y + 46 >= fish.y &&
        p.y <= fish.y + 48,
    );
    if (found) this.takeFish(found);
  }

  private scatter(roof: Platform) {
    if (this.generated.has(roof)) return;
    this.generated.add(roof);
    const { x, y, w } = roof;
    if (this.kind === "dragon") {
      for (let i = 0; i < 3; i++)
        this.items.push({
          type: "rice",
          x: x + w * (0.24 + i * 0.26),
          y: y + [14, 130, 16][i],
        });
    } else if (this.kind === "moon") {
      // 中间穿过两层轨道，不要求一轮内拿齐所有月亮。
      const height = Math.min(248, y + 204);
      for (let i = 0; i < 5; i++) {
        const px = x + w * 0.25 + i * 54;
        this.items.push({
          type: "moon",
          x: px,
          y: height + [0, 15, 21, 15, 0][i],
        });
        this.items.push({
          type: "moon",
          x: px,
          y: y + 40 + [0, 9, 16, 9, 0][i],
        });
      }
    }
  }

  private collect(p: Runner, o: PartyObject, race: Race) {
    if (o.type === "fish" || p.internal.seen.has(o)) return;
    if (Math.abs(p.x - o.x) > 32 || p.y + 46 < o.y || p.y > o.y + 32) return;
    p.internal.seen.add(o);
    if (o.type === "heart") {
      reward(p, 10);
      return;
    }
    p.partyCount++;
    if (o.type === "rice") {
      reward(p, 8);
      if (++this.fed >= this.target) {
        this.feasts++;
        this.fed = 0;
        this.target = race.players.length * 3;
        this.announce("飞龙开饭！全员 +30");
        for (const q of race.players) {
          reward(q, 30);
          q.slow = 0;
          q.boost = Math.max(q.boost, 1);
        }
      }
    } else {
      const chain = this.chains.get(p);
      const streak =
        chain && race.ticks - chain.last <= 120 ? chain.streak + 1 : 1;
      this.chains.set(p, { last: race.ticks, streak });
      reward(p, 6);
      if (streak % 5 === 0) {
        reward(p, 25);
        notice(p, "月亮 " + streak + " 连 +25");
      }
    }
  }

  tick(race: Race) {
    if (this.applause) this.applause--;
    if (this.noticeTime && !--this.noticeTime) this.message = "";
    if (this.active && this.kind === "fish") this.chase(race);
    for (const p of race.players) {
      if (!p.internal.wait)
        for (const o of this.items) this.collect(p, o, race);
      p.internal.struck = false;
    }
    const elapsed = race.ticks + 1;
    if (elapsed === activeTo) this.resetTheme();
    if (elapsed === activeFrom) {
      this.active = true;
      if (this.kind === "fish") this.placeFish(race);
      if (this.kind === "dragon") this.target = race.players.length * 3;
    }
    if (this.active && this.kind !== "fish") {
      for (const roof of race.platforms) this.scatter(roof);
    }
    const cutoff = race.players.at(-1)!.x - 120;
    this.items = this.items.filter((o) => o.x > cutoff);
  }
}
