import type { C } from "./art";

type FestivalKind = "fish" | "dragon" | "moon";
type FestivalProp = "fish" | "rice" | "moon" | "heart";
const ink = "#302045";
const cream = "#fff4be";
const coral = "#ff6d7e";
const amber = "#ffac48";
const jade = "#61ddba";
const lavender = "#bdc8ff";
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function rect(c: C, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}

function shape(c: C, color: string, ...points: number[]) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fill();
}

function sparkle(c: C, color: string, x: number, y: number, size: number) {
  rect(c, color, x - size, y, size * 2 + 1, 1);
  rect(c, color, x, y - size, 1, size * 2 + 1);
}

function wrap(n: number, size: number) {
  return ((n % size) + size) % size;
}

// 金鱼王以身体重心为原点，鱼鳍分两层摆动，尾鳍轮廓随游动展开。
function koi(c: C, x: number, y: number, scale: number, t: number) {
  const tail = Math.round(Math.sin(t * 5.7) * 2);
  const fin = Math.round(Math.sin(t * 7.1));
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(scale, scale);
  const p = (color: string, ...points: number[]) => shape(c, color, ...points);
  const r = (color: string, left: number, top: number, w: number, h: number) =>
    rect(c, color, left, top, w, h);
  // 尾鳍外轮廓、底色和几道金色鳍条。
  p(
    ink,
    -8,
    -2,
    -14,
    -6,
    -22,
    -8 + tail,
    -23,
    -5 + tail,
    -18,
    0,
    -24,
    5 - tail,
    -23,
    8 - tail,
    -17,
    7 - tail,
    -8,
    4,
  );
  p(
    "#ef5974",
    -9,
    -1,
    -15,
    -5,
    -22,
    -7 + tail,
    -21,
    -4 + tail,
    -16,
    0,
    -22,
    5 - tail,
    -22,
    7 - tail,
    -16,
    6 - tail,
    -9,
    3,
  );
  p(
    amber,
    -9,
    1,
    -16,
    -2,
    -20,
    -5 + tail,
    -15,
    -3,
    -11,
    -1,
    -15,
    4,
    -21,
    6 - tail,
    -16,
    3,
    -13,
    1,
  );
  p("#ef5974", -6, 4, 3, 6, 1, 12 + fin, -5, 13 + fin, -7, 9);
  p(
    ink,
    -7,
    -5,
    -8,
    -9,
    -5,
    -10,
    -2,
    -11,
    4,
    -8,
    9,
    -8,
    14,
    -5,
    16,
    -2,
    16,
    5,
    12,
    8,
    8,
    10,
    -2,
    10,
    -8,
    7,
    -11,
    3,
    -11,
    -2,
  );
  p(
    "#ff7a48",
    -6,
    -4,
    -7,
    -8,
    -3,
    -9,
    4,
    -7,
    9,
    -7,
    13,
    -4,
    15,
    -2,
    15,
    4,
    11,
    8,
    7,
    9,
    -1,
    9,
    -7,
    6,
    -10,
    2,
    -10,
    -1,
  );
  p(
    amber,
    -9,
    0,
    -5,
    -4,
    -4,
    -7,
    2,
    -6,
    7,
    -6,
    13,
    -3,
    14,
    0,
    13,
    4,
    7,
    6,
    0,
    5,
    -6,
    4,
  );
  p("#ffdf84", -6, 3, -1, 5, 7, 6, 13, 3, 14, 4, 10, 7, 6, 8, 0, 8, -4, 7);
  p("#ffca69", -7, -6, -4, -8, 2, -7, 5, -6, -1, -5, -5, -4);
  p("#d65074", -2, 2, 2, 2, 5, 4 + fin, 3, 8 + fin, -1, 8 + fin, -3, 6);
  p("#ffb85d", -2, 3, 2, 3, 4, 5 + fin, 2, 7 + fin, -1, 7 + fin, -2, 5);
  r("#ffcc6b", -6, -1, 1, 2);
  r("#ffcc6b", -3, -2, 1, 1);
  r("#ffcc6b", -3, 1, 1, 1);
  r("#ffcc6b", 0, -1, 1, 1);
  r("#feea9f", 3, -3, 1, 1);
  r(cream, 7, -4, 5, 5);
  r(ink, 9, -3, 2, 3);
  r("#fff", 10, -3, 1, 1);
  r(coral, 7, 2, 4, 2);
  r("#d24570", 13, 1, 2, 1);
  r("#fff2aa", 12, 2, 1, 1);
  // 王冠上的宝石与两股向后飘动的绸带。
  p(
    "#ae376e",
    3,
    -7,
    -2,
    -10,
    -8,
    -10 + fin,
    -13,
    -12 + tail,
    -20,
    -11 + tail,
    -17,
    -15 + tail,
    -11,
    -15 + tail,
    -6,
    -12 + fin,
    0,
    -13,
    5,
    -10,
  );
  p(
    coral,
    3,
    -8,
    -3,
    -11,
    -8,
    -11 + fin,
    -13,
    -14 + tail,
    -18,
    -12 + tail,
    -17,
    -14 + tail,
    -12,
    -14 + tail,
    -6,
    -11 + fin,
    0,
    -12,
    4,
    -10,
  );
  p(
    ink,
    3,
    -7,
    1,
    -16,
    3,
    -17,
    6,
    -14,
    8,
    -18,
    10,
    -18,
    11,
    -14,
    15,
    -16,
    16,
    -14,
    13,
    -7,
  );
  p(
    "#ffc132",
    4,
    -8,
    2,
    -15,
    3,
    -16,
    6,
    -12,
    9,
    -17,
    10,
    -16,
    10,
    -12,
    14,
    -15,
    15,
    -14,
    12,
    -8,
  );
  r(cream, 5, -10, 8, 1);
  r(coral, 8, -13, 2, 3);
  r("#fff", 8, -13, 1, 1);
  c.restore();
}

