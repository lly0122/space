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
function offscreen(w: number, h: number): [HTMLCanvasElement, C] {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  const ctx = el.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  return [el, ctx];
}
const catSprites = new Map<string, { el: HTMLCanvasElement; ax: number; ay: number }>();
const catRows = [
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
export function cat(
  c: C,
  x: number,
  y: number,
  n: number,
  s: number,
  f = 0,
  face = false,
) {
  const key = `${n}-${f}-${face ? 1 : 0}`;
  let entry = catSprites.get(key);
  if (!entry) {
    const w = face ? 16 : 32;
    const h = face ? 14 : 24;
    const ax = face ? 8 : 18;
    const ay = face ? 7 : 21;
    const [el, sc] = offscreen(w, h);
    sc.translate(ax, ay);
    const a = colors[n],
      r = painter(sc),
      white = "#fff6df",
      red = ["#ff374e", "#ff6151", "#7349cd", "#ffcc36", "#fb6440", "#4772ff"][n];
    function block(bx: number, by: number, bw: number, bh: number, col: string) {
      r(bx - 1, by - 1, bw + 2, bh + 2, ink);
      r(bx, by, bw, bh, col);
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
    const map: Record<string, string> = {
      "#": ink,
      a,
      p: "#ff8a83",
      w: white,
      o: "rgba(102,48,104,.32)",
    };
    for (let j = 0; j < catRows.length; j++) {
      const row = catRows[j];
      for (let i = 0; i < row.length; i++) {
        const k = row[i];
        if (k === ".") continue;
        const xx = i - (face ? 7 : 5),
          yy = j - (face ? 6 : 19);
        if (k === "o") r(xx, yy, 1, 1, a);
        r(xx, yy, 1, 1, map[k]);
      }
    }
    if (!face) {
      block(-5, -8, 11, 1, red);
      r(4, -8, 2, 1, "#fff48f");
    }
    entry = { el, ax, ay };
    catSprites.set(key, entry);
  }
  const dx = Math.round(x - entry.ax * s);
  const dy = Math.round(y - entry.ay * s);
  if (s === 1) {
    c.drawImage(entry.el, dx, dy);
  } else {
    const prev = c.imageSmoothingEnabled;
    c.imageSmoothingEnabled = false;
    c.drawImage(entry.el, dx, dy, entry.el.width * s, entry.el.height * s);
    c.imageSmoothingEnabled = prev;
  }
}
function rand(i: number) {
  const n = Math.sin(i * 78.231 + 1) * 45321.9;
  return n - Math.floor(n);
}
let skyCacheKey = "";
let skyBg: HTMLCanvasElement | undefined;
let cloudSprites: HTMLCanvasElement[] | undefined;
let cityCacheH = -1;
let cityLayers: { el: HTMLCanvasElement; topY: number; tileW: number }[] = [];

function ensureClouds() {
  if (cloudSprites) return cloudSprites;
  cloudSprites = [];
  for (let i = 0; i < 22; i++) {
    const [el, sc] = offscreen(108, 24);
    const r = painter(sc);
    const warm = 0.16 + 0.39 * rand(i + 6) > 0.34;
    for (let j = 0; j < 9; j++) {
      const a = rand(i * 9 + j) * 15 + 2,
        b = rand(j + i * 7) * 73;
      r(8 + b, 18 - a, 24, a + 1, warm ? "#ffc29a" : "#ee95c0");
      r(8 + b, 18 - a + 2, 25, a, "#e483ab");
    }
    r(0, 22, 85, 1, "#ffc19f");
    cloudSprites.push(el);
  }
  return cloudSprites;
}

function ensureSkyBg(w: number, h: number) {
  const key = `${w}x${h}`;
  if (skyBg && skyCacheKey === key) return skyBg;
  skyCacheKey = key;
  const [el, sc] = offscreen(w, h);
  const r = painter(sc),
    g = sc.createLinearGradient(0, 0, 0, h * 0.8);
  ["#433692", "#8957c5", "#e77bb7", "#ff9981", "#ffcf83", "#ff7782"].forEach(
    (v, i) => g.addColorStop(i / 5, v),
  );
  sc.fillStyle = g;
  sc.fillRect(0, 0, w, h);
  sc.fillStyle = "#ffe5d8";
  for (let i = 0; i < 110; i++) {
    sc.fillRect(Math.round(rand(i) * w), Math.round(rand(i + 112) * h * 0.44), 1, 1);
  }
  const rad = Math.min(w * 0.115, h * 0.146),
    sx = w * 0.738,
    sy = h * 0.477;
  const glow = sc.createRadialGradient(sx, sy, 0, sx, sy, rad * 2);
  glow.addColorStop(0, "#fff8afa0");
  glow.addColorStop(1, "#ffba6500");
  sc.fillStyle = glow;
  sc.fillRect(0, 0, w, h);
  for (let y = -Math.floor(rad); y <= rad; y++) {
    const b = Math.sqrt(rad * rad - y * y);
    if (y > rad * 0.25 && y % 5 === 0) continue;
    r(sx - b, sy + y, b * 2, 1, y < 0 ? "#fff6bb" : "#ffdf8b");
  }
  skyBg = el;
  return el;
}

function ensureCities(h: number) {
  if (cityCacheH === h && cityLayers.length) return cityLayers;
  cityCacheH = h;
  const topY = Math.max(0, Math.floor(h * 0.48) - 20);
  const tileH = Math.max(1, h - topY);
  const ks = [15, 23, 35];
  const counts = [70, 48, 32];
  const cols = ["#b16399", "#694983", "#352b61"];
  cityLayers = ks.map((k, l) => {
    const count = counts[l];
    const tileW = k * count;
    const [el, sc] = offscreen(tileW, tileH);
    const r = painter(sc);
    const col = cols[l];
    for (let i = 0; i < count; i++) {
      const x = i * k,
        y = h * (0.62 + l * 0.095 - rand(i + l * 41) * (0.14 + l * 0.026)) - topY,
        b = k + 1;
      r(x, y, b, tileH, col);
      r(x, y, b, 1, "#ef8d98");
      r(x + 2, y - 3, b * 0.48, 4, col);
      if (rand(i) > 0.6) {
        r(x + 5, y - 14, 1, 14, col);
        r(x + 5, y - 15, 1, 1, "#ffce83");
        r(x + 2, y - 9, 7, 1, col);
      }
      if (l > 0) {
        r(x, y, 2, tileH, "#ffffff18");
        for (let u = 3; u < b - 3; u += 5)
          for (let v = 4; v < h * 0.87 - topY - y; v += 6) {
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
    return { el, topY, tileW };
  });
  return cityLayers;
}

// 低分辨率分层绘制，让城市与近景按不同速度移动
export function sky(c: C, w: number, h: number, offset: number, t: number) {
  c.drawImage(ensureSkyBg(w, h), 0, 0);
  c.fillStyle = "#fff";
  for (let i = 0; i < 110; i += 9) {
    if (Math.sin(t * 2 + i) > 0) {
      const x = Math.round(rand(i) * w),
        y = Math.round(rand(i + 112) * h * 0.44);
      c.fillRect(x - 1, y, 3, 1);
      c.fillRect(x, y - 1, 1, 3);
    }
  }
  const clouds = ensureClouds();
  const cw = w + 160;
  for (let i = 0; i < 22; i++) {
    const x =
        ((((rand(i + 20) * cw - t * (1 + (i % 3)) * 0.5 - offset * 0.035) % cw) +
          cw) %
          cw) -
        80,
      y = h * (0.16 + 0.39 * rand(i + 6));
    c.drawImage(clouds[i], Math.round(x - 8), Math.round(y - 18));
  }
  const speeds = [0.08, 0.18, 0.38];
  const layers = ensureCities(h);
  for (let l = 0; l < 3; l++) {
    const { el, topY, tileW } = layers[l];
    const d = offset * speeds[l];
    const shift = ((Math.round(d) % tileW) + tileW) % tileW;
    const firstW = Math.min(w, tileW - shift);
    c.drawImage(el, shift, 0, firstW, el.height, 0, topY, firstW, el.height);
    if (firstW < w) {
      const rem = w - firstW;
      c.drawImage(el, 0, 0, rem, el.height, firstW, topY, rem, el.height);
    }
  }
}

let roofFacade: HTMLCanvasElement | undefined;
function ensureRoofFacade() {
  if (roofFacade) return roofFacade;
  const cols = 8;
  const tileW = cols * 26;
  const tileH = 320;
  const [el, sc] = offscreen(tileW, tileH);
  const r = painter(sc);
  for (let col = 0; col < cols; col++) {
    const x = col * 26;
    r(x, 0, 20, tileH, "#372655");
    r(x + 2, 2, 16, tileH, "#151734");
    for (let j = 4; j < tileH; j += 9) {
      const a = rand(x + 4 + j + 14) > 0.65 ? "#fa9872" : "#53407a";
      r(x + 3, j, 6, 7, a);
      r(x + 11, j, 6, 7, a);
    }
  }
  roofFacade = el;
  return el;
}

export function roof(c: C, x: number, y: number, w: number, h: number) {
  const cw = c.canvas.width;
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const vx0 = Math.max(0, rx);
  const vx1 = Math.min(cw, rx + rw);
  const vw = vx1 - vx0;
  if (vw <= 0) return;

  const r = painter(c);
  r(vx0, ry, vw, h, "#211b40");
  r(vx0, ry, vw, 10, "#352150");
  const bx0 = Math.max(vx0, rx + 1);
  const bx1 = Math.min(vx1, rx + rw - 1);
  if (bx1 > bx0) {
    r(bx0, ry + 1, bx1 - bx0, 5, "#d95674");
    r(bx0, ry + 1, bx1 - bx0, 2, "#ffbc78");
  }
  const toothStart = Math.max(2, Math.floor((vx0 - rx - 2) / 12) * 12 + 2);
  const toothEnd = Math.min(rw - 8, vx1 - rx);
  c.fillStyle = "#fc865b";
  for (let i = toothStart; i < toothEnd; i += 12) c.fillRect(rx + i, ry + 3, 9, 2);
  c.fillStyle = "#784478";
  for (let i = toothStart; i < toothEnd; i += 12) c.fillRect(rx + i, ry + 7, 9, 1);

  const facade = ensureRoofFacade();
  const bodyH = Math.min(facade.height, Math.max(0, Math.round(h - ry - 14)));
  if (bodyH <= 0) return;
  const firstCol = Math.max(0, Math.floor((vx0 - rx - 4) / 26));
  const lastCol = Math.floor((vx1 - rx - 4) / 26);
  for (let col = firstCol; col <= lastCol; ) {
    const startOffset = rx + 4 + col * 26;
    if (startOffset >= rx + rw - 19) break;
    const modCol = col % 8;
    const maxBatch = Math.min(8 - modCol, lastCol - col + 1);
    let batchCols = 0;
    while (
      batchCols < maxBatch &&
      rx + 4 + (col + batchCols) * 26 < rx + rw - 19
    ) {
      batchCols++;
    }
    if (!batchCols) break;
    c.drawImage(
      facade,
      modCol * 26,
      0,
      batchCols * 26,
      bodyH,
      startOffset,
      ry + 14,
      batchCols * 26,
      bodyH,
    );
    col += batchCols;
  }
}

const propSprites = new Map<string, { el: HTMLCanvasElement; ax: number; ay: number }>();
function getStaticProp(type: string) {
  let entry = propSprites.get(type);
  if (entry) return entry;
  if (type === "coin") {
    const [el, sc] = offscreen(12, 13);
    const r = painter(sc);
    r(2, 1, 8, 11, "#aa4d32");
    r(1, 3, 10, 7, "#b94f36");
    r(3, 1, 6, 10, "#ffec65");
    r(2, 3, 8, 6, "#ffca20");
    r(4, 3, 4, 6, "#f08b11");
    r(5, 3, 2, 5, "#fff596");
    r(3, 2, 3, 2, "#fff");
    entry = { el, ax: 6, ay: 12 };
  } else if (type === "box") {
    const [el, sc] = offscreen(20, 20);
    const r = painter(sc);
    r(1, 1, 18, 18, ink);
    r(2, 2, 16, 16, "#883ad4");
    r(2, 2, 16, 13, "#de71ff");
    r(3, 3, 14, 1, "#fff");
    sc.fillStyle = "white";
    sc.font = "bold 13px Arial";
    sc.textAlign = "center";
    sc.fillText("?", 10, 15);
    entry = { el, ax: 10, ay: 19 };
  } else if (type === "spike") {
    const [el, sc] = offscreen(24, 15);
    const r = painter(sc);
    for (let i = -1; i < 2; i++)
      for (let j = 0; j < 13; j++) {
        const b = Math.floor(j / 3);
        r(12 + i * 7 - b, 1 + j, b * 2 + 1, 1, "#80224c");
        r(12 + i * 7 - b + 1, 1 + j, b, 1, "#ffefce");
        r(12 + i * 7, 1 + j, b, 1, "#ff5164");
      }
    entry = { el, ax: 12, ay: 14 };
  } else {
    const [el, sc] = offscreen(22, 10);
    const r = painter(sc);
    r(1, 5, 20, 4, "#81fc48");
    r(5, 2, 12, 5, "#c3ff6d");
    r(8, 4, 2, 2, ink);
    r(13, 4, 2, 2, ink);
    entry = { el, ax: 11, ay: 9 };
  }
  propSprites.set(type, entry);
  return entry;
}

export function prop(c: C, x: number, y: number, type: string, t: number) {
  x = Math.round(x);
  y = Math.round(y);
  if (type === "star") {
    const r = painter(c);
    y += Math.round(Math.sin(t * 5) * 2) - 8;
    const rows = [1, 2, 2, 3, 8, 8, 7, 6, 5, 5, 6, 6, 6, 2];
    c.fillStyle = "#773477";
    for (let j = 0; j < rows.length; j++) {
      const b = rows[j];
      c.fillRect(x - b - 1, y + j - 8, 2 * b + 2, 2);
    }
    for (let i = 0; i < 4; i++)
      c.fillRect(x - i - 1, y + 2 + i, 2 * i + 2, 1);
    for (let j = 0; j < rows.length; j++) {
      const b = rows[j];
      r(x - b, y + j - 8, 2 * b, 1, j < 7 ? "#fff484" : "#ffc526");
    }
    c.fillStyle = ink;
    for (const dx of [-3, 2]) c.fillRect(x + dx, y - 2, 2, 3);
    c.fillStyle = "#fff";
    for (let i = 0; i < 4; i++) {
      const a = t * 2 + (i * Math.PI) / 2;
      c.fillRect(Math.round(x + 12 * Math.cos(a)), Math.round(y + 12 * Math.sin(a)), 2, 2);
    }
  } else if (type === "pad") {
    const r = painter(c);
    r(x - 19, y - 5, 38, 6, ink);
    r(x - 18, y - 4, 36, 4, "#10e5c3");
    const activeI = ((Math.floor(t * 8) % 5) + 5) % 5;
    c.fillStyle = "#89ffdd";
    for (let i = -2; i <= 2; i++) {
      if (((i % 5) + 5) % 5 === activeI) continue;
      for (let k = -3; k <= 3; k++)
        c.fillRect(x + i * 7 - Math.abs(k), y - 6 + k, 3, 1);
    }
    c.fillStyle = "#fff";
    const hi = activeI > 2 ? activeI - 5 : activeI;
    for (let k = -3; k <= 3; k++)
      c.fillRect(x + hi * 7 - Math.abs(k), y - 6 + k, 3, 1);
  } else if (type === "coin") {
    const dy = Math.round(Math.sin(t * 4 + x * 0.01) * 1.3);
    const { el, ax, ay } = getStaticProp("coin");
    c.drawImage(el, x - ax, y + dy - ay);
  } else {
    const { el, ax, ay } = getStaticProp(type);
    c.drawImage(el, x - ax, y - ay);
  }
}
