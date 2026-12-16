import type { C } from "./art";
import type { HazardKind } from "./weather";

const ink = "#251b42";
const amber = "#ffbe57";
const paper = "#fff7df";
const reducedMotion = globalThis.matchMedia?.(
  "(prefers-reduced-motion: reduce)",
);

function rect(c: C, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}

function plate(c: C, halfWidth: number, rim: string, surface: string) {
  rect(c, ink, -halfWidth, -4, halfWidth * 2, 6);
  rect(c, rim, -halfWidth + 2, -3, halfWidth * 2 - 4, 2);
  rect(c, surface, -halfWidth + 2, -1, halfWidth * 2 - 4, 1);
}

function bolt(c: C, t: number) {
  plate(c, 17, "#9b641a", "#d98b32");
  for (let i = -12; i <= 12; i += 6) {
    rect(c, amber, i - 2, -3, 3, 2);
    rect(c, "#ffd946", i - 1, -2, 3, 2);
  }
  for (const x of [-8, 8]) {
    const lean = Math.round(Math.sin(t * 4 + x) * 2);
    // 深色描边让电弧在亮色天空和金币附近也清楚可见。
    rect(c, ink, x - 3, -16, 5, 6);
    rect(c, ink, x - 5, -12, 9, 5);
    rect(c, ink, x + lean - 2, -9, 6, 6);
    rect(c, "#ffd652", x - 2, -15, 3, 4);
    rect(c, "#ffec82", x - 4, -11, 7, 2);
    rect(c, paper, x + lean, -9, 2, 5);
  }
}

function sand(c: C, t: number) {
  rect(c, ink, -22, -3, 44, 6);
  rect(c, "#a94c43", -19, -5, 38, 8);
  rect(c, "#68394a", -15, -7, 30, 8);
  rect(c, "#d5864d", -15, -6, 30, 2);
  rect(c, "#dc9561", -21, -2, 42, 2);
  rect(c, "#58384d", -10, -2, 20, 4);
  for (let i = 0; i < 4; i++) {
    const progress = (((t * 0.9 + i * 0.25) % 1) + 1) % 1;
    const x = 20 - progress * 40;
    rect(c, "#ffc47a", x, -5 + (i % 3) * 2, 2 + (i % 2) * 3, 1);
  }
  rect(c, "#e5a163", -7, -2, 10, 1);
  rect(c, "#c77852", -4, 0, 8, 1);
}

function vent(c: C, t: number) {
  plate(c, 18, "#468087", "#b6f7da");
  rect(c, "#155c6d", -15, -6, 30, 4);
  for (let i = -12; i <= 12; i += 6) {
    rect(c, "#b0ffdc", i, -5, 2, 3);
  }
  for (const x of [-9, 0, 9]) {
    const lift = Math.round((Math.sin(t * 5 + x) + 1) * 2);
    const y = -9 - lift - (x === 0 ? 5 : 0);
    rect(c, "#206075", x - 4, y + 2, 9, 7);
    rect(c, "#2ef1c8", x - 1, y, 3, 9);
    rect(c, "#86ffdf", x - 3, y + 3, 7, 2);
    rect(c, paper, x, y + 1, 1, 3);
  }
}

function meteorShadow(c: C) {
  rect(c, ink, -15, -2, 30, 4);
  rect(c, "#9e5262", -11, -2, 22, 2);
  rect(c, "#ee8b64", -7, -2, 14, 1);
}

// 亮色火尾放在上方，屋顶只留阴影，引导玩家从火球下方通过。
function meteor(c: C, t: number) {
  const flicker = Math.round(Math.sin(t * 5) * 2);
  rect(c, "#f45e55", 4, -14 - flicker, 6, 11 + flicker);
  rect(c, "#f39348", 9, -12, 5, 9);
  rect(c, "#ffbd62", 12, -13 + flicker, 3, 5);
  rect(c, ink, -9, -10, 18, 22);
  rect(c, ink, -13, -6, 26, 14);
  rect(c, "#ad474c", -8, -8, 16, 18);
  rect(c, "#e96852", -11, -4, 22, 9);
  rect(c, "#ff9752", -7, -7, 15, 5);
  rect(c, "#ffd176", -7, -4, 9, 2);
  rect(c, "#843e4e", -4, 3, 5, 5);
  rect(c, "#9f4349", 3, 0, 6, 5);
  rect(c, "#ffd776", -8, 1, 3, 3);
  rect(c, paper, -4, -3, 4, 2);
}

const sprites: Record<HazardKind, (c: C, t: number) => void> = {
  bolt,
  sand,
  vent,
  meteor,
};

const halfWidths: Record<HazardKind, number> = {
  bolt: 17,
  sand: 22,
  vent: 18,
  meteor: 15,
};

function warningSign(c: C, y: number) {
  rect(c, ink, -6, y - 4, 12, 8);
  rect(c, ink, -4, y - 6, 8, 12);
  rect(c, amber, -5, y - 3, 10, 6);
  rect(c, amber, -3, y - 5, 6, 10);
  rect(c, ink, -1, y - 3, 2, 4);
  rect(c, ink, -1, y + 2, 2, 1);
}

export function drawHazard(
  c: C,
  kind: HazardKind,
  x: number,
  y: number,
  t: number,
  warning: boolean,
) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  const height = kind === "meteor" ? -55 : 0;
  const opacity = c.globalAlpha;
  if (warning) c.globalAlpha = opacity * 0.34;
  if (kind === "meteor") meteorShadow(c);
  c.translate(0, height);
  sprites[kind](c, warning || reducedMotion?.matches ? 0 : t);
  c.translate(0, -height);
  if (warning) {
    c.globalAlpha = opacity;
    const half = halfWidths[kind];
    rect(c, ink, -half, -2, half * 2, 3);
    for (let i = -half + 1; i < half - 2; i += 5) {
      rect(c, amber, i, -2, 3, 2);
    }
    warningSign(c, height - (kind === "sand" ? 15 : 22));
  }
  c.restore();
}

export function hazardIcon(c: C, kind: HazardKind, x: number, y: number) {
  const scale = Math.min(1, 15 / halfWidths[kind]);
  const iconOffset = { bolt: 7, sand: 2, vent: 8, meteor: 0 }[kind];
  c.save();
  c.translate(Math.round(x), Math.round(y + iconOffset));
  c.scale(scale, scale);
  sprites[kind](c, 0);
  c.restore();
}
