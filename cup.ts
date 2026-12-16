import { drawMap } from "./minimap";
import type { Race } from "./server";
type Frame = ReturnType<Race["snapshot"]>;
type Player = Frame["players"][number];
const modes = ["天台争冠", "金币双倍", "精准双倍"];
const tips = ["二段跳摘星 +30", "每枚金币 +10", "低空越刺 +40"];
const cup = document.querySelector<HTMLElement>("#cup")!;
const title = cup.querySelector("b")!;
const timer = cup.querySelector("time")!;
const bar = cup.querySelector<HTMLElement>("i")!;
const result = document.querySelector<HTMLElement>("#finish")!;
const goal = document.querySelector<HTMLElement>("#goal")!;
const combo = document.querySelector<HTMLElement>("#combo")!;
const best = (mode: number) =>
  Number(localStorage.getItem("best-" + mode)) || 0;
export function records() {
  return modes.map((name, i) => name + " " + (best(i) || "—")).join("　");
}
export function cupRank(players: Player[], p: Player) {
  return 1 + players.filter((q) => q.score > p.score).length;
}

export function updateCup(
  frame: Frame,
  player: Player | undefined,
  watching: boolean,
  previous: Frame | undefined,
  beep: (a: number, b: number, d?: number) => void,
) {
  const { remaining, round, players, winners } = frame;
  cup.hidden = !player;
  result.hidden = true;
  if (!player) {
    result.textContent = "";
    return;
  }
  drawMap(players, player, watching);
  const mode = (round - 1) % 3,
    seconds = Math.ceil(remaining);
  title.textContent = "第 " + round + " 轮 · " + modes[mode];
  timer.textContent = seconds + "s";
  bar.style.transform = "scaleX(" + remaining / 30 + ")";
  cup.classList.toggle("urgent", seconds <= 5);
  const rank = cupRank(players, player);
  const gap = Math.max(...players.map((p) => p.score)) - player.score;
  const target = gap ? "距榜首 " + gap + " 分" : rank === 1 ? "榜首" : "";
  const record = best(mode);
  goal.textContent = watching
    ? "观战 · " + player.name
    : remaining > 26
      ? tips[mode]
      : target + "　" + (record ? "纪录 " + record : tips[mode]);
  combo.textContent =
    "★ " +
    player.stars +
    "　♛ " +
    player.wins +
    "　" +
    (player.combo ? "精准 ×" + player.combo : "");
  if (previous && seconds <= 3 && seconds !== Math.ceil(previous.remaining))
    beep(450, 450, 0.09);
  if (previous && previous.round !== round && winners.length) {
    let text = "♛ " + winners.join("、") + " 夺冠";
    if (!watching && player.prevRank) {
      text += "　你第 " + player.prevRank + " 名 · " + player.prevScore + " 分";
      const last = (round + 1) % 3;
      if (player.fullRound && player.prevScore > best(last)) {
        localStorage.setItem("best-" + last, String(player.prevScore));
        text += "　新纪录！";
      }
    }
    result.textContent = text;
    beep(440, 1320, 0.48);
  }
  result.hidden = remaining < 26 || !winners.length || !result.textContent;
}
