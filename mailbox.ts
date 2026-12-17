import type { Race } from "./server";
import { pinned, pin } from "./minimap";
import { stamp } from "./parcelArt";
import {
  canUnpack,
  flightSeconds,
  pranks,
  returnWindow,
  type Prank,
} from "./parcel";
import { cue } from "./soundtrack";

type Frame = ReturnType<Race["snapshot"]>;
type Player = Frame["players"][number];
const gifts = {
  ink: ["墨汁乌贼", "泼墨减速 3 秒"],
  balloon: ["浮空气球", "下一跳飘得更高"],
  magnet: ["吸分磁铁", "吸走最多 35 分"],
  spring: ["暴走发条", "强制加速＋高跳"],
} satisfies Record<Prank, string[]>;
const dive = document.querySelector<HTMLButtonElement>("[data-act=dive]")!;
const diveSpan = dive.querySelector("span")!;
const loadout = document.querySelector<HTMLElement>("#loadout")!;
const post = document.querySelector<HTMLButtonElement>("[data-act=sendGift]")!;
const postTitle = post.querySelector("b")!;
const postSmall = post.querySelector("small")!;
const rival = document.querySelector<HTMLButtonElement>("#rival")!;
const alert = document.querySelector<HTMLElement>("#mail")!;
const alertTitle = alert.querySelector("b")!;
const alertSpan = alert.querySelector("span")!;
const progress = document.querySelector<HTMLElement>("#meter i")!;
let isTouchCached: boolean | undefined;
function touchMode() {
  return (isTouchCached ??= document.body.classList.contains("touch"));
}
let lastRivalText = "",
  lastRivalPressed = "",
  lastUnpack = false,
  lastPostMode = "",
  lastPostTitle = "",
  lastPostSmall = "",
  lastHasMail = false,
  lastAlertReturned = false,
  lastAlertTitle = "",
  lastAlertSpan = "";
let target = "";
export let selection: Prank =
  pranks.find((k) => k === localStorage.prank) ?? "ink";

function paint(container: HTMLElement, kind: Prank) {
  const canvas = container.querySelector("canvas")!;
  if (canvas.dataset.kind === kind) return;
  canvas.dataset.kind = kind;
  const c = canvas.getContext("2d")!;
  c.clearRect(0, 0, 40, 40);
  stamp(c, kind, 20, 20, 1, 0);
}
function equip(kind: Prank) {
  selection = kind;
  loadout.querySelector("b")!.textContent = "整蛊 · " + gifts[kind][0];
  loadout.querySelector("small")!.textContent = gifts[kind][1];
  for (const btn of loadout.querySelectorAll("button"))
    btn.setAttribute("aria-pressed", String(btn.dataset.kind === kind));
}
export function initMail(next: () => void) {
  rival.onclick = next;
  for (const kind of pranks) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.kind = kind;
    btn.setAttribute("aria-label", gifts[kind][0]);
    btn.title = gifts[kind].join(" · ");
    btn.innerHTML = '<canvas width="40" height="40"></canvas>';
    paint(btn, kind);
    btn.onclick = () => {
      equip(kind);
      localStorage.prank = kind;
    };
    loadout.append(btn);
  }
  equip(selection);
}