function lantern(c: C, x: number, y: number, size: number, t: number) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(size, size);
  const sway = Math.round(Math.sin(t * 2.5 + x) * 1.1);
  rect(c, "#ffe9a52b", -8, 3, 17, 14);
  rect(c, "#ffd36746", -6, 5, 13, 10);
  rect(c, "#c45879", sway, 0, 1, 4);
  rect(c, "#863d64", -4 + sway, 4, 9, 10);
  rect(c, "#863d64", -5 + sway, 6, 11, 6);
  rect(c, "#ff6b61", -4 + sway, 5, 9, 8);
  rect(c, "#ef5267", -3 + sway, 6, 7, 6);
  rect(c, "#ffc06b", -2 + sway, 5, 1, 8);
  rect(c, "#ffa75a", 2 + sway, 5, 1, 8);
  rect(c, "#ffe993", -2 + sway, 3, 5, 2);
  rect(c, "#ffd27b", -2 + sway, 13, 5, 1);
  rect(c, "#ffcc70", sway, 14, 1, 4);
  c.restore();
}

function nightMarket(
  c: C,
  w: number,
  h: number,
  cam: number,
  t: number,
  lobby: boolean,
) {
  if (!lobby) rect(c, "#95234a26", 0, 0, w, h);
  // 彩旗沿透视错开的大弧线延伸，灯光始终留在赛道上方。
  for (let i = 0; i < 2; i++) {
    const width = Math.round((i === 0 ? 0.34 : 0.27) * w);
    const start = i === 0 ? -12 : w - width;
    const line = (u: number) =>
      h * (0.16 + Math.sin(Math.PI * u) * (i === 0 ? 0.1 : 0.08));
    const step = Math.max(8, Math.floor(width / 17));
    for (let dx = 0; dx <= width; dx += 3)
      rect(c, "#ffe8b588", start + dx, line(dx / width), 3, 1);
    for (let dx = 4, index = i; dx < width - 4; dx += step, index++) {
      const x = Math.round(start + dx);
      const y = Math.round(line(dx / width));
      const swing = Math.round(Math.sin(t * 3.3 + index * 0.8) * 1.5);
      if (index % 4 === 1) lantern(c, x, y - 2, lobby ? 1.2 : 1, t);
      else
        shape(
          c,
          [jade, "#ff7993", "#ffd478"][index % 3],
          x - 2,
          y + 1,
          x + 5,
          y + 1,
          x + 1 + swing,
          y + 6,
        );
    }
  }
  if (lobby) {
    const side = w / h > 1.14;
    const x = w * (side ? 0.18 : 0.24);
    const y = h * (side ? 0.41 : 0.235) + Math.round(Math.sin(t * 1.6) * 6);
    const scale = Math.max(1.1, Math.min(w / (side ? 164 : 94), h / 110));
    c.globalAlpha = 0.5;
    for (let i = 0; i < 3; i++) {
      const radius = scale * (10 + i * 6);
      c.strokeStyle = i % 2 === 0 ? "#ffdc8e" : "#faab9d";
      c.lineWidth = 1;
      c.beginPath();
      c.ellipse(x - 9, y + 3, radius * 1.25, radius, 0, 0.28, 3.6);
      c.stroke();
    }
    c.globalAlpha = 1;
    koi(c, x, y, scale, t);
    for (let i = 0; i < 8; i++) {
      const a = i * 2.399;
      const radius = scale * (19 + (i % 3) * 7);
      sparkle(
        c,
        i % 3 === 0 ? jade : cream,
        x + Math.cos(a) * radius,
        y + Math.sin(a) * radius * 0.65,
        i % 2 ? 1 : 2,
      );
    }
    return;
  }
  // 远处的小金鱼只保留淡色剪影，以便辨认赛道上真正可拾取的金鱼王。
  c.globalAlpha = 0.28;
  for (let i = 0; i < 4; i++) {
    const x = wrap((i * (w + 140)) / 4 - cam * 0.18 + t * 15, w + 140) - 70;
    const y = h * (0.33 + (i % 3) * 0.075) + Math.sin(t * 2 + i) * 5;
    const tail = Math.round(Math.sin(t * 7 + i) * 3);
    shape(
      c,
      "#ffdbc7",
      x - 5,
      y,
      x - 13,
      y - 5 + tail,
      x - 12,
      y + 5 - tail,
      x - 5,
      y + 1,
      x + 2,
      y + 4,
      x + 8,
      y + 2,
      x + 9,
      y - 1,
      x + 6,
      y - 4,
      x + 1,
      y - 5,
    );
  }
  c.globalAlpha = 1;
}

