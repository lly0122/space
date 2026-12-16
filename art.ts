export const colors = [
  "#ff9d38",
  "#59daeb",
  "#fc84bc",
  "#ae93ff",
  "#80df81",
  "#e9ebff",
];
const ink = "#24193f";
export type C = CanvasRenderingContext2D;
function painter(c: C) {
  return (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
}
export function cat(
  c: C,
  x: number,
  y: number,
  n: number,
  s: number,
  f = 0,
  face = false,
) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(s, s);
  const a = colors[n],
    r = painter(c),
    white = "#fff6df",
    red = ["#ff374e", "#ff6151", "#7349cd", "#ffcc36", "#fb6440", "#4772ff"][n];
  function block(x: number, y: number, w: number, h: number, col: string) {
    r(x - 1, y - 1, w + 2, h + 2, ink);
    r(x, y, w, h, col);
  }
  if (!face) {
    block(-11, -6, 5, 3, a);
    block(-13, -8 - f, 3, 5, a);
    r(-13, -8 - f, 3, 2, white);
    block(-8, -7, 13, 6, a);
    r(-1, -5, 6, 4, white);
    block(-8 - f * 2, -2 - f, 4, 2, white);
    block(2 + f * 2, -2 - f, 4, 2, white);
    block(-11, -10, 6, 2, red);
    r(-16, -11 + f, 6, 3, ink);
    r(-15, -10 + f, 5, 1, red);
  }
  const rows = [
    "##..........##",
    "#a#........#a#",
    "#pa########ap#",
    "#paaaoaooaaap#",
    "#aaaaaaaaaaaa#",
    "#aaaaaaaaaaaa#",
    "#aaaaa#aa#aaa#",
    "#aaaaa#aa#aaa#",
    "#aaappawwwapp#",
    "#aaawww#wwwww#",
    ".#awwwwwwwww#.",
    "..##########..",
  ];
  const map: Record<string, string> = {
    "#": ink,
    a,
    p: "#ff8a83",
    w: white,
    o: "rgba(102,48,104,.32)",
  };
  rows.forEach((row, j) =>
    [...row].forEach((k, i) => {
      if (k === ".") return;
      const xx = i - (face ? 7 : 5),
        yy = j - (face ? 6 : 19);
      if (k === "o") r(xx, yy, 1, 1, a);
      r(xx, yy, 1, 1, map[k]);
    }),
  );
  if (!face) {
    block(-5, -8, 11, 1, red);
    r(4, -8, 2, 1, "#fff48f");
  }
  c.restore();
}
function rand(i: number) {
  const n = Math.sin(i * 78.231 + 1) * 45321.9;
  return n - Math.floor(n);
}
// 低分辨率分层绘制，让城市与近景按不同速度移动
export function sky(c: C, w: number, h: number, offset: number, t: number) {
  const r = painter(c),
    g = c.createLinearGradient(0, 0, 0, h * 0.8);
  ["#433692", "#8957c5", "#e77bb7", "#ff9981", "#ffcf83", "#ff7782"].forEach(
    (v, i) => g.addColorStop(i / 5, v),
  );
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 110; i++) {
    const x = rand(i) * w,
      y = rand(i + 112) * h * 0.44;
    r(x, y, 1, 1, "#ffe5d8");
    if (i % 9 === 0 && Math.sin(t * 2 + i) > 0) {
      r(x - 1, y, 3, 1, "#fff");
      r(x, y - 1, 1, 3, "#fff");
    }
  }
  const rad = Math.min(w * 0.115, h * 0.146),
    sx = w * 0.738,
    sy = h * 0.477;
  const glow = c.createRadialGradient(sx, sy, 0, sx, sy, rad * 2);
  glow.addColorStop(0, "#fff8afa0");
  glow.addColorStop(1, "#ffba6500");
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);
  for (let y = -Math.floor(rad); y <= rad; y++) {
    const b = Math.sqrt(rad * rad - y * y);
    if (y > rad * 0.25 && y % 5 === 0) continue;
    r(sx - b, sy + y, b * 2, 1, y < 0 ? "#fff6bb" : "#ffdf8b");
  }
  for (let i = 0; i < 22; i++) {
    const x =
        ((((rand(i + 20) * (w + 160) -
          t * (1 + (i % 3)) * 0.5 -
          offset * 0.035) %
          (w + 160)) +
          w +
          160) %
          (w + 160)) -
        80,
      y = h * (0.16 + 0.39 * rand(i + 6));
    for (let j = 0; j < 9; j++) {
      const a = rand(i * 9 + j) * 15 + 2,
        b = rand(j + i * 7) * 73;
      r(x + b, y - a, 24, a + 1, y > h * 0.34 ? "#ffc29a" : "#ee95c0");
      r(x + b, y - a + 2, 25, a, "#e483ab");
    }
    r(x - 8, y + 4, 85, 1, "#ffc19f");
  }
  for (let l = 0; l < 3; l++) {
    const k = [15, 23, 35][l],
      d = offset * [0.08, 0.18, 0.38][l],
      col = ["#b16399", "#694983", "#352b61"][l];
    for (let i = Math.floor(d / k) - 1; i < (w + d) / k + 1; i++) {
      const x = i * k - d,
        y = h * (0.62 + l * 0.095 - rand(i + l * 41) * (0.14 + l * 0.026)),
        b = k + 1;
      r(x, y, b, h, col);
      r(x, y, b, 1, "#ef8d98");
      r(x + 2, y - 3, b * 0.48, 4, col);
      if (rand(i) > 0.6) {
        r(x + 5, y - 14, 1, 14, col);
        r(x + 5, y - 15, 1, 1, "#ffce83");
        r(x + 2, y - 9, 7, 1, col);
      }
      if (l > 0) {
        r(x, y, 2, h, "#ffffff18");
        for (let u = 3; u < b - 3; u += 5)
          for (let v = 4; v < h * 0.87 - y; v += 6) {
            const m = rand(i * u + v);
            if (m < 0.48)
              r(
                x + u,
                y + v,
                3,
                3,
                m < 0.14 ? "#ffbc79" : m < 0.3 ? "#ee769b" : "#9665ab",
              );
          }
      }
      if (l === 2 && i % 4 === 0) {
        r(x + 6, y - 13, 13, 10, col);
        r(x + 5, y - 14, 15, 2, col);
        r(x + 8, y - 3, 1, 4, col);
        r(x + 16, y - 3, 1, 4, col);
      }
    }
  }
}
export function roof(c: C, x: number, y: number, w: number, h: number) {
  const r = painter(c);
  r(x, y, w, h, "#211b40");
  r(x, y, w, 10, "#352150");
  r(x + 1, y + 1, w - 2, 5, "#d95674");
  r(x + 1, y + 1, w - 2, 2, "#ffbc78");
  for (let i = 2; i < w - 8; i += 12) {
    r(x + i, y + 3, 9, 2, "#fc865b");
    r(x + i, y + 7, 9, 1, "#784478");
  }
  for (let i = 4; i < w - 19; i += 26) {
    r(x + i, y + 14, 20, h, "#372655");
    r(x + i + 2, y + 16, 16, h, "#151734");
    for (let j = 18; j < h - y; j += 9) {
      const a = rand(i + j) > 0.65 ? "#fa9872" : "#53407a";
      r(x + i + 3, y + j, 6, 7, a);
      r(x + i + 11, y + j, 6, 7, a);
    }
  }
}
export function prop(c: C, x: number, y: number, type: string, t: number) {
  const r = painter(c);
  x = Math.round(x);
  y = Math.round(y);
  if (type === "star") {
    y += Math.round(Math.sin(t * 5) * 2) - 8;
    const rows = [1, 2, 2, 3, 8, 8, 7, 6, 5, 5, 6, 6, 6, 2];
    for (let j = 0; j < rows.length; j++) {
      const b = rows[j];
      r(x - b - 1, y + j - 8, 2 * b + 2, 2, "#773477");
      r(x - b, y + j - 8, 2 * b, 1, j < 7 ? "#fff484" : "#ffc526");
    }
    for (let i = 0; i < 4; i++)
      r(x - i - 1, y + 2 + i, 2 * i + 2, 1, "#773477");
    for (const dx of [-3, 2]) r(x + dx, y - 2, 2, 3, ink);
    for (let i = 0; i < 4; i++) {
      const a = t * 2 + (i * Math.PI) / 2;
      r(x + 12 * Math.cos(a), y + 12 * Math.sin(a), 2, 2, "#fff");
    }
  } else if (type === "pad") {
    r(x - 19, y - 5, 38, 6, ink);
    r(x - 18, y - 4, 36, 4, "#10e5c3");
    for (let i = -2; i <= 2; i++)
      for (let k = -3; k <= 3; k++)
        r(
          x + i * 7 - Math.abs(k),
          y - 6 + k,
          3,
          1,
          (Math.floor(t * 8) - i) % 5 === 0 ? "#fff" : "#89ffdd",
        );
  } else if (type === "coin") {
    y += Math.round(Math.sin(t * 4 + x * 0.01) * 1.3);
    r(x - 4, y - 11, 8, 11, "#aa4d32");
    r(x - 5, y - 9, 10, 7, "#b94f36");
    r(x - 3, y - 11, 6, 10, "#ffec65");
    r(x - 4, y - 9, 8, 6, "#ffca20");
    r(x - 2, y - 9, 4, 6, "#f08b11");
    r(x - 1, y - 9, 2, 5, "#fff596");
    r(x - 3, y - 10, 3, 2, "#fff");
  } else if (type === "box") {
    r(x - 9, y - 18, 18, 18, ink);
    r(x - 8, y - 17, 16, 16, "#883ad4");
    r(x - 8, y - 17, 16, 13, "#de71ff");
    r(x - 7, y - 16, 14, 1, "#fff");
    c.fillStyle = "white";
    c.font = "bold 13px Arial";
    c.textAlign = "center";
    c.fillText("?", x, y - 4);
  } else if (type === "spike") {
    for (let i = -1; i < 2; i++)
      for (let j = 0; j < 13; j++) {
        const b = Math.floor(j / 3);
        r(x + i * 7 - b, y - 13 + j, b * 2 + 1, 1, "#80224c");
        r(x + i * 7 - b + 1, y - 13 + j, b, 1, "#ffefce");
        r(x + i * 7, y - 13 + j, b, 1, "#ff5164");
      }
  } else {
    r(x - 10, y - 4, 20, 4, "#81fc48");
    r(x - 6, y - 7, 12, 5, "#c3ff6d");
    r(x - 3, y - 5, 2, 2, ink);
    r(x + 2, y - 5, 2, 2, ink);
  }
}
