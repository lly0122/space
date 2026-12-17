import { cat, colors } from "./art";
import type { Race } from "./server";
type Player = ReturnType<Race["snapshot"]>["players"][number];
const map = document.querySelector<HTMLCanvasElement>("#map")!;
const gap = document.querySelector<HTMLElement>("#gap")!;
const c = map.getContext("2d")!;
export let pinned = "";
let lastLabel = "";
export function pin(id: string) {
  pinned = id === pinned ? "" : id;
}

export function raceGap(players: Player[], focus: Player) {
  const rival =
    players.find((p) => p.id === pinned && p !== focus) ??
    players[players[0].id === focus.id ? 1 : 0];
  if (!rival) return "";
  const leading = focus.x >= rival.x;
  const meters = Math.abs(focus.x - rival.x) / 10;
  const distance = meters < 10 ? meters.toFixed(1) : Math.round(meters);
  return (
    (leading ? "领先" : "落后") + " " + rival.name + " " + distance + " 米"
  );
}
export function drawMap(
  players: Player[],
  focus: Player,
  watching: boolean,
  carrier: string | null,
) {
  if (!players.some((p) => p.id === pinned)) pinned = "";
  // 局部赛道，始终容纳首尾两名。间距很小时保持至少 30 米的比例尺。
  const front = players[0].x,
    back = players[players.length - 1].x;
  const span = Math.max(300, front - back);
  const mid = (front + back) / 2;
  const width = map.width,
    y = 28;
  c.clearRect(0, 0, width, map.height);
  c.fillStyle = "#716192";
  c.fillRect(18, y - 2, width - 36, 5);
  for (let i = 0; i <= 10; i++) {
    c.fillStyle = "#b29ad0";
    c.fillRect(18 + Math.round((i * (width - 36)) / 10), y - 5, 2, 11);
  }
  // 相邻头像错开，并用短线连回真实坐标。
  const spacing = Math.min(40, (width - 46) / Math.max(1, players.length - 1));
  let last = 23 - spacing;
  const marks = [...players].reverse().map((p, i) => {
    const exact = Math.round(width / 2 + ((p.x - mid) / span) * (width - 46));
    const x = Math.min(
      width - 23 - spacing * (players.length - 1 - i),
      Math.max(last + spacing, exact),
    );
    last = x;
    return { p, x, exact };
  });
  for (const { p, x, exact } of marks.sort(
    (a, b) => Number(a.p === focus) - Number(b.p === focus),
  )) {
    const mine = p.id === focus.id;
    const ring = mine
      ? "#ffda50"
      : p.id === pinned
        ? "#57ffe5"
        : colors[p.color];
    c.strokeStyle = ring;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(exact, 3);
    c.lineTo(x, y);
    c.stroke();
    c.beginPath();
    c.arc(x, y, mine ? 21 : 16, 0, Math.PI * 2);
    c.fillStyle = "#251b42";
    c.fill();
    c.lineWidth = mine || p.id === pinned ? 4 : 2;
    c.stroke();
    cat(c, x, y, p.color, 2, 0, true);
    if (p.id === carrier) {
      c.fillStyle = "#ff813d";
      c.strokeStyle = "#fff7b8";
      c.beginPath();
      c.arc(x + 14, y - 14, 9, 0, Math.PI * 2);
      c.fill();
      c.lineWidth = 3;
      c.stroke();
    }
  }
  const label = (watching ? "领跑者" : "我") + " · " + raceGap(players, focus);
  if (label !== lastLabel) {
    lastLabel = label;
    gap.textContent = label;
    map.setAttribute("aria-label", label);
  }
}