function feastDragon(
  c: C,
  w: number,
  h: number,
  t: number,
  progress: number,
  celebrating: boolean,
) {
  rect(c, "#114e552e", 0, 0, w, h);
  const scale = Math.max(0.95, Math.min(w / 390, h / 240));
  const x = w * 0.715;
  const y = h * 0.345 + Math.round(Math.sin(t * 2.5) * 3);
  const belly = Math.max(0, Math.min(1, progress));
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(scale, scale);
  c.globalAlpha = 0.8;
  const p = (color: string, ...points: number[]) => shape(c, color, ...points);
  const r = (color: string, left: number, top: number, w: number, h: number) =>
    rect(c, color, left, top, w, h);
  const bodyY = (i: number) =>
    Math.round(Math.sin(t * 2.6 + i * 0.51) * (11 + i * 0.8)) + i;
  const tail = bodyY(14);
  p(
    "#51395b",
    -143,
    tail,
    -160,
    tail - 9,
    -170,
    tail - 5,
    -163,
    tail - 4,
    -171,
    tail + 7,
    -162,
    tail + 7,
    -143,
    tail + 3,
  );
  p(
    "#fdc779",
    -143,
    tail,
    -158,
    tail - 6,
    -165,
    tail - 5,
    -158,
    tail - 3,
    -165,
    tail + 5,
    -160,
    tail + 5,
    -143,
    tail + 2,
  );
  for (let i = 14; i >= 0; i--) {
    const bodyX = -14 - i * 10;
    const bodyTop = bodyY(i);
    const half = Math.round(11 - i / 2.7 + belly * (i < 9 ? 4 : 0));
    p(
      "#294857",
      bodyX - 9,
      bodyTop,
      bodyX - 7,
      bodyTop - half + 1,
      bodyX + 6,
      bodyTop - half,
      bodyX + 9,
      bodyTop,
      bodyX + 7,
      bodyTop + half,
      bodyX - 7,
      bodyTop + half,
    );
    r("#2c8b77", bodyX - 8, bodyTop - half + 3, 16, half * 2 - 5);
    r(
      i % 2 === 0 ? "#79f3b3" : "#96e594",
      bodyX - 5,
      bodyTop - half + 2,
      12,
      half,
    );
    r("#ffe59c", bodyX - 6, bodyTop + 1, 12, Math.max(2, half - 3));
    r("#cfab6b", bodyX + 3, bodyTop + 2, 3, Math.max(1, half - 3));
    p(
      "#528a74",
      bodyX - 6,
      bodyTop - half + 2,
      bodyX - 4,
      bodyTop - half - 4,
      bodyX + 3,
      bodyTop - half + 1,
    );
    if (i === 2 || i === 7) {
      const swing = Math.round(Math.sin(t * 5.6 + i) * 3);
      p(
        "#134c55",
        bodyX,
        bodyTop + 4,
        bodyX + 7,
        bodyTop + 6,
        bodyX + 6,
        bodyTop + 15,
        bodyX + 13,
        bodyTop + 17 + swing,
        bodyX + 11,
        bodyTop + 22 + swing,
        bodyX + 2,
        bodyTop + 18,
        bodyX - 1,
        bodyTop + 11,
      );
      p(
        jade,
        bodyX + 1,
        bodyTop + 6,
        bodyX + 5,
        bodyTop + 7,
        bodyX + 4,
        bodyTop + 16,
        bodyX + 12,
        bodyTop + 18 + swing,
        bodyX + 10,
        bodyTop + 20 + swing,
        bodyX + 3,
        bodyTop + 17,
      );
      r(cream, bodyX + 10, bodyTop + 19 + swing, 2, 2);
    }
  }
  c.globalAlpha = 1;
  // 头部的角、鬃毛、猫眼和会随进度抬起的下颚。
  p(
    ink,
    -19,
    -11,
    -16,
    -18,
    -19,
    -27,
    -15,
    -27,
    -9,
    -23,
    -9,
    -32,
    -4,
    -33,
    -7,
    -23,
    -2,
    -16,
    -1,
    -8,
  );
  p(
    "#ffcf79",
    -17,
    -12,
    -14,
    -18,
    -17,
    -25,
    -15,
    -25,
    -8,
    -20,
    -7,
    -31,
    -5,
    -31,
    -7,
    -22,
    -3,
    -16,
    -3,
    -9,
  );
  p(
    "#742e62",
    -5,
    -12,
    1,
    -17,
    1,
    -24,
    5,
    -21,
    6,
    -17,
    8,
    -22,
    12,
    -21,
    10,
    -14,
    16,
    -12,
    18,
    -15,
    20,
    -12,
    19,
    -8,
  );
  p(
    "#fa7c74",
    -4,
    -12,
    2,
    -16,
    3,
    -22,
    5,
    -18,
    6,
    -15,
    9,
    -20,
    11,
    -20,
    9,
    -13,
    16,
    -10,
    18,
    -13,
    19,
    -10,
    17,
    -8,
  );
  p(
    "#214857",
    -21,
    -10,
    -14,
    -16,
    0,
    -16,
    8,
    -12,
    9,
    -7,
    23,
    -8,
    27,
    -4,
    27,
    3,
    22,
    5,
    15,
    5,
    10,
    12,
    0,
    15,
    -10,
    14,
    -18,
    8,
    -22,
    0,
  );
  p(
    jade,
    -20,
    -9,
    -13,
    -15,
    0,
    -15,
    7,
    -11,
    8,
    -6,
    22,
    -7,
    26,
    -4,
    26,
    2,
    21,
    4,
    14,
    4,
    8,
    11,
    0,
    12,
    -10,
    12,
    -17,
    7,
    -21,
    0,
  );
  p(
    "#51a783",
    -20,
    -1,
    -16,
    1,
    -10,
    5,
    0,
    8,
    14,
    4,
    9,
    10,
    0,
    13,
    -10,
    12,
    -17,
    7,
  );
  p(
    "#ffe2a6",
    5,
    2,
    13,
    2,
    20,
    1,
    24,
    1,
    25,
    3,
    19,
    5,
    11,
    5,
    8,
    9,
    0,
    12,
    -6,
    10,
  );
  r(cream, -1, -11, 7, 7);
  if (Math.sin(t * 2.1) < -0.98) r(ink, 0, -8, 5, 1);
  else {
    r(ink, 2, -10, 3, 5);
    r("#fff", 3, -10, 1, 1);
  }
  r("#fb9293", -6, -4, 6, 2);
  r("#bb5368", 21, -5, 3, 2);
  r("#ffebb2", 20, -6, 2, 1);
  const mouth =
    (celebrating ? 4 : 0) + Math.round(Math.max(0, Math.sin(t * 6)) * 3);
  p("#823e63", 9, 4, 24, 3, 20, 7 + mouth, 11, 9 + mouth, 5, 7);
  p("#f5908e", 11, 7 + mouth, 20, 5 + mouth, 19, 8 + mouth, 11, 9 + mouth);
  p(cream, 12, 4, 16, 4, 14, 7);
  const curl = Math.round(Math.sin(t * 4.3) * 2);
  p(
    "#ffda91",
    11,
    0,
    20,
    2,
    30,
    2 + curl,
    37,
    -2 + curl,
    38,
    -6 + curl,
    39,
    -6 + curl,
    39,
    -1 + curl,
    31,
    4 + curl,
    20,
    4,
    11,
    2,
  );
  p(
    "#ffda91",
    8,
    2,
    2,
    6,
    -5,
    13 + curl,
    -11,
    15 + curl,
    -16,
    12 + curl,
    -16,
    10 + curl,
    -11,
    13 + curl,
    -7,
    12 + curl,
    1,
    5,
    8,
    0,
  );
  if (celebrating)
    for (let i = 0; i < 6; i++) {
      const theta = t + (i * Math.PI) / 3;
      sparkle(
        c,
        i % 2 ? cream : coral,
        Math.cos(theta) * 48,
        Math.sin(theta) * 31,
        2,
      );
    }
  c.restore();
}

