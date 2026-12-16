import type { Race } from "./server";
import { colors, type C } from "./art";
import { festivalProp } from "./festival";
type Frame = ReturnType<Race["snapshot"]>;
type Player = Frame["players"][number];
type Spark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  born: number;
  life: number;
  screen: boolean;
};
const sparks: Spark[] = [];
const offerings: { x: number; y: number; born: number }[] = [];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
// 普通粒子跟随世界坐标，结算彩带固定在屏幕上方。
export function effects(
  current: Frame,
  previous: Frame | undefined,
  focus: Player | undefined,
) {
  if (!focus || reduced.matches) {
    sparks.length = 0;
    offerings.length = 0;
    return;
  }
  if (!previous) return;
  const born = performance.now() / 1000;
  if (current.round > previous.round) {
    for (let i = 0; i < 82; i++)
      sparks.push({
        x: Math.random(),
        y: -Math.random() * 0.2,
        vx: Math.random() * 54 - 27,
        vy: 30 + Math.random() * 80,
        color: colors[i % 6],
        born,
        life: 1.8,
        screen: true,
      });
  }
  for (const p of current.players) {
    if (Math.abs(p.x - focus.x) > 1550) continue;
    const old = previous.players.find((q) => p.id === q.id);
    if (!old) continue;
    const pickup = p.partyCount > old.partyCount;
    if (pickup && current.party.kind === "dragon")
      offerings.push({ x: p.x / 2, y: p.y / 2 + 18, born });
    const prize =
      p.stormPlays > old.stormPlays ||
      p.stars > old.stars ||
      p.perfect > old.perfect ||
      (current.party.carrier === p.id && previous.party.carrier !== p.id) ||
      (old.diving && !p.diving && p.score - old.score >= 12);
    const hurt = p.slow > old.slow;
    const coin = p.coins > old.coins || pickup;
    const land = p.vy === 0 && old.vy < 0;
    const trail = p.boost || p.dash;
    const count = prize ? 22 : hurt ? 12 : coin || land ? 6 : trail ? 2 : 0;
    for (let i = 0; i < count; i++) {
      const speed = prize ? 140 : 70;
      sparks.push({
        x: p.x / 2 - 5,
        y: p.y / 2 + (land ? 0 : 10),
        vx: (Math.random() - 0.35) * speed,
        vy: Math.random() * speed,
        color: prize
          ? ["#fff4a1", "#fff", "#69ffe2"][i % 3]
          : hurt
            ? "#ff466d"
            : coin
              ? "#ffdb45"
              : land
                ? "#fff6d7"
                : colors[p.color],
        born,
        life: prize ? 0.65 : 0.3,
        screen: false,
      });
    }
  }
}
export function drawEffects(
  c: C,
  w: number,
  h: number,
  base: number,
  cam: number,
  t: number,
) {
  for (let i = offerings.length - 1; i >= 0; i--) {
    const gift = offerings[i],
      f = Math.max(0, (t - gift.born) / 0.55);
    if (f >= 1) {
      offerings.splice(i, 1);
      continue;
    }
    const size = Math.max(0.95, Math.min(w / 390, h / 240));
    const x = (gift.x - cam) * (1 - f) + (w * 0.715 + 15 * size) * f;
    const y =
      (base - gift.y) * (1 - f) +
      (h * 0.345 + 7 * size) * f -
      Math.sin(f * Math.PI) * 38;
    c.save();
    c.translate(x, y);
    c.scale(0.8 - f * 0.45, 0.8 - f * 0.45);
    festivalProp(c, 0, 0, "rice", t);
    c.restore();
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i],
      age = Math.max(0, t - s.born);
    if (age >= s.life) {
      sparks.splice(i, 1);
      continue;
    }
    const x = (s.screen ? s.x * w : s.x - cam) + s.vx * age;
    const y = s.screen
      ? s.y * h + age * s.vy + age * age * 55
      : base - s.y - age * s.vy + age * age * 165;
    c.globalAlpha = 1 - age / s.life;
    c.fillStyle = s.color;
    c.fillRect(
      Math.round(x),
      Math.round(y),
      s.screen ? 4 : 2,
      s.screen ? 3 : 2,
    );
  }
  c.globalAlpha = 1;
}
