import type { C } from "./art";
import type { WeatherFrame, WeatherKind } from "./weather";

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const ink = "#26213e";
const pearl = "#fff8e6";
const styles = {
  gale: { sky: "#2a6376", light: "#beffe2", mid: "#6dd8b3", shade: "#39828b" },
  sand: { sky: "#964e24", light: "#ffe3a2", mid: "#f2a84f", shade: "#9b503a" },
  storm: { sky: "#242951", light: "#ffe982", mid: "#7aaff6", shade: "#485891" },
  blizzard: {
    sky: "#406596",
    light: "#ecfdff",
    mid: "#9be8fa",
    shade: "#718dd5",
  },
  typhoon: {
    sky: "#303047",
    light: "#ece1ff",
    mid: "#b79bdc",
    shade: "#655488",
  },
  meteor: {
    sky: "#341d4f",
    light: "#ffe39b",
    mid: "#ff955f",
    shade: "#b44e86",
  },
} satisfies Record<WeatherKind, Record<string, string>>;

// 15×12 像素图放大两倍，和游戏里的道具图标使用同样的硬边。
const icons: Record<WeatherKind, string[]> = {
  gale: [
    "..........##...",
    ".........#ll#..",
    "..#######l#l#..",
    ".#llllllllll#..",
    "..#######mmm##.",
    "......##llllll#",
    "..####ll####m##",
    ".#llllll#...##.",
    "..#######......",
    "...##...###....",
    "..#lm#.#mm#....",
    "...##...###....",
  ],
  sand: [
    "....####.......",
    "...#lllm##.....",
    "..#lmmmmm###...",
    ".#lmmmmmmmm##..",
    "#smmssmmmsmm##.",
    ".###sssssssss#.",
    "...##########..",
    ".##...####.....",
    "#ll###llll#....",
    ".###..####...##",
    ".....##...###m#",
    "....#ms###m###.",
  ],
  storm: [
    "......####.....",
    ".....#mmms##...",
    "..###mmmsmss#..",
    ".#mmmssmsssss#.",
    ".#sssssllsssss#",
    "..####llw#####.",
    "..m.#llw#..m...",
    ".m..#lwwll#m...",
    "....###wl#.m...",
    "......#l#..m...",
    ".....#l#.......",
    ".....##........",
  ],
  blizzard: [
    "......###......",
    "..#...#l#...#..",
    ".#l####l####l#.",
    "..#llmmlmmll#..",
    "...##mlwlm##...",
    ".###mwlwlwm###.",
    "#llllwwwwwllll#",
    ".###mwlwlwm###.",
    "...##mlwlm##...",
    "..#llmmlmmll#..",
    ".#l####l####l#.",
    "..#...###...#..",
  ],
  typhoon: [
    "..###########..",
    ".#lllllllllll#.",
    "#lmmssssssssll#",
    ".#lllllllllll#.",
    "..###mmmmllll#.",
    "...#llllllm##..",
    "....###mllll#..",
    ".....#llllm#...",
    "......##ll#....",
    ".......#m#.....",
    "......#m#......",
    "......##.......",
  ],
  meteor: [
    "............#..",
    "...........#m#.",
    ".........##m#..",
    ".......##llm#..",
    "......#lmsm#.#.",
    "....##llms#....",
    "..##wwlmm#.....",
    ".#lwwwll#...#..",
    "#lwwllm#.......",
    "#lwmms#.....#..",
    ".#lms#.........",
    "..###..........",
  ],
};

