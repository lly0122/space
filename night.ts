import type { Race } from "./server";
import { festivalProp } from "./festival";
import { cue, syncMusic } from "./soundtrack";
import { collectStamps } from "./wardrobe";
type Frame = ReturnType<Race["snapshot"]>;
type Player = Frame["players"][number];
type Kind = "fish" | "dragon" | "moon";
export const themes = {
  fish: {
    name: "金鱼争夺",
    prop: "fish",
    hint: "贴近对手冲刺抢鱼，抱得越久赚得越多",
  },
  dragon: {
    name: "飞龙食堂",
    prop: "rice",
    hint: "大家一起捡饭团，喂饱飞龙全员加速",
  },
  moon: {
    name: "月球蹦床",
    prop: "moon",
    hint: "低重力三段跳，连续摘月拿额外奖励",
  },
} as const;
export let preview: Kind = "fish";
export let feastUntil = 0;
const objective = document.getElementById("objective")!;
const objectiveTitle = objective.querySelector("b")!;
const objectiveSpan = objective.querySelector("span")!;
const icon = objective.querySelector("canvas")!;
const cheer = document.querySelector<HTMLButtonElement>("#cheer")!;
const ballot = document.getElementById("ballot")!;
const ballotTitle = ballot.querySelector("div")!;
const buttons = ballot.querySelectorAll("button");
const ballotItems = [...buttons].map((btn) => ({
  btn,
  span: btn.querySelector("span")!,
  b: btn.querySelector("b")!,
}));
const diveBtn = document.querySelector<HTMLButtonElement>("[data-act=dive]")!;
const jumpSpan = document.querySelector("[data-act=jump] span")!;
const previewButtons =
  document.querySelectorAll<HTMLButtonElement>("[data-preview]");
const slogan = document.getElementById("slogan")!;
let lastBodyKind = "",
  lastObjTitle = "",
  lastObjHint = "",
  lastJumpText = "",
  lastAir = false,
  lastBallotTitle = "",
  lastCheerDisabled = false,
  lastCheerText = "";
function token(canvas: HTMLCanvasElement, kind: Kind) {
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, 44, 34);
  if (kind !== "fish") {
    ctx.save();
    ctx.scale(1.5, 1.5);
    festivalProp(ctx, 15, 20, themes[kind].prop, 0);
    ctx.restore();
  } else festivalProp(ctx, 22, 30, "fish", 0);
}
function changePreview(kind: Kind) {
  preview = kind;
  previewButtons.forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.preview === kind)),
  );
  slogan.textContent = "玩法预览 · " + themes[kind].hint;
}
export function initParty(send: (type: string) => void) {
  previewButtons.forEach((b) => {
    const kind = b.dataset.preview as Kind;
    token(b.querySelector("canvas")!, kind);
    b.onclick = () => changePreview(kind);
  });
  changePreview("fish");
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        if (!ballot.hidden) {
          send("vote" + i);
          cue("vote");
        }
      }),
  );
  cheer.onclick = () => {
    if (!cheer.hidden && !cheer.disabled) send("cheer");
  };
}
export function partyKey(code: string) {
  if (code === "Digit1" || code === "Digit2")
    buttons[code === "Digit1" ? 0 : 1].click();
  if (code === "KeyC") cheer.click();
}
export function updateParty(
  frame: Frame,
  prev: Frame | undefined,
  focus: Player | undefined,
  watching: boolean,
) {
  const { party: p, remaining } = frame;
  syncMusic(p.kind, remaining, !!focus);
  cheer.hidden = !watching;
  ballot.hidden = !focus || remaining > 12 || remaining <= 2;
  if (!focus) return;
  if (!watching) collectStamps(frame, focus, prev);
  if (icon.dataset.kind !== p.kind) {
    token(icon, p.kind);
    icon.dataset.kind = p.kind;
  }
  if (lastBodyKind !== p.kind) {
    lastBodyKind = p.kind;
    document.body.dataset.kind = p.kind;
  }
  const holder = frame.players.find((q) => q.id === p.carrier);
  const ready = remaining > 27;
  let hint = "";
  if (ready)
    hint = {
      fish: "冲刺抢鱼 · 每秒 +12",
      dragon: "收集饭团 · 一起投喂",
      moon: "三段跳 · 连摘 5 枚 +25",
    }[p.kind];
  else if (!p.active) hint = "下轮 · " + themes[p.next].name;
  else if (p.kind === "fish") {
    if (!holder) {
      const fish = frame.objects.find((o) => o.type === "fish");
      hint = fish
        ? "金鱼 " +
          (fish.x >= focus.x ? "→ " : "← ") +
          Math.round(Math.abs(fish.x - focus.x) / 10) +
          "m"
        : "寻找金鱼王";
    } else if (holder.id === frame.id) hint = "抱紧！每秒 +12";
    else hint = holder.name + " 持鱼 · 冲刺抢";
  } else if (p.kind === "dragon")
    hint = "饭团 " + p.fed + "/" + p.target + " · 喂饱 " + p.feasts + " 次";
  else hint = "三段跳 · 已摘 " + focus.partyCount + " 枚";
  const objTitle = themes[p.kind].name + "　+" + focus.partyPoints;
  if (objTitle !== lastObjTitle) {
    lastObjTitle = objTitle;
    objectiveTitle.textContent = objTitle;
  }
  if (hint !== lastObjHint) {
    lastObjHint = hint;
    objectiveSpan.textContent = hint;
  }
  const air = focus.jumps > 0 && !focus.diving;
  if (air !== lastAir) {
    lastAir = air;
    diveBtn.classList.toggle("air", air);
  }
  const jumpText = p.active && p.kind === "moon" ? "月球三段跳" : "跳跃 / 二段跳";
  if (jumpText !== lastJumpText) {
    lastJumpText = jumpText;
    jumpSpan.textContent = jumpText;
  }
  if (!ballot.hidden) {
    const bt = "下轮投票 " + Math.ceil(remaining - 2) + "s";
    if (bt !== lastBallotTitle) {
      lastBallotTitle = bt;
      ballotTitle.textContent = bt;
    }
    ballotItems.forEach(({ btn, span, b }, i) => {
      const pressed = String(i === frame.myVote);
      if (btn.getAttribute("aria-pressed") !== pressed)
        btn.setAttribute("aria-pressed", pressed);
      const name = themes[p.choices[i]].name;
      if (span.textContent !== name) span.textContent = name;
      const votes = String(p.votes[i]);
      if (b.textContent !== votes) b.textContent = votes;
    });
  }
  if (watching) {
    const disabled = p.cheer > 0;
    if (disabled !== lastCheerDisabled) {
      lastCheerDisabled = disabled;
      cheer.disabled = disabled;
    }
    const ct = p.cheer > 0 ? "♥ " + Math.ceil(p.cheer) + "s" : "♥ 撒爱心";
    if (ct !== lastCheerText) {
      lastCheerText = ct;
      cheer.textContent = ct;
    }
  }
  if (prev && prev.round === frame.round) {
    const before = prev.party;
    if (p.feasts > before.feasts) {
      feastUntil = performance.now() + 1550;
      cue("feast");
    }
    if (p.carrier && p.carrier !== before.carrier) cue("catch");
    if (p.cheer > before.cheer) cue("cheer");
    if (p.active && !before.active) cue("ready");
  }
}