let planetRadius = -1;
let planetCache: HTMLCanvasElement | undefined;
function getPlanet(radius: number) {
  if (planetCache && planetRadius === radius) return planetCache;
  planetRadius = radius;
  const ringWidth = radius * 1.92;
  const ringHeight = radius * 0.35;
  const pad = Math.ceil(ringWidth) + 8;
  const el = document.createElement("canvas");
  el.width = pad * 2;
  el.height = pad * 2;
  const sc = el.getContext("2d")!;
  sc.imageSmoothingEnabled = false;
  const cx = pad,
    cy = pad;
  sc.strokeStyle = "#d1c6ffab";
  sc.lineWidth = 1.8;
  sc.beginPath();
  sc.ellipse(cx, cy + 4, ringWidth, ringHeight, -0.29, Math.PI, Math.PI * 2);
  sc.stroke();
  for (let dy = -radius; dy < radius; dy++) {
    const half = Math.floor(Math.sqrt(radius * radius - dy * dy));
    rect(
      sc,
      dy < -radius * 0.41
        ? "#e6dcfc"
        : dy < 0
          ? "#caccfb"
          : dy < radius * 0.59
            ? "#a0abec"
            : "#818bd7",
      cx - half,
      cy + dy,
      2 * half + 1,
      1,
    );
    if (dy % 5 === 0)
      rect(
        sc,
        "#5e70c949",
        cx - Math.floor(half * 0.78),
        cy + dy,
        Math.floor(half * 1.76),
        1,
      );
  }
  sc.strokeStyle = "#f2dfffdf";
  sc.beginPath();
  sc.ellipse(cx, cy + 4, ringWidth, ringHeight, -0.29, 0, Math.PI);
  sc.stroke();
  sc.strokeStyle = "#76a6ec9c";
  sc.beginPath();
  sc.ellipse(cx, cy + 6, ringWidth * 1.05, ringHeight * 1.08, -0.29, 0, Math.PI);
  sc.stroke();
  planetCache = el;
  return el;
}