function rect(c: C, x: number, y: number, w: number, h: number) {
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function weatherIcon(c: C, kind: WeatherKind, x: number, y: number) {
  const { light, mid, shade } = styles[kind];
  const palette: Record<string, string> = {
    "#": ink,
    l: light,
    m: mid,
    s: shade,
    w: pearl,
  };
  c.save();
  icons[kind].forEach((row, line) => {
    for (let col = 0; col < row.length; col++) {
      const color = palette[row[col]];
      if (!color) continue;
      c.fillStyle = color;
      rect(c, x - 15 + col * 2, y - 12 + line * 2, 2, 2);
    }
  });
  c.restore();
}

function wrap(value: number, size: number) {
  return ((value % size) + size) % size;
}

function seed(index: number) {
  return wrap(Math.sin(index * 71.37 + 0.82) * 13957.4, 1);
}

// 各画面使用同一套粒子种子，绘制时只计算位置，不创建对象。
const particles = Array.from({ length: 84 }, (_, i) => ({
  x: seed(i * 3),
  y: seed(i * 3 + 1),
  depth: seed(i * 3 + 2),
}));

function cloudShelf(
  c: C,
  w: number,
  y: number,
  size: number,
  offset: number,
  upper: string,
  lower: string,
) {
  const width = w + size * 4;
  for (let i = 0; i < 7; i++) {
    const x = wrap((i * width) / 7 + offset, width) - size * 2;
    const top = y + size * (seed(i + 64) - 0.5);
    c.fillStyle = lower;
    rect(c, x, top + size * 0.36, size * 2.04, size * 0.3);
    c.fillStyle = upper;
    rect(c, x + size * 0.15, top, size * 1.53, size * 0.48);
    rect(c, x - size * 0.12, top + size * 0.24, size * 2.08, size * 0.24);
  }
}

function wind(
  c: C,
  w: number,
  h: number,
  t: number,
  cam: number,
  sandy: boolean,
  strength: number,
) {
  const direction = sandy ? -1 : 1;
  const { light, mid, shade } = styles[sandy ? "sand" : "gale"];
  if (sandy) {
    c.globalAlpha = strength * 0.17;
    cloudShelf(c, w, h * 0.42, h * 0.19, -t * 17 - cam * 0.1, mid, shade);
    cloudShelf(c, w, h * 0.52, h * 0.16, -t * 28 - cam * 0.18, light, mid);
  }
  c.globalAlpha = strength * (sandy ? 0.55 : 0.7);
  for (let i = 0; i < (reduceMotion.matches ? 20 : 48); i++) {
    const { x, y, depth } = particles[i];
    const rx =
      wrap(
        x * (w + 140) + t * (55 + depth * 140) * direction - cam * 0.18,
        w + 140,
      ) - 70;
    const ry = h * (0.08 + y * 0.61) + Math.sin(t * 2 + i) * 8;
    if (i % 5 === 0 && !sandy) {
      // 双拼色叶片和尾梗，让顺风方向清晰可见。
      c.fillStyle = mid;
      rect(c, rx, ry, 7, 2);
      rect(c, rx + 3, ry - 2, 4, 2);
      c.fillStyle = light;
      rect(c, rx - 2, ry + 1, 7, 1);
    } else {
      c.fillStyle = depth < 0.55 ? mid : light;
      const len = sandy ? 2 + depth * 18 : 8 + depth * 42;
      rect(c, rx, ry, len, depth < 0.8 ? 1 : 2);
      if (!sandy && i % 3 === 0) rect(c, rx + len - 4, ry - 1, 10, 1);
    }
  }
}

function storm(
  c: C,
  w: number,
  h: number,
  t: number,
  cam: number,
  strength: number,
) {
  const { light, mid, shade } = styles.storm;
  c.globalAlpha = strength * 0.46;
  cloudShelf(c, w, h * 0.1, h * 0.19, -t * 7 - cam * 0.14, shade, "#2b3056");
  c.globalAlpha = strength * 0.52;
  c.fillStyle = mid;
  for (let i = 0; i < (reduceMotion.matches ? 24 : particles.length); i++) {
    const { x, y, depth } = particles[i];
    const ry = wrap(y * h + t * (95 + depth * 126), h * 0.8) - 14;
    const rx = wrap(x * (w + 22) - ry * 0.34 - cam * 0.16, w + 22);
    for (let n = 0; n < 3; n++) rect(c, rx - n, ry + n * 3, 1, 3);
  }

  // 闪电只出现在远处云层下，轮廓淡入淡出，天空没有整屏闪光。
  if (reduceMotion.matches) return;
  const phase = wrap(t + 1.1, 3.8) / 3.8;
  const glow = Math.max(0, 1 - Math.abs(phase - 0.54) / 0.11);
  if (!glow) return;
  const x = w * (0.28 + seed(Math.floor((t + 1.1) / 3.8) + 96) * 0.53);
  const y = h * 0.2;
  c.lineJoin = "bevel";
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x - w * 0.024, h * 0.29);
  c.lineTo(x + w * 0.014, h * 0.31);
  c.lineTo(x - w * 0.016, h * 0.46);
  c.moveTo(x - w * 0.003, h * 0.37);
  c.lineTo(x + w * 0.03, h * 0.39);
  c.lineTo(x + w * 0.023, h * 0.47);
  c.globalAlpha = strength * glow * 0.4;
  c.strokeStyle = mid;
  c.lineWidth = 7;
  c.stroke();
  c.globalAlpha = strength * glow * 0.82;
  c.strokeStyle = light;
  c.lineWidth = 2;
  c.stroke();
}

function blizzard(
  c: C,
  w: number,
  h: number,
  t: number,
  cam: number,
  strength: number,
) {
  const { light, mid, shade } = styles.blizzard;
  c.globalAlpha = strength * 0.17;
  cloudShelf(c, w, h * 0.55, h * 0.22, -t * 13 - cam * 0.1, mid, shade);
  c.globalAlpha = strength * 0.76;
  const count = reduceMotion.matches ? 27 : 72;
  for (const wantLight of [false, true]) {
    c.fillStyle = wantLight ? light : mid;
    for (let i = 0; i < count; i++) {
      const { x, y, depth } = particles[i];
      if ((depth > 0.4) !== wantLight) continue;
      const rx = wrap(
        x * w - t * (18 + depth * 58) - cam * 0.13 + Math.sin(t * 1.6 + i) * 14,
        w,
      );
      const ry = wrap(y * h + t * (13 + depth * 25), h * 0.76);
      if (depth < 0.81) {
        rect(c, rx, ry, wantLight ? 2 : 1, wantLight ? 2 : 1);
      } else {
        rect(c, rx - 2, ry, 5, 1);
        rect(c, rx, ry - 2, 1, 5);
      }
    }
  }
}

