import type { C } from "./art";

import { flightSeconds, returnWindow, type Prank } from "./parcel";

const ink = "#29203f";
const white = "#fff3d6";
const gold = "#ffdc69";
const pink = "#ff8ba8";
const cyan = "#8ef5f0";
const accents: Record<Prank, string> = {
  ink: "#bd9dfa",
  balloon: "#ff91b0",
  magnet: "#71edec",
  spring: "#ffd47a",
};

const stamps: Record<
  Prank,
  { palette: Record<string, string>; rows: string[] }
> = {
  ink: {
    palette: {
      "#": ink,
      a: "#8654bb",
      b: "#bf8ce4",
      c: "#e3b9fa",
      d: "#5f398f",
      w: white,
      p: pink,
    },
    rows: [
      ".......###.......",
      ".....##ccc##.....",
      "....#ccbcccb#....",
      "...#ccbbbbbbb#...",
      "...#cbbbbbbba#...",
      "..#bbbbbbbbbba#..",
      "..#bwwbabbwwba#..",
      "..#bw#babbw#ba#..",
      "..#baapaddapaa#..",
      "...#add###dda#...",
      "...#aaaadaaaa#...",
      "..#aa#adaa#daa#..",
      "..#aa#ada##daa#..",
      ".#aa#adaad#adaa#.",
      ".#ad##daa##dad#..",
      "..#...###...##...",
      "....p.......c....",
    ],
  },
  balloon: {
    palette: {
      "#": ink,
      a: "#ed6587",
      b: "#ff8fa5",
      c: "#ffd0ca",
      d: "#b94875",
      w: white,
      y: gold,
    },
    rows: [
      "....#####..#.....",
      "...#ccccb##b#....",
      "..#ccbcccbbba#...",
      "..#cbbbbbbbba#...",
      ".#cbbbbbbbbbba#..",
      ".#cbbbbbbbbbaa#..",
      ".#bbb##b##bbaa#..",
      ".#bcbb#b#bcbaa#..",
      "..#bbbbbbbaad#...",
      "..#abbwwwbaad#...",
      "...#adaaaaad#....",
      "....###d####.....",
      "......#b#..y.....",
      ".....#aab#yyy....",
      "...#..###..y.....",
      "....##.#.........",
      "......#..........",
    ],
  },
  magnet: {
    palette: {
      "#": ink,
      r: "#fd6b7b",
      b: "#51c7e8",
      d: "#358abd",
      e: "#b64669",
      w: "#dfeef4",
      z: "#9cb5d4",
      y: gold,
    },
    rows: [
      "..........y......",
      ".........yyy.....",
      "..........y.###..",
      "...........#wwz#.",
      "...######..#www#.",
      "..#rrrrrr##rrz#..",
      ".#rrrrrrrrrrre#..",
      "#rrree###rree#...",
      "#rre##...####....",
      "#rre#............",
      "#bbd#.......#....",
      "#bbd#......#z##..",
      ".#bbd##...#zww#..",
      ".#bbbbd###bbww#..",
      "..#bbbbbbbbdd#...",
      "...##ddddd###....",
      ".....#####.......",
    ],
  },
  spring: {
    palette: {
      "#": ink,
      a: "#c382ea",
      b: "#e2b8fb",
      w: white,
      s: "#9065bd",
      o: "#ed9248",
      y: gold,
      p: pink,
      g: cyan,
    },
    rows: [
      "...##.....##.....",
      "...#b#...#b#.....",
      "..#bp#####pb#....",
      "..#bbbbbbbbbs#...",
      "..#baaaaaaaas#...",
      "..#ba##a##aas#...",
      "..#ba##a##aass#..",
      "..#aawwwwwaass#..",
      "...#ww#wwwws##...",
      "....##aaa##....g.",
      "..##ooyy#..#..ggg",
      ".#oyyooy#.#....g.",
      ".#oyy##.##.......",
      "..####..#####....",
      ".....###gggss#...",
      "....#gggggsss#...",
      ".....########....",
    ],
  },
};

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function block(
  c: C,
  color: string,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), width, height);
}

function sparkle(c: C, color: string, x: number, y: number, radius = 2) {
  block(c, color, x - radius, y, radius * 2 + 1, 1);
  block(c, color, x, y - radius, 1, radius * 2 + 1);
}

function clamp(value: number) {
  return Math.max(0, Math.min(1, value));
}

function polygon(c: C, color: string, points: number[]) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fill();
}