export function nextRival(frame: Frame, p: Player) {
  const ids = frame.players
    .filter((q) => q.id !== p.id)
    .map((q) => q.id)
    .sort();
  const index = ids.indexOf(pinned);
  const id = ids[index + 1] ?? "";
  pin(id);
  target = id;
}
export function mailTarget() {
  // 用户刚点排行榜时，下一帧广播前也必须采用新选择。
  return pinned || target;
}
export function updateMail(
  frame: Frame,
  p: Player | undefined,
  prev: Player | undefined,
  watching: boolean,
) {
  const hasMail = !!p?.incoming;
  if (hasMail !== lastHasMail) {
    lastHasMail = hasMail;
    alert.hidden = !hasMail;
    document.body.classList.toggle("has-mail", hasMail);
  }
  if (!p) {
    target = "";
    return;
  }
  if (pinned && !frame.players.some((q) => q.id === pinned && q !== p)) pin("");
  const other =
    frame.players.find((q) => q.id === pinned) ??
    frame.players[Math.max(0, frame.players.indexOf(p) - 1)];
  const recipient = other === p ? frame.players[1] : other;
  target = recipient.id;
  const rivalText =
    (touchMode() ? "" : "Q · ") +
    (pinned ? "锁定 " : "自动 ") +
    recipient.name +
    " ⇄";
  if (rivalText !== lastRivalText) {
    lastRivalText = rivalText;
    rival.textContent = rivalText;
  }
  const rivalPressed = String(!!pinned);
  if (rivalPressed !== lastRivalPressed) {
    lastRivalPressed = rivalPressed;
    rival.setAttribute("aria-pressed", rivalPressed);
  }
  const box = p.incoming;
  const urgent = !!box && !box.returned && box.remaining <= returnWindow;
  const unpack = canUnpack(p, frame.platforms);
  if (unpack !== lastUnpack) {
    lastUnpack = unpack;
    dive.classList.toggle("unpack", unpack);
    diveSpan.textContent = unpack ? "拆包" : "急坠";
  }
  const time = box ? Math.ceil(box.remaining * 10) / 10 : 0;
  paint(post, box?.kind ?? p.prank);
  const blocked = recipient.immunity > 0 || !!recipient.incoming;
  const ready = p.giftCooldown <= 0 && frame.remaining > 2 && !blocked;
  const mode = box
    ? urgent
      ? "return"
      : "catch"
    : ready
      ? "ready"
      : "charging";
  if (mode !== lastPostMode) {
    lastPostMode = mode;
    post.dataset.mode = mode;
  }
  const nextPostTitle = box
    ? urgent
      ? "退回！"
      : "减半签收"
    : gifts[p.prank][0];
  if (nextPostTitle !== lastPostTitle) {
    lastPostTitle = nextPostTitle;
    postTitle.textContent = nextPostTitle;
  }
  const nextPostSmall = box
    ? time.toFixed(1) + "s"
    : frame.remaining <= 2
      ? "封箱中"
      : p.giftCooldown > 0
        ? "冷却 " + Math.ceil(p.giftCooldown) + "s"
        : blocked
          ? "对方免打扰"
          : recipient.mirror
            ? "对方有反射镜"
            : recipient.shield
              ? "对方有护盾"
              : "→ " + recipient.name;
  if (nextPostSmall !== lastPostSmall) {
    lastPostSmall = nextPostSmall;
    postSmall.textContent = nextPostSmall;
  }
  if (!watching && p.prank !== selection) {
    equip(p.prank);
    localStorage.prank = p.prank;
  }
  if (!watching && prev?.id === p.id) {
    if (p.returns > prev.returns || p.unpacked > prev.unpacked) cue("prize");
    else if (box && !prev.incoming) cue("ready");
    else if (urgent && prev.incoming && prev.incoming.remaining > returnWindow)
      cue("catch");
    else if (p.sentGifts > prev.sentGifts) cue("vote");
  }
  if (!box) return;
  const sender = frame.players.find((q) => q.id === box.from);

  if (alert.dataset.mode !== mode) alert.dataset.mode = mode;
  if (box.returned !== lastAlertReturned) {
    lastAlertReturned = box.returned;
    alert.classList.toggle("returned", box.returned);
  }
  paint(alert, box.kind);
  const nextAlertTitle =
    (sender?.name ?? "对手") +
    (box.returned ? " 退回 " : " 寄来 ") +
    gifts[box.kind][0];
  if (nextAlertTitle !== lastAlertTitle) {
    lastAlertTitle = nextAlertTitle;
    alertTitle.textContent = nextAlertTitle;
  }
  const key = touchMode() ? "点快递" : "按 F";
  const nextAlertSpan = watching
    ? p.name + " 收件中"
    : urgent
      ? key + (unpack ? "退回 · ↓ 拆包" : "退回 · 跳起可拆")
      : box.returned
        ? key + " 减半，不能再退"
        : key + " 减半 · 等金色退回";
  if (nextAlertSpan !== lastAlertSpan) {
    lastAlertSpan = nextAlertSpan;
    alertSpan.textContent = nextAlertSpan;
  }
  progress.style.transform =
    "translateX(" + (1 - box.remaining / flightSeconds) * 100 + "%)";
}
