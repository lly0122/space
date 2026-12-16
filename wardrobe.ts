import { cat, type C } from "./art";
import type { Race } from "./server";
import { cue } from "./soundtrack";
type Snapshot = ReturnType<Race["snapshot"]>;
type Player = Snapshot["players"][number];

// 装扮只影响显示。每个条件依据服务端快照判定，观战不会获得进度。
const hats = [
  { name: "原味猫", task: "最初的模样", pixels: [] },
  {
    name: "破壳新星",
    task: "完整跑完一轮",
    pixels: [
      "....###....",
      "..##www##..",
      ".#wwyyyww#.",
      "#wwwyyywww#",
      "#wwwwwwwww#",
      ".#########.",
    ],
  },
  {
    name: "锦鲤附体",
    task: "单轮抱鱼 3 秒",
    pixels: [
      "......###...",
      "#...##rrr##.",
      "#r##roowwwo#",
      ".orrroow#ww#",
      "#r##owwwww#",
      "#...######..",
    ],
  },
  {
    name: "饭团大厨",
    task: "单轮吃到 3 个饭团",
    pixels: [
      "...#####...",
      "..#wwwww#..",
      ".#wwwwwww#.",
      "#wwwkkkwww#",
      "#wwwkkkwww#",
      ".#########.",
    ],
  },
  {
    name: "月光兔",
    task: "单轮收集 5 枚月亮",
    pixels: [
      ".###...###.",
      "#www#.#www#",
      "#wpw#.#wpw#",
      "#wpw#.#wpw#",
      "#wpw#.#wpw#",
      ".#w#...#w#.",
      ".#ww###ww#.",
      ".#wwwwwww#.",
    ],
  },
  {
    name: "像素墨镜",
    task: "达成精准飞跃 3 连击",
    pixels: [
      "###############",
      ".#wckk#.#wckk#.",
      ".#ckkk#.#ckkk#.",
      "..####...####..",
    ],
  },
  {
    name: "夜市之王",
    task: "拿下一个完整轮次的冠军",
    pixels: [
      ".....#.....",
      "#...#y#...#",
      "#y.#yyy#.y#",
      "#yyyyyyyyy#",
      ".#yyyryyy#.",
      ".#ooooooo#.",
      ".#########.",
    ],
  },
  {
    name: "飞猫邮差",
    task: "同场寄出 3 份快递",
    pixels: [
      "...########..",
      ".##cccccccc#.",
      "#ckkkkkkkkkc#",
      "#cccwwwcccc#.",
      ".#cccycccc#..",
      ".###########.",
      "...#kkkkkkkk#",
    ],
  },
  {
    name: "退件大师",
    task: "成功退回一次快递",
    pixels: [
      "...#.....#...",
      "..#w#...#w#..",
      ".#wc#...#cw#.",
      "#wwcc###ccww#",
      "#wwwccyccwww#",
      ".##wwcycww##.",
      "...#######...",
    ],
  },
];
const palette: Record<string, string> = {
  "#": "#231839",
  y: "#ffe452",
  w: "#fffce9",
  p: "#ff88ac",
  k: "#151229",
  o: "#ff922d",
  r: "#fd426c",
  c: "#67ffff",
};
const unlocked = (i: number) =>
  i === 0 || localStorage.getItem("night-hat-" + i) === "1";
export function worn() {
  const i = Number(localStorage.nightOutfit);
  return Number.isInteger(i) && hats[i] && unlocked(i) ? i : 0;
}
export function adorn(c: C, x: number, y: number, s: number, i: number) {
  const hat = hats[i];
  if (!hat || i === 0) return;
  const start = i === 5 ? -14 : -17 - hat.pixels.length;
  for (const [row, line] of hat.pixels.entries()) {
    for (const [col, p] of [...line].entries()) {
      if (p === ".") continue;
      c.fillStyle = palette[p];
      c.fillRect(
        Math.round(x) + (col + 2 - Math.floor(line.length / 2)) * s,
        Math.round(y) + (start + row) * s,
        s,
        s,
      );
    }
  }
}
export function collectStamps(frame: Snapshot, p: Player, previous?: Snapshot) {
  const completed =
    previous &&
    previous.round + 1 === frame.round &&
    previous.id === p.id &&
    p.fullRound;
  const { kind } = frame.party;
  const conditions = [
    false,
    completed,
    kind === "fish" && p.partyCount >= 3,
    kind === "dragon" && p.partyCount >= 3,
    kind === "moon" && p.partyCount >= 5,
    p.combo >= 3,
    completed && p.prevRank === 1,
    p.sentGifts >= 3,
    p.returns > 0,
  ];
  const won: string[] = [];
  conditions.forEach((met, i) => {
    if (met && !unlocked(i)) {
      localStorage.setItem("night-hat-" + i, "1");
      won.push(hats[i].name);
    }
  });
  if (won.length) {
    cue("prize");
    const button = document.getElementById("album")!;
    button.classList.add("new");
    const badge = document.getElementById("unlock")!;
    badge.textContent = "✦ 解锁 " + won.join(" · ");
    badge.getAnimations().forEach((a) => a.cancel());
    badge.animate(
      [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }],
      { duration: 3000 },
    );
  }
}
export function wardrobe(color: number) {
  const book = document.querySelector<HTMLElement>("article")!;
  document.getElementById("album")!.classList.remove("new");
  book.innerHTML =
    "<h2>夜市集章册　" +
    (hats.filter((_, i) => unlocked(i)).length - 1) +
    "/" +
    (hats.length - 1) +
    '</h2><div class="outfits"></div><small>点亮后可穿戴，所有人都能看见。只改变外观，保存在本浏览器。</small>';
  const outfits = book.querySelector(".outfits")!;
  hats.forEach((hat, i) => {
    const btn = document.createElement("button");
    btn.disabled = !unlocked(i);
    btn.setAttribute("aria-pressed", String(worn() === i));
    btn.innerHTML =
      '<canvas width="96" height="90"></canvas><b>' +
      hat.name +
      "</b><small>" +
      (worn() === i ? "穿戴中" : btn.disabled ? hat.task : "点击穿戴") +
      "</small>";
    const ctx = btn.querySelector("canvas")!.getContext("2d")!;
    cat(ctx, 55, 86, color, 3);
    adorn(ctx, 55, 86, 3, i);
    btn.onclick = () => {
      localStorage.nightOutfit = String(i);
      wardrobe(color);
    };
    outfits.append(btn);
  });
}