export function stamp(
  c: C,
  kind: Prank,
  x: number,
  y: number,
  s: number,
  t: number,
): void {
  const { rows, palette } = stamps[kind];
  const bob = reducedMotion.matches
    ? 0
    : Math.round(Math.sin(t * 3 + kind.length));
  c.save();
  c.translate(Math.round(x), Math.round(y + bob));
  c.scale(s * 2, s * 2);
  // 合并相邻同色像素，减少选择栏在逐帧绘制时的开销。
  for (const [row, pixels] of rows.entries()) {
    let start = 0;
    while (start < pixels.length) {
      const symbol = pixels[start];
      let end = start + 1;
      while (pixels[end] === symbol) end++;
      if (palette[symbol])
        block(c, palette[symbol], start - 8, row - 8, end - start, 1);
      start = end;
    }
  }
  c.restore();
}

export function parcelFlight(
  c: C,
  kind: Prank,
  x: number,
  y: number,
  t: number,
  remaining: number,
  returned: boolean,
): void {
  if (remaining <= 0) return;
  const position = clamp(remaining / flightSeconds);
  const reflection = !returned && remaining <= returnWindow;
  const motion = reducedMotion.matches ? 0 : t;
  const heading = returned ? -1 : 1;
  const distance = (9 + 92 * position) * heading;
  const height = y - 14 - 28 * Math.sin(Math.PI * position);
  const dx = Math.round(x + distance);
  const dy = Math.round(height);
  const flap = Math.round(Math.sin(motion * 24) * 3);

  c.save();
  const color = returned ? cyan : accents[kind];
  for (let i = 1; i <= 3; i++) {
    c.globalAlpha = 0.81 - i * 0.16;
    block(c, color, dx + (i * 7 + 5) * heading, dy - i * 2, 5 - i, 1);
  }
  c.globalAlpha = 1;
  c.translate(dx, dy);
  const wing = [9, 0, 14, -6 - flap, 19, -7 - flap, 17, -2 - flap, 14, 3, 8, 3];
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    polygon(c, ink, wing);
    polygon(c, white, [
      9,
      1,
      14,
      -5 - flap,
      17,
      -6 - flap,
      15,
      -1 - flap,
      13,
      2,
      9,
      2,
    ]);
    c.restore();
  }
  block(c, ink, -9, -9, 18, 17);
  block(c, "#aa624c", -8, -8, 16, 15);
  block(c, "#df9a62", -7, -7, 14, 9);
  block(c, "#ffd29a", -7, -7, 14, 2);
  block(c, color, -2, -8, 3, 15);
  block(c, white, 2, 0, 5, 4);
  block(c, color, 3, 1, 3, 2);
  if (reflection) {
    const ring = 14 + Math.round(Math.sin(motion * 18) * 1.4);
    c.strokeStyle = gold;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, -1, ring, 0, Math.PI * 2);
    c.stroke();
    sparkle(c, white, -ring, -6, 2);
    sparkle(c, white, ring, 5, 2);
  } else sparkle(c, color, 11 * heading, -11, 2);
  c.restore();
}

const unpackSparks = [
  [-33, -45, "#fff3bc"],
  [-17, -56, "#ffda64"],
  [6, -63, "#ffe9ac"],
  [24, -48, "#ffd658"],
  [41, -35, "#ffb49c"],
  [46, -20, "#feecb4"],
  [19, -20, "#93ede8"],
] as const;

export function unpackBurst(
  c: C,
  x: number,
  y: number,
  remaining: number,
): void {
  if (remaining <= 0) return;
  const progress = 1 - clamp(remaining / 0.75);
  const travel = reducedMotion.matches ? 0.25 : progress;
  const centerX = x + 14;
  const centerY = y - 19;
  c.save();
  c.globalAlpha *= 1 - progress;
  // 邮票沿中线裂成两半，并随开箱星光一起落下。
  for (const side of [-1, 1]) {
    const fragmentX = centerX + side * (4 + travel * 18);
    const fragmentY = centerY - 18 * travel + 29 * travel * travel;
    block(c, "#634258", fragmentX - 3, fragmentY - 3, 6, 7);
    block(c, "#ffce82", fragmentX - 2, fragmentY - 2, 4, 5);
    block(c, white, fragmentX - 2, fragmentY - 2, 4, 1);
    block(c, side === 1 ? pink : cyan, fragmentX - 1, fragmentY, 2, 2);
  }
  for (const [vx, vy, color] of unpackSparks) {
    const sparkX = centerX + 0.15 * vx + vx * travel;
    const sparkY = centerY + vy * travel + 31 * travel * travel;
    sparkle(c, color, sparkX, sparkY, progress < 0.42 ? 2 : 1);
  }
  c.restore();
}

