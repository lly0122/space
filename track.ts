import { sky, cat, roof, prop, type C } from "./art";
import { festival, festivalProp, carriedFish } from "./festival";
import { adorn } from "./wardrobe";
import { prankAura, parcelFlight, unpackBurst } from "./parcelArt";
import { drawWeather } from "./weatherArt";
import { drawHazard } from "./hazardArt";
import type { Race } from "./server";
type Frame = ReturnType<Race["snapshot"]>;
type Player = Frame["players"][number];
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const hazardTips = {
  bolt: "冲刺 +18",
  sand: "跳过流沙",
  vent: "急坠 +18",
  meteor: "贴地通过",
};
const tipBadges = new Map<string, HTMLCanvasElement>();
function tipBadge(text: string, warning: boolean) {
  const key = (warning ? "w:" : "a:") + text;
  let el = tipBadges.get(key);
  if (!el) {
    el = document.createElement("canvas");
    el.width = 54;
    el.height = 16;
    const sc = el.getContext("2d")!;
    sc.fillStyle = "#241b49";
    sc.fillRect(0, 0, 54, 16);
    sc.fillStyle = warning ? "#ffb260" : "#fff4bd";
    sc.font = "bold 10px Microsoft YaHei, sans-serif";
    sc.textAlign = "center";
    sc.fillText(text, 27, 12, 52);
    tipBadges.set(key, el);
  }
  return el;
}

export function scenery(
  c: C,
  frame: Frame,
  base: number,
  cam: number,
  t: number,
  feast: boolean,
  showLandings: boolean,
  dt: number,
) {
  const { width: w, height: h } = c.canvas;
  const { party } = frame;
  sky(c, w, h, cam, t);
  // 保留原有每 500 米变换街区的昼夜色调。
  const zone = Math.max(0, Math.floor((cam + w * 0.28) / 2500)) % 3;
  if (zone) {
    c.fillStyle = zone === 1 ? "#07126767" : "#00798252";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#e3fff99a";
    const hgt = zone === 1 ? 3 : 1;
    for (let i = 0; i < 52; i++) {
      const x = (((i * 53 - cam * 0.34 - t * 12) % w) + w) % w;
      c.fillRect(Math.round(x), Math.round((i * 137 + t * 28) % h), 1, hgt);
    }
  }
  festival(
    c,
    w,
    h,
    cam,
    t,
    party.kind,
    party.target ? party.fed / party.target : 0,
    feast,
    false,
  );
  const clock = 30 - frame.remaining + dt;
  drawWeather(c, w, h, cam, clock, frame.weather);
  for (const p of frame.platforms) {
    const x = p.x / 2 - cam,
      y = base - p.y / 2;
    if (x > w || x + p.w / 2 < 0) continue;
    roof(c, x, y, p.w / 2 + 1, h);
    if (showLandings && x > -50 && x < w) {
      c.fillStyle = "#4af2cf";
      c.fillRect(Math.round(x), Math.round(y), 50, 3);
      c.fillStyle = "#162043";
      for (let j = 0; j < 3; j++)
        c.fillRect(
          Math.round(x) + 20 + j * 2,
          Math.round(y) + 4 + j * 2,
          11 - j * 4,
          2,
        );
    }
  }
  // 靠近或重叠时，障碍与唯一的金鱼王都要看得清。
  const fish = frame.objects.find((o) => o.type === "fish");
  for (const o of frame.objects) {
    const x = o.x / 2 - cam,
      y = base - o.y / 2;
    if (x < -55 || x > w + 55 || o.type === "fish") continue;
    if (o.type === "rice" || o.type === "moon" || o.type === "heart")
      festivalProp(c, x, y, o.type, t);
    else prop(c, x, y, o.type, t);
  }
  if (fish) festivalProp(c, fish.x / 2 - cam, base - fish.y / 2, "fish", t);
  for (const trap of frame.hazards) {
    const x = Math.round(trap.x / 2 - cam),
      y = Math.round(base - trap.y / 2);
    if (x < -40 || x > w + 40) continue;
    drawHazard(c, trap.kind, x, y, clock, trap.warning);
    if (x < w * 0.21 || x > w - 24) continue;
    c.drawImage(
      tipBadge(trap.warning ? "即将启动" : hazardTips[trap.kind], trap.warning),
      x - 27,
      y + 10,
    );
  }
}

export function runnerSprite(
  c: C,
  frame: Frame,
  p: Player,
  x: number,
  y: number,
  t: number,
) {
  if (!reduce.matches && (p.boost || p.dash || p.diving)) {
    c.fillStyle = p.diving ? "#57ffe1" : "#fff198";
    for (let i = 0; i < 4; i++) {
      if (p.diving)
        c.fillRect(
          Math.round(x - 7 + i * 4),
          Math.round(y - 25 - (i % 2) * 9),
          1,
          11,
        );
      else
        c.fillRect(
          Math.round(x - 16 - i * 4),
          Math.round(y - i * 4 - 2),
          12,
          1,
        );
    }
  }
  if (p.shield || p.slow || p.dash) {
    c.beginPath();
    c.arc(x, y - 10, 17, 0, Math.PI * 2);
    c.fillStyle = p.slow ? "#5adfff88" : "#fff7a460";
    c.fill();
    c.strokeStyle = p.slow ? "cyan" : "#fff498";
    c.stroke();
  }
  cat(c, x, y, p.color, 1, p.vy ? 1 : Math.floor(t * 10) % 2);
  adorn(c, x, y, 1, p.cosmetic);
  prankAura(c, p, x, y, t);
  if (p.burst > 0) unpackBurst(c, x, y, p.burst);
  if (p.incoming)
    parcelFlight(
      c,
      p.incoming.kind,
      x,
      y,
      t,
      p.incoming.remaining,
      p.incoming.returned,
    );
  if (p.id === frame.party.carrier) carriedFish(c, x, y, t, frame.party.guard);
}
