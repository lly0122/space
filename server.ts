import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { extname } from "node:path";
import type { WebSocket as Socket } from "ws";

type Item = "boost" | "ice" | "shield" | "trap";
type Prop = { x: number; y: number; type: "coin" | "box" | "spike" | "trap" };
type Platform = { x: number; y: number; w: number };
type Runner = ReturnType<typeof runner>;
const items: Item[] = ["boost", "ice", "shield", "trap"];
const labels = { boost: "加速", ice: "冰冻", shield: "护盾", trap: "陷阱" };
const dt = 1 / 60;
function runner(id: string, name: string, color: number, bot = false) {
  return {
    id,
    name,
    color,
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
    msg: "",
    coins: 0,
    internal: {
      seen: new Set<Prop>(),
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
    p.slow = duration;
    p.boost = 0;
    say(p, msg);
  }
}

export class Race {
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
    this.players[0]!.x = 90;
    this.players[1]!.x = -85;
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
      if (n % 3 !== 0)
        this.objects.push({ x: x + Math.round(w / 2), y, type: "spike" });
      if (n % 2 === 1)
        this.objects.push({ x: x + w - 100, y: y + 24, type: "box" });
      else
        for (let i = 0; i < 3; i++)
          this.objects.push({
            x: x + Math.round(w / 2) + (i - 1) * 53,
            y: y + (n % 3 === 0 ? 10 : 80),
            type: "coin",
          });
    }
  }

  ground(x: number) {
    return this.platforms.find((g) => x >= g.x && x <= g.x + g.w);
  }

  join(name: string, color: number) {
    const id = String(this.nextId++);
    const p = runner(
      id,
      name
        .replace(/[\p{Cc}\p{Cf}]/gu, "")
        .trim()
        .slice(0, 12) || "玩家" + id,
      Number.isInteger(color) && color >= 0 && color <= 5 ? color : 0,
    );
    const leader = this.players.find((v) => !v.bot);
    if (leader) {
      p.x = Math.max(-190, leader.x - 85 - this.random() * 95);
      p.y = this.ground(p.x)?.y ?? 110;
      if (!this.ground(p.x)) p.vy = 220;
    }
    p.internal.safe = 2;
    this.players.push(p);
    this.players.sort((a, b) => b.x - a.x);
    return p;
  }

  leave(p: Runner) {
    this.players = this.players.filter((q) => q !== p);
    if (this.players.length === 2) {
      const next = this.nextId;
      Object.assign(this, new Race(this.random));
      this.nextId = next;
    }
  }

  action(p: Runner, type: string) {
    const s = p.internal;
    if (s.wait > 0) return;
    if (type === "jump" && p.jumps < 2) {
      p.vy = p.jumps === 0 ? 615 : 550;
      p.jumps++;
      s.grace = 0;
    }
    if (type === "dash" && p.cooldown <= 0) {
      p.cooldown = 5;
      s.dash = 0.55;
      p.slow = 0;
      say(p, "冲刺！");
    }
    if (type !== "use" || !p.item) return;
    switch (p.item) {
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
        const target = this.players[Math.max(0, this.players.indexOf(p) - 1)]!;
        const victim = target === p ? this.players[1]! : target;
        hit(victim, 1.8, "冰冻减速！");
        say(p, "冰冻 → " + victim.name);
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
    if (s.seen.has(o) || Math.abs(o.x - p.x) > (o.type === "coin" ? 28 : 35))
      return;
    if (
      p.y + 46 < o.y ||
      p.y > o.y + { coin: 24, spike: 32, box: 38, trap: 20 }[o.type]
    )
      return;
    if (o.type === "box") {
      if (p.item) return;
      p.item = items[Math.floor(this.random() * 4)]!;
      say(p, "获得" + labels[p.item]);
    } else if (o.type === "coin") {
      if (++p.coins % 5 === 0) {
        p.boost = Math.max(p.boost, 0.8);
        say(p, "金币加速！");
      }
    } else hit(p, 1.25, "撞到尖刺！");
    s.seen.add(o);
  }

  tick() {
    if (this.players.length === 2) return;
    const lead = this.players[0]!.x;
    const tail = this.players.at(-1)!.x;
    this.extend(lead + 2400);
    while (this.platforms[0]!.x + this.platforms[0]!.w < tail - 2200)
      this.platforms.shift();
    while (this.objects.length && this.objects[0]!.x < tail - 2200)
      this.objects.shift();
    this.traps = this.traps.filter((t) => (t.ttl -= dt) > 0);
    for (const p of this.players) {
      const s = p.internal;
      for (const k of ["boost", "shield", "slow", "cooldown"] as const)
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
        const g = this.ground(p.x);
        if (
          ((g && g.x + g.w - p.x < 70) ||
            this.objects.some(
              (o) => o.type === "spike" && o.x - p.x > 40 && o.x - p.x < 104,
            )) &&
          !p.jumps &&
          this.random() < 0.76
        )
          this.action(p, "jump");
        if (p.jumps === 1 && p.vy < 0 && !g && p.y < 55) this.action(p, "jump");
        if (p.item && this.random() < 0.09) this.action(p, "use");
        if (lead - p.x > 240 && this.random() < 0.07) this.action(p, "dash");
      }
      const gap = lead - p.x;
      const base = (p.bot ? 224 : 260) + Math.min(66, lead / 650);
      const catchup = Math.min(165, Math.max(0, gap - 100) * 0.24);
      p.speed =
        (base + catchup) * (s.dash ? 1.95 : p.slow ? 0.42 : p.boost ? 1.47 : 1);
      p.x += p.speed * dt;
      const oldY = p.y;
      p.vy -= 1550 * dt;
      p.y += p.vy * dt;
      const g = this.ground(p.x);
      if (g && p.vy <= 0 && oldY >= g.y && p.y <= g.y) {
        p.y = g.y;
        p.vy = 0;
        p.jumps = 0;
        s.grace = 0.1;
      } else if (!s.grace && !p.jumps) p.jumps = 1;
      if (p.y < -220) {
        // 落坑后由最近的前方平台接住，短暂停顿
        const landing = g ?? this.platforms.find((v) => v.x > p.x)!;
        p.x = Math.max(p.x, landing.x + 12);
        p.y = landing.y;
        p.jumps = p.vy = p.speed = 0;
        s.wait = 0.56;
        s.safe = 1.5;
        say(p, "救援中…");
      }
      for (const prop of s.seen) if (prop.x < p.x - 2000) s.seen.delete(prop);
      for (const o of this.objects) {
        if (o.x > p.x + 45) break;
        this.collect(p, o);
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
  }

  snapshot(p?: Runner) {
    const x = p?.x ?? this.players[0]!.x;
    return {
      id: p?.id ?? null,
      players: this.players.map(({ internal, ...v }) => ({
        ...v,
        dash: internal.dash,
      })),
      platforms: this.platforms.filter(
        (g) => g.x + g.w > x - 1800 && g.x < x + 2200,
      ),
      objects: [
        ...this.objects.filter(
          (o) => Math.abs(o.x - x) < 2000 && !p?.internal.seen.has(o),
        ),
        ...this.traps.filter((t) => t.ttl > 0),
      ],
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
  sockets.on("connection", (ws, req) => {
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
      clients.delete(ws);
      alive.delete(ws);
    });
    ws.on("message", (data) => {
      try {
        const { type, name, color } = JSON.parse(data.toString());
        const p = clients.get(ws);
        if (type === "join" && !p && typeof name === "string")
          clients.set(ws, race.join(name, color));
        else if (p && type === "leave") {
          race.leave(p);
          clients.set(ws, undefined);
        } else if (p) race.action(p, type);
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
            ws.send(JSON.stringify({ ...race.snapshot(p), lan }));
      }
    }
  }, 8);
  server.listen(port, "0.0.0.0", () => {
    console.log("本机 http://localhost:" + port);
    for (const ip of addresses) console.log("局域网 " + ip.url);
  });
}