type AuraState = {
  ink: number;
  balloon: number;
  spring: number;
  mirror: number;
  vacuum: number;
};

export function prankAura(
  c: C,
  player: AuraState,
  x: number,
  y: number,
  t: number,
): void {
  if (!(
    player.ink ||
    player.balloon ||
    player.spring ||
    player.mirror ||
    player.vacuum
  ))
    return;
  const time = reducedMotion.matches ? 0 : t;
  c.save();
  if (player.ink) {
    c.globalAlpha = 0.86;
    for (let i = 0; i < 4; i++) {
      const age = (((time * 3 + i * 0.31) % 1) + 1) % 1;
      block(
        c,
        i % 2 ? accents.ink : ink,
        x - 10 - 11 * age,
        y - 16 + i * 3 + 7 * age,
        3,
        3,
      );
    }
    c.globalAlpha = 1;
  }
  if (player.balloon) {
    const top = y - 28 + Math.round(Math.sin(time * 6) * 2);
    const side = x + 15;
    block(c, white, side - 1, top + 2, 1, 8);
    block(c, white, side - 3, top + 10, 2, 1);
    block(c, ink, side - 4, top - 8, 9, 10);
    block(c, "#ec6c96", side - 3, top - 7, 7, 8);
    block(c, "#ffb3bf", side - 3, top - 6, 3, 6);
    block(c, white, side - 2, top - 6, 1, 2);
    block(c, pink, side, top + 1, 2, 2);
  }
  if (player.spring) {
    for (let i = 0; i < 4; i++) {
      const left = (i % 2 === 0 ? -1 : 1) * 4;
      block(c, i % 2 ? gold : "#fff4a8", x + left - 5, y + 2 + i * 2, 10, 1);
    }
    sparkle(c, gold, x - 14, y + 5, 2);
    sparkle(c, white, x + 14, y + 2, 2);
  }
  if (player.mirror || player.vacuum) {
    const mirror = player.mirror > 0;
    const glow = mirror ? cyan : gold;
    for (let i = 0; i < 4; i++) {
      const a = time * (mirror ? 3 : -4) + (i * Math.PI) / 2;
      const radius = mirror ? 17 : 20;
      sparkle(
        c,
        glow,
        x + radius * Math.cos(a),
        y - 9 + radius * 0.72 * Math.sin(a),
      );
    }
    if (mirror) {
      block(c, "#84d9ff", x - 4, y - 28, 8, 2);
      block(c, "#fff", x, y - 30, 2, 4);
    }
  }
  c.restore();
}

const droplets = [
  [0, 0, 24],
  [26, 0, 15],
  [42, 3, 8],
  [52, 12, 4],
  [0, 23, 14],
  [9, 36, 8],
  [4, 48, 5],
  [22, 17, 9],
  [21, 26, 4],
] as const;

export function inkSplash(
  c: C,
  w: number,
  h: number,
  t: number,
  remaining: number,
): void {
  if (remaining <= 0) return;
  const alpha = clamp(remaining / 0.7);
  const impact = reducedMotion.matches
    ? 1
    : 1 + clamp((remaining - 2.6) / 0.4) * 0.18;
  const size = Math.min(h * 0.18, w * 0.11) / 55;
  c.save();
  for (let corner = 0; corner < 4; corner++) {
    const right = corner % 2 !== 0;
    const bottom = corner > 1;
    c.save();
    c.translate(right ? w : 0, bottom ? h : 0);
    c.scale(right ? -1 : 1, bottom ? -1 : 1);
    c.scale(size * impact, size * impact);
    c.globalAlpha = alpha * (bottom ? 0.63 : 0.82);
    for (const [x, y, radius] of droplets) {
      const shift = Math.round(Math.sin(corner * 4 + x) * 3);
      const drift = reducedMotion.matches
        ? 0
        : Math.round(Math.sin(t + corner + y) * 0.7);
      const top = y + shift + drift;
      block(c, ink, x - radius, top - radius * 0.5, radius * 2, radius);
      block(c, ink, x - radius * 0.65, top - radius, radius * 1.3, radius * 2);
      if (radius >= 8)
        block(
          c,
          "#9665bd",
          x + radius * 0.35,
          top - radius * 0.48,
          radius * 0.42,
          2,
        );
    }
    c.restore();
  }
  c.restore();
}
