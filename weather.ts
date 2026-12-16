import type { Runner } from "./server.ts";

export const skies = [
  "gale",
  "sand",
  "storm",
  "blizzard",
  "typhoon",
  "meteor",
] as const;
export type WeatherKind = (typeof skies)[number];
export const hazards = ["bolt", "sand", "vent", "meteor"] as const;
export type HazardKind = (typeof hazards)[number];
export type WeatherFrame = {
  kind: WeatherKind;
  phase: "clear" | "warning" | "active";
  remaining: number;
  duration: number;
};
export type Hazard = { x: number; y: number; kind: HazardKind | "weather" };

const hz = 60;
const notice = 2.5 * hz;
const span = 8 * hz;
const stormTrap: Record<WeatherKind, HazardKind> = {
  gale: "vent",
  sand: "sand",
  storm: "bolt",
  blizzard: "bolt",
  typhoon: "vent",
  meteor: "meteor",
};

// 每六场天气洗一次牌。抽取、时机和赛道陷阱只在服务端决定。
export class Weather {
  private deck: WeatherKind[] = [];
  private events: { kind: WeatherKind; start: number }[] = [];
  constructor(random: () => number) {
    this.nextRound(random);
  }
  nextRound(random: () => number) {
    let last = this.events.at(-1)?.kind;
    this.events = [3, 16].map((seconds) => {
      if (!this.deck.length) this.deck = [...skies];
      let index = Math.floor(random() * this.deck.length);
      if (this.deck[index] === last) index = (index + 1) % this.deck.length;
      const kind = this.deck.splice(index, 1)[0];
      last = kind;
      return { kind, start: seconds * hz + Math.floor(random() * hz) };
    });
  }
  at(tick: number): WeatherFrame {
    let end = 0;
    for (const { kind, start } of this.events) {
      if (tick < start)
        return {
          kind,
          phase: "clear",
          remaining: (start - tick) / hz,
          duration: (start - end) / hz,
        };
      const onset = start + notice;
      if (tick < onset)
        return {
          kind,
          phase: "warning",
          remaining: (onset - tick) / hz,
          duration: notice / hz,
        };
      end = onset + span;
      if (tick < end)
        return {
          kind,
          phase: "active",
          remaining: (end - tick) / hz,
          duration: span / hz,
        };
    }
    return {
      kind: this.events[1].kind,
      phase: "clear",
      remaining: (30 * hz - tick) / hz,
      duration: (30 * hz - end) / hz,
    };
  }
}

// 固定陷阱和天气陷阱共用坐标。不要修改已广播的物体，回放也要保留旧天气。
export function hazardKind(
  trap: Hazard,
  weather: WeatherFrame,
): HazardKind | null {
  if (trap.kind !== "weather") return trap.kind;
  return weather.phase === "clear" ? null : stormTrap[weather.kind];
}

export function windSpeed(p: Runner, kind: WeatherKind | undefined) {
  if (!kind || p.internal.dash) return 1;
  const air = p.jumps > 0 || p.vy !== 0;
  switch (kind) {
    case "gale":
      return p.diving ? 0.84 : air ? 1.3 : 1.16;
    case "sand":
      return air ? 1.08 : 0.84;
    case "storm":
      return 0.94;
    case "blizzard":
      return air ? 1 : 1.18;
    case "typhoon":
      return air ? 1.12 : 0.9;
    case "meteor":
      return air ? 1 : 1.13;
  }
}

export function weatherGravity(kind: WeatherKind | undefined) {
  return kind === "typhoon" ? 0.62 : kind === "meteor" ? 1.3 : 1;
}

export function touchesHazard(p: Runner, h: Hazard, kind: HazardKind) {
  const dx = Math.abs(h.x - p.x),
    y = p.y - h.y;
  if (kind === "meteor") return dx <= 30 && y + 46 >= 80 && y <= 140;
  if (kind === "sand") return dx <= 44 && y + 46 >= 0 && y <= 16;
  return dx <= 36 && y + 46 >= 0 && y <= (kind === "bolt" ? 32 : 20);
}
