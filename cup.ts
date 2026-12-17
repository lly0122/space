import { drawMap } from "./minimap";
import { themes } from "./night";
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
type Kind = Frame["party"]["kind"];
const bestCache = new Map<string, number>();
const best = (mode: number, kind?: Kind) => {
  const key = "best-" + (kind ? kind + "-" : "") + mode;
  let v = bestCache.get(key);
  if (v === undefined) {
    v = Number(localStorage.getItem(key)) || 0;
    bestCache.set(key, v);
  }
  return v;
};
let lastTitle = "",
  lastTimer = "",
  lastGoal = "",
  lastCombo = "",
  lastBar = "",
  lastUrgent = false,
  lastResultHidden = true;
export function records() {
  const rows: (number | string)[][] = (Object.keys(themes) as Kind[]).map(
    (kind) => [themes[kind].name, ...modes.map((_, i) => best(i, kind) || "—")],
  );
  if (modes.some((_, i) => best(i)))
    rows.push(["旧版", ...modes.map((_, i) => best(i) || "—")]);
  return (
    "<table><thead><tr><th>主题</th><th>标准</th><th>金币×2</th><th>精准×2</th></tr></thead><tbody>" +
    rows
      .map((row) => "<tr><td>" + row.join("</td><td>") + "</td></tr>")
      .join("") +
    "</tbody></table>"
  );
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
  drawMap(players, player, watching, frame.party.carrier);
  const mode = (round - 1) % 3,
    seconds = Math.ceil(remaining);
  const titleText = "第 " + round + " 轮 · " + modes[mode];
  if (titleText !== lastTitle) {
    lastTitle = titleText;
    title.textContent = titleText;
  }
  const timerText = seconds + "s";
  if (timerText !== lastTimer) {
    lastTimer = timerText;
    timer.textContent = timerText;
  }
  const barTransform = "scaleX(" + remaining / 30 + ")";
  if (barTransform !== lastBar) {
    lastBar = barTransform;
    bar.style.transform = barTransform;
  }
  const isUrgent = seconds <= 5;
  if (isUrgent !== lastUrgent) {
    lastUrgent = isUrgent;
    cup.classList.toggle("urgent", isUrgent);
  }
  const gap = Math.max(...players.map((p) => p.score)) - player.score;
  const target = gap ? "距榜首 " + gap + " 分" : "积分榜首";
  const record = best(mode, frame.party.kind);
  const goalText = watching
    ? "观战 · " + player.name
    : remaining > 26
      ? tips[mode]
      : target + "　" + (record ? "纪录 " + record : tips[mode]);
  if (goalText !== lastGoal) {
    lastGoal = goalText;
    goal.textContent = goalText;
  }
  const comboText =
    "★ " +
    player.stars +
    "　♛ " +
    player.wins +
    "　" +
    (player.combo ? "精准 ×" + player.combo : "");
  if (comboText !== lastCombo) {
    lastCombo = comboText;
    combo.textContent = comboText;
  }
  if (previous && seconds <= 3 && seconds !== Math.ceil(previous.remaining))
    beep(450, 450, 0.09);
  if (previous && previous.round !== round && winners.length) {
    let text = "♛ " + winners.join("、") + " 夺冠";
    if (!watching && player.prevRank) {
      text += "　你第 " + player.prevRank + " 名 · " + player.prevScore + " 分";
      const last = (round + 1) % 3;
      const kind = previous.party.kind;
      if (player.fullRound && player.prevScore > best(last, kind)) {
        const key = "best-" + kind + "-" + last;
        bestCache.set(key, player.prevScore);
        localStorage.setItem(key, String(player.prevScore));
        text += "　新纪录！";
      }
    }
    result.textContent = text;
    beep(440, 1320, 0.48);
  }
  const hideResult = remaining < 26 || !winners.length || !result.textContent;
  if (hideResult !== lastResultHidden) {
    lastResultHidden = hideResult;
    result.hidden = hideResult;
  }
}