function moonFestival(c: C, w: number, h: number, cam: number, t: number) {
  rect(c, "#1016518f", 0, 0, w, h);
  const x = Math.round(w * 0.75);
  const y = Math.round(h * 0.39);
  const radius = Math.round(Math.min(w * 0.078, h * 0.12));
  const planet = getPlanet(radius);
  c.drawImage(planet, x - planet.width / 2, y - planet.height / 2);
  for (let i = 0; i < 32; i++) {
    const sx = wrap(i * 67 - cam * 0.03, w);
    const sy = 0.075 * h + wrap(i * 89, Math.floor(h * 0.5));
    if ((i + Math.floor(t * 3)) % 5 === 0) sparkle(c, lavender, sx, sy, 2);
    else rect(c, "#e6d9ffbc", sx, sy, 1, 1);
  }
  for (let i = 0; i < 2; i++) {
    const cycle = wrap(t * 64 + i * 167, w + 290);
    const sx = w - cycle + 45;
    const sy = h * (0.15 + i * 0.135) + cycle * 0.17;
    if (sx < -45 || sy > h * 0.57) continue;
    shape(c, "#a6baff96", sx, sy, sx + 35, sy - 7, sx + 12, sy + 2);
    sparkle(c, "#f3fffd", sx, sy, 2);
  }
  // 月兔与行星相伴，保留清晰的耳朵轮廓。
  const rabbitX = x - Math.round(radius * 0.75);
  const rabbitY = y - radius + Math.round(Math.sin(t * 2) * 2);
  rect(c, "#5b60a7", rabbitX - 6, rabbitY - 9, 16, 12);
  rect(c, "#e9dcff", rabbitX - 5, rabbitY - 8, 14, 11);
  rect(c, "#e9dcff", rabbitX - 4, rabbitY - 19, 4, 13);
  rect(c, "#e9dcff", rabbitX + 3, rabbitY - 21, 4, 15);
  rect(c, "#d19fe7", rabbitX - 3, rabbitY - 17, 2, 8);
  rect(c, "#d19fe7", rabbitX + 4, rabbitY - 19, 2, 10);
  rect(c, "#545085", rabbitX + 1, rabbitY - 4, 2, 2);
  rect(c, "#fa9fc6", rabbitX + 6, rabbitY - 2, 3, 2);
}