function typhoon(
  c: C,
  w: number,
  h: number,
  t: number,
  cam: number,
  strength: number,
) {
  const { light, mid, shade } = styles.typhoon;
  const x = w * 0.71 + Math.sin(t * 0.5) * w * 0.057;
  const top = h * 0.12;
  const height = h * 0.54;
  const radius = Math.min(w * 0.165, height * 0.55);
  c.globalAlpha = strength * 0.34;
  cloudShelf(
    c,
    w,
    top - h * 0.025,
    h * 0.22,
    -t * 10 - cam * 0.11,
    shade,
    "#413759",
  );
  for (let i = 0; i < 28; i++) {
    const row = i / 28;
    const width = (1 - row) ** 1.65 * radius * 2 + 9;
    const center =
      x - radius * 0.4 * row + Math.sin(row * 5 + t * 1.4) * radius * 0.21;
    const y = top + row * height;
    c.globalAlpha = strength * (0.18 + (1 - row) * 0.28);
    c.fillStyle = shade;
    rect(c, center - width / 2, y, width, height / 28 + 1);
    const band = (1 + Math.sin(row * 29 - t * 6.2)) / 2;
    c.globalAlpha = strength * (0.09 + band * 0.38);
    c.fillStyle = i % 4 < 2 ? mid : light;
    rect(
      c,
      center - width * 0.45 + band * width * 0.28,
      y,
      width * 0.66,
      height / 35,
    );
  }
  // 遥远的漏斗主景配上较小的卷尘，真实危险另由赛道标记显示。
  c.globalAlpha = strength * 0.45;
  c.fillStyle = light;
  for (let i = 0; i < 18; i++) {
    const { x: angle, y, depth } = particles[i];
    const rx =
      x +
      Math.sin(angle * Math.PI * 2 + t * (1 + depth)) * radius * (0.5 + depth);
    rect(c, rx, top + y * height, 2 + depth * 5, 1 + depth);
  }
}

function meteors(
  c: C,
  w: number,
  h: number,
  t: number,
  cam: number,
  strength: number,
) {
  const { light, mid, shade } = styles.meteor;
  const band = Math.min(w * 0.27, h * 0.44);
  const fixed = reduceMotion.matches;
  for (let i = 0; i < (fixed ? 4 : 10); i++) {
    const { x, y, depth } = particles[i + 36];
    const stage = fixed
      ? 0.26 + depth * 0.42
      : wrap(t * (0.38 + depth * 0.12) + y, 1);
    const fade = Math.min(1, stage * 9, (1 - stage) * 7);
    const rx =
      wrap(x * (w + band) + band * (1 - stage) - cam * 0.06, w + band) -
      band * 0.42;
    const ry = h * (0.04 + depth * 0.29 + stage * 0.25);
    const len = 15 + depth * 44;
    for (let n = 8; n >= 0; n--) {
      const step = (len * n) / 8;
      c.globalAlpha = strength * fade * (1 - n / 10);
      c.fillStyle = n < 2 ? light : n < 5 ? mid : shade;
      rect(c, rx + step, ry - step * 0.65, len / 8 + 2, n < 3 ? 3 : 2);
    }
    c.globalAlpha = strength * fade * 0.85;
    c.fillStyle = light;
    rect(c, rx - 3, ry + 1, 7, 3);
    rect(c, rx - 1, ry - 1, 3, 7);
  }
}

export function drawWeather(
  c: C,
  w: number,
  h: number,
  cam: number,
  t: number,
  weather: WeatherFrame,
) {
  if (weather.phase === "clear") return;
  const { kind, phase, duration, remaining } = weather;
  const elapsed = Math.max(0, duration - remaining);
  const strength =
    phase === "warning"
      ? 0.08 + Math.min(1, elapsed / Math.max(0.1, duration)) * 0.27
      : Math.min(1, 0.35 + elapsed * 1.3) *
        Math.min(1, Math.max(0, remaining) * 1.7);
  const time = reduceMotion.matches ? 2.25 : t;
  const offset = reduceMotion.matches ? 0 : cam;

  c.save();
  c.globalAlpha = strength * (kind === "gale" ? 0.27 : 0.49);
  c.fillStyle = styles[kind].sky;
  c.fillRect(0, 0, w, h);
  switch (kind) {
    case "gale":
    case "sand":
      wind(c, w, h, time, offset, kind === "sand", strength);
      break;
    case "storm":
      storm(c, w, h, time, offset, strength);
      break;
    case "blizzard":
      blizzard(c, w, h, time, offset, strength);
      break;
    case "typhoon":
      typhoon(c, w, h, time, offset, strength);
      break;
    case "meteor":
      meteors(c, w, h, time, offset, strength);
      break;
  }
  c.restore();
}