export function festival(
  c: C,
  w: number,
  h: number,
  cam: number,
  t: number,
  kind: FestivalKind,
  progress: number,
  celebrating: boolean,
  lobby: boolean,
): void {
  c.save();
  const time = reducedMotion.matches ? 0 : t;
  if (kind === "fish") nightMarket(c, w, h, cam, time, lobby);
  else if (kind === "dragon") feastDragon(c, w, h, time, progress, celebrating);
  else moonFestival(c, w, h, cam, time);
  c.restore();
}

export function festivalProp(
  c: C,
  x: number,
  y: number,
  type: FestivalProp,
  t: number,
): void {
  const time = reducedMotion.matches ? 0 : t;
  if (type === "fish") {
    const center = y - 10 + Math.round(Math.sin(time * 4) * 1.2);
    koi(c, x + 2, center, 0.84, time);
    sparkle(c, cream, x + 13, center - 11, 2);
    return;
  }
  c.save();
  c.translate(Math.round(x), Math.round(y));
  if (type === "rice") {
    shape(
      c,
      ink,
      -9,
      -1,
      -9,
      -5,
      -5,
      -11,
      -2,
      -16,
      2,
      -16,
      6,
      -10,
      9,
      -5,
      9,
      -1,
      7,
      0,
      -7,
      0,
    );
    shape(
      c,
      "#fff4cb",
      -8,
      -2,
      -8,
      -5,
      -4,
      -11,
      -2,
      -15,
      1,
      -15,
      5,
      -10,
      8,
      -5,
      8,
      -2,
      6,
      -1,
      -6,
      -1,
    );
    rect(c, "#d9b68e", -4, -8, 2, 1);
    rect(c, "#ebcaa3", -2, -11, 2, 1);
    rect(c, "#ebcaa3", 3, -6, 2, 1);
    rect(c, "#34554c", -3, -6, 7, 5);
    rect(c, "#599d77", -2, -5, 5, 3);
    rect(c, "#20433b", 2, -4, 1, 2);
    sparkle(c, cream, 7, -12, (Math.floor(time * 3) % 2) + 1);
  } else if (type === "moon") {
    shape(
      c,
      "#30305a",
      -7,
      -3,
      -9,
      -7,
      -9,
      -11,
      -6,
      -15,
      -2,
      -17,
      3,
      -17,
      1,
      -13,
      1,
      -10,
      4,
      -7,
      7,
      -7,
      9,
      -8,
      8,
      -4,
      4,
      0,
      -3,
      0,
    );
    shape(
      c,
      "#b4ddfc",
      -7,
      -6,
      -8,
      -10,
      -5,
      -14,
      -1,
      -16,
      1,
      -16,
      0,
      -13,
      0,
      -9,
      4,
      -6,
      7,
      -6,
      8,
      -7,
      7,
      -4,
      3,
      -1,
      -3,
      -1,
    );
    shape(
      c,
      "#fff6dc",
      -7,
      -7,
      -7,
      -11,
      -4,
      -14,
      0,
      -16,
      -1,
      -12,
      0,
      -8,
      4,
      -4,
      7,
      -5,
      3,
      -3,
      -2,
      -3,
    );
    sparkle(c, "#ecffff", 4, -13, (Math.floor(time * 4) % 2) + 1);
  } else {
    shape(
      c,
      "#8c3b72",
      -9,
      -13,
      -6,
      -16,
      -2,
      -16,
      0,
      -14,
      2,
      -16,
      6,
      -16,
      9,
      -13,
      9,
      -9,
      4,
      -3,
      0,
      0,
      -4,
      -3,
      -9,
      -9,
    );
    shape(
      c,
      "#ff659e",
      -8,
      -13,
      -6,
      -15,
      -2,
      -15,
      0,
      -13,
      2,
      -15,
      6,
      -15,
      8,
      -13,
      8,
      -9,
      4,
      -4,
      0,
      -1,
      -4,
      -4,
      -8,
      -9,
    );
    shape(
      c,
      "#ffa9be",
      -7,
      -13,
      -5,
      -14,
      -2,
      -14,
      -1,
      -12,
      -5,
      -12,
      -6,
      -9,
      -7,
      -10,
    );
    rect(c, "#fff5e6", -6, -13, 2, 2);
    sparkle(c, "#ffebf9", 10, -9, (Math.floor(time * 4) % 2) + 1);
  }
  c.restore();
}

export function carriedFish(
  c: C,
  x: number,
  y: number,
  t: number,
  guard: number,
): void {
  const time = reducedMotion.matches ? 0 : t;
  const fx = Math.round(x - 24);
  const fy = Math.round(y - 14 + Math.sin(time * 6) * 2);
  if (guard > 0) {
    c.strokeStyle = "#fff5b4bf";
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(
      fx,
      fy - 1,
      12,
      -Math.PI / 2,
      Math.PI * 2 * Math.min(1, guard / 1.5) - Math.PI / 2,
    );
    c.stroke();
  }
  koi(c, fx + 2, fy, 0.49, time);
  for (let i = 0; i < 3; i++) {
    const sx = fx - 12 - i * 5;
    sparkle(
      c,
      i === 0 ? cream : "#ffae6d",
      sx,
      fy + Math.sin(time * 12 + i) * 3,
      i === 0 ? 1 : 0,
    );
  }
}
