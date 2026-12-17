import { beep, setMusic, setSound, syncMusic } from "./soundtrack";
import { adorn, worn, wardrobe } from "./wardrobe";
import { festival } from "./festival";
import { scenery, runnerSprite } from "./track";
import { preview, updateParty, initParty, partyKey, feastUntil } from "./night";
import { capture, playClip } from "./replay";
import { pin, pinned } from "./minimap";
import {
  initMail,
  nextRival,
  mailTarget,
  selection,
  updateMail,
} from "./mailbox";
import { inkSplash } from "./parcelArt";
import {
  initWeather,
  previewSky,
  updateForecast,
  weatherGuide,
} from "./forecast";
import "./index.css";
import styles from "./game.module.less";
document.body.classList.add(styles.game);
import QRCode from "qrcode";
import { cat, sky, roof, prop, colors } from "./art";
import type { Race } from "./server";
import { cupRank, records, updateCup } from "./cup";
import { effects, drawEffects } from "./effects";
type Frame = ReturnType<Race["snapshot"]> & { lan: string };
type Player = Frame["players"][number];
const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const canvas = $<HTMLCanvasElement>("#scene"),
  c = canvas.getContext("2d", { alpha: false })!,
  input = $<HTMLInputElement>("input"),
  start = $<HTMLButtonElement>("#start"),
  dialog = $<HTMLDialogElement>("dialog"),
  board = $("section");
const watchBtn = $<HTMLButtonElement>("#watch"),
  footerEl = $("footer"),
  mainEl = $("main"),
  exitBtn = $<HTMLButtonElement>("#exit"),
  hudEl = $("#hud"),
  statusEl = $("#status"),
  statusSpan = $("#status span"),
  msgEl = $("#msg"),
  scoreEl = $("strong"),
  zoneEl = $("#zone"),
  hudSpan = $("#hud span"),
  dashSpan = $("[data-act=dash] span"),
  useBtn = $<HTMLButtonElement>("[data-act=use]"),
  useSpan = $("[data-act=use] span");
let viewW = 0,
  viewH = 0;
function syncSize() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  viewW = w;
  viewH = h;
  const ratio = w / h;
  const cw = Math.round(
      me
        ? Math.min(930, Math.max(340, ratio * 355))
        : Math.min(970, Math.max(205, ratio * 344)),
    ),
    ch = Math.round(cw / ratio);
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
    c.imageSmoothingEnabled = false;
  }
}
new ResizeObserver(syncSize).observe(canvas);
addEventListener("resize", syncSize);
addEventListener("orientationchange", syncSize);
const touchDevice =
  matchMedia("(pointer: coarse)").matches ||
  (navigator.maxTouchPoints > 0 && Math.min(innerWidth, innerHeight) <= 600);
document.body.classList.toggle("touch", touchDevice);
if (touchDevice) start.textContent = "横屏开跑";
let autoFullscreen = false;
const orientation = screen.orientation as
  | (ScreenOrientation & {
      lock?: (direction: "landscape") => Promise<void>;
    })
  | undefined;

async function enterLandscape() {
  // 在开始按钮的用户手势内请求全屏。方向锁不可用时由 CSS 接管。
  if (!touchDevice) return;
  try {
    if (!document.fullscreenElement && document.fullscreenEnabled) {
      await document.documentElement.requestFullscreen();
      autoFullscreen = true;
    }
    if (joining || watching) await orientation?.lock?.("landscape");
    if (!joining && !watching) leaveLandscape();
  } catch {
    // 部分浏览器只允许页面内横屏。
  }
}
function leaveLandscape() {
  if (!touchDevice) return;
  try {
    orientation?.unlock?.();
  } catch {
    /* 无方向锁权限 */
  }
  if (autoFullscreen && document.fullscreenElement)
    void document.exitFullscreen().catch(() => {});
  autoFullscreen = false;
}
const paths = {
  invite:
    "M2 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2 M14 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M20 7v6m-3-3h6",
  full: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  sound: "M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8M19 5q7 7 0 14",
  mute: "M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6",
  trophy:
    "M6 3h12v6a6 6 0 0 1-12 0zM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-5 0h10",
  shuffle: "M4 4h16v16H4z M8 8h.2m7.8 0h.2M12 12h.2M8 16h.2m7.8 0h.2",
};
function icon(k: keyof typeof paths) {
  return (
    '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[k] +
    '"/></svg>'
  );
}
$("#invite").innerHTML = icon("invite") + "邀请好友";
let distanceBoard = false,
  watching = false;
function boardTitle() {
  $(".heading").innerHTML =
    icon("trophy") + (distanceBoard ? "距离榜" : "积分榜") + " ⇄";
}
boardTitle();
$(".heading").onclick = () => {
  distanceBoard = !distanceBoard;
  boardTitle();
};
$("#watch").onclick = () => {
  watching = true;
  setMusic(sound);
  send("watch");
  void enterLandscape();
};
$("#shuffle").innerHTML = icon("shuffle");
$("#full").innerHTML = icon("full");
$("#full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen?.();
let sound = localStorage.mute !== "1";
setSound(sound);
function volume() {
  $("#sound").innerHTML = icon(sound ? "sound" : "mute");
}
volume();
$("#sound").onclick = () => {
  sound = !sound;
  localStorage.mute = sound ? "0" : "1";
  volume();
  setSound(sound);
  setMusic(sound);
  beep(400, 800);
};
let color = Number(localStorage.skin) || 0;
let outfit = worn();
$("#album").onclick = () => {
  wardrobe(color);
  dialog.showModal();
};
$("#replay").onclick = () => playClip(dialog);
dialog.addEventListener("close", () => {
  outfit = worn();
});
function avatar(el: HTMLCanvasElement, n: number) {
  const a = el.getContext("2d")!;
  a.clearRect(0, 0, 80, 66);
  cat(a, 40, 33, n, 5, 0, true);
}
avatar($("#face"), color);
$("#skin").onclick = () => {
  color = (color + 1) % 6;
  avatar($("#face"), color);
  beep(330, 500);
};
function randomName() {
  return (
    ["布丁", "飞天", "芝士", "闪电", "奶油", "暴走"][
      Math.floor(Math.random() * 6)
    ] +
    "喵" +
    Math.floor(10 + 90 * Math.random())
  );
}
input.value = localStorage.nickname || randomName();
$("#shuffle").onclick = () => {
  input.value = randomName();
  beep(510, 820);
};
let state: Frame | undefined,
  ws: WebSocket,
  joining = false,
  at = 0,
  rankKey = "",
  me: Player | undefined;
type RankRow = {
  row: HTMLButtonElement;
  em: HTMLElement;
  b: HTMLElement;
  order: string;
  rank: string;
  val: string;
  holder: boolean;
  pinned: boolean;
  receiving: boolean;
};
const rankRows = new Map<string, RankRow>();
let lastWatchHidden = watchBtn.hidden,
  lastFooterHidden = footerEl.hidden,
  lastWatchingClass = false,
  lastPlayingClass = false,
  lastStatusOk = false,
  lastStatusText = "",
  lastMsgText = "",
  lastScoreText = "",
  lastZoneText = "",
  lastHudText = "",
  lastDashText = "",
  lastUseReady = false,
  lastUseText = "";
type Pred = {
  at: number;
  baseJumps: number;
  baseDiving: boolean;
  baseDash: number;
  y: number;
  vy: number;
  jumps: number;
  diving: boolean;
  dash: number;
};
let pred: Pred | undefined;
const items = {
  boost: "加速",
  shield: "护盾",
  trap: "黏胶陷阱",
  ice: "冰冻",
  mirror: "反射镜",
  vacuum: "吸星铃",
  "": "使用道具",
};
function show(html: string) {
  $("article").innerHTML = html;
  dialog.showModal();
  dialog.scrollTop = 0;
}
$("#close").onclick = () => dialog.close();
$("#help").onclick = () => {
  show(
    `<h2>天台气象台</h2>
    每轮两次变天。先预警 2.5 秒，再持续 8 秒。屋顶的橙色虚线代表即将启动的陷阱，实心陷阱已经生效。<div id="weather-guide"></div>
    <h2>整蛊快递</h2>
    点排行榜锁定对手，再点取消。按 Q 或点榜下昵称也能换人。未锁定时寄给前一名，领跑时寄给第二名。
    <p><b>按 F 寄出，按 R 或点 ↻ 换包</b><br>
    墨汁乌贼　泼墨让对手减速 3 秒<br>
    浮空气球　下一跳飘得更高，可急坠脱身<br>
    吸分磁铁　转走对手最多 35 分<br>
    暴走发条　突然加速、高跳，小心帮人超车！</p>
    <b>收到快递时，还是按 F 或点快递键</b><br>
    提前按可减半，等进度条变金再按可退回。退回的快递不能再退。也能在到达时用冲刺或护盾挡掉。
    <p><b>空中拆包</b>　原件变金时，在空中按 ↓ 或 S 急坠。墨汁拆出冰冻、气球拆出吸星铃、磁铁拆出反射镜、发条拆出加速。已有道具就保留它并加 20 分。先看落点，小心掉坑！</p>
    <p>入场 3 秒后可寄出，冷却 9 秒。摘星、精准飞跃各缩短 1 秒。最后 2 秒封箱。换包不影响冷却。</p>
    <h2>屋顶夜市</h2>` +
      "<b>金鱼争夺</b>　碰到金鱼后每秒 +12，保护圈消失后可近身冲刺夺鱼。受伤、落坑会丢鱼。<p><b>飞龙食堂</b>　捡饭团 +8，喂饱飞龙全员 +30 并加速。</p><b>月球蹦床</b>　低重力三段跳，月亮 +6，间隔不超过两秒每连吃 5 枚再加 25 分。<p>倒数 12 至 2 秒，点选或按 1、2 投票决定下一轮。观战按 C 或点撒爱心，全场可捡，每颗 +10。</p><b>急坠（↓ 或 S）</b>　高空急坠，落在新屋顶青色标记上 +12，冲刺冷却减 1 秒。<p>退出后可看回放、穿戴集章册里的装扮。</p><h2>得分与操作</h2>每轮 30 秒，积分最高者夺冠，赛道不停。<br>每米 1 分，金币 5 分，高空星星 30 分。<br>低空擦过尖刺得 20 分，每三连加速，受伤或掉坑断连。<br>蓝绿色箭头可加速，金币与精准双倍轮流登场。<p>小地图向右为前方，金圈标出自己。点击对手昵称锁定距离，再点取消。点榜头切换积分和距离。</p><b>本机各模式最高分</b><br>" +
      records() +
      "<p>完整参赛后记录成绩。</p><br>空格、点赛道或按右侧跳跃键起跳，空中再按一次二段跳。<br>避开尖刺，跳过屋顶间隙。掉落会自动救回。<p><b>冲刺（左下按钮或 Shift）</b>　短暂无敌，冷却 5 秒。<br>每攒 5 枚金币，自动获得加速。</p><b>使用道具（左下按钮或 E）</b><br>⚡ 加速　快速超车<br>❄ 冰冻　减速指定对手，目标跟随快递<br>◎ 吸星　4 秒内吸收附近的金币和星星<br>◇ 反射镜　6 秒内反弹一次冰冻或快递<br>◆ 护盾　抵挡一次攻击或尖刺<br>▼ 陷阱　给身后的对手留下黏胶<p>点击昵称左侧的猫咪可以换色。<br>联机比赛持续进行，打开说明时也会继续跑。</p>",
  );
  weatherGuide();
};
$("#invite").onclick = () => {
  const url = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
    ? state?.lan
    : location.origin;
  if (!url) {
    show("等待主机连接…");
    return;
  }
  show(
    '<h2>邀请好友</h2>连接同一局域网，扫码或打开下方网址<canvas></canvas><input readonly aria-label="联机网址">',
  );
  const link = $<HTMLInputElement>("article input");
  link.value = url;
  link.onclick = () => link.select();
  void QRCode.toCanvas($<HTMLCanvasElement>("article canvas"), url, {
    width: 204,
  });
};
function send(type: string) {
  if (ws.readyState === 1)
    ws.send(
      JSON.stringify(
        type === "join"
          ? {
              type,
              name: input.value,
              color,
              cosmetic: outfit,
              prank: selection,
            }
          : type === "sendGift" || type === "use"
            ? { type, target: mailTarget() || undefined }
            : { type },
      ),
    );
}
$("form").onsubmit = (e) => {
  e.preventDefault();
  if (start.disabled) return;
  input.value = input.value.trim() || randomName();
  input.blur();
  localStorage.nickname = input.value;
  localStorage.skin = color;
  joining = true;
  setMusic(sound);
  void enterLandscape();
  send("join");
  beep(240, 900, 0.28);
};
$("#exit").onclick = () => {
  joining = false;
  if (watching) send("unwatch");
  watching = false;
  pin("");
  leaveLandscape();
  send("leave");
};
function update(frame: Frame) {
  const prev = me;
  const previous = state;
  state = frame;
  at = performance.now();
  const live = frame.players.some((p) => !p.bot);
  if (watching && !live) {
    watching = false;
    leaveLandscape();
  }
  me = watching
    ? frame.players[0]
    : frame.players.find((p) => p.id === frame.id);
  if (pred) {
    if (
      !me ||
      watching ||
      at - pred.at > 150 ||
      me.speed === 0 ||
      me.jumps !== pred.baseJumps ||
      me.diving !== pred.baseDiving ||
      me.dash > pred.baseDash
    ) {
      pred = undefined;
    }
  }
  const watchHidden = !live || !!me;
  if (watchHidden !== lastWatchHidden) {
    lastWatchHidden = watchHidden;
    watchBtn.hidden = watchHidden;
  }
  if (watching !== lastFooterHidden) {
    lastFooterHidden = watching;
    footerEl.hidden = watching;
  }
  if (watching !== lastWatchingClass) {
    lastWatchingClass = watching;
    document.body.classList.toggle("watching", watching);
  }
  capture(frame, me?.id);
  updateParty(frame, previous, me, watching);
  updateForecast(frame, !!me);
  updateCup(frame, me, watching, previous, beep);
  updateMail(frame, me, prev, watching);
  effects(frame, previous, me);
  const playing = !!me;
  if (playing !== lastPlayingClass) {
    lastPlayingClass = playing;
    mainEl.hidden = playing;
    exitBtn.hidden = hudEl.hidden = !playing;
    document.body.classList.toggle("playing", playing);
    syncSize();
  }
  if (!lastStatusOk) {
    lastStatusOk = true;
    statusEl.classList.add("ok");
  }
  const statusText = frame.players.filter((p) => !p.bot).length + " 人在跑";
  if (statusText !== lastStatusText) {
    lastStatusText = statusText;
    statusSpan.textContent = statusText;
  }
  start.disabled = false;
  const rows = distanceBoard
    ? frame.players
    : [...frame.players].sort((a, b) => b.score - a.score);
  // 只在名单变化时重建按钮，避免名次交替时吞掉正在进行的点名手势。
  const key = JSON.stringify([frame.id, rows.map((p) => p.id).sort()]);
  if (key !== rankKey) {
    rankKey = key;
    rankRows.clear();
    board.replaceChildren();
    rows.forEach((p) => {
      const row = document.createElement("button");
      row.title = "点击锁定快递、冰冻和距离追踪，再点取消";
      row.onclick = () => {
        if (me && state && !watching) {
          pin(p.id === me.id ? "" : p.id);
          updateMail(state, me, me, false);
        }
      };
      row.className = "row" + (frame.id === p.id ? " me" : "");
      row.innerHTML =
        '<em></em><canvas width="80" height="66"></canvas><span></span><small>' +
        (p.bot ? "AI" : frame.id === p.id ? "我" : "") +
        "</small><b></b>";
      avatar(row.querySelector("canvas")!, p.color);
      row.querySelector("span")!.textContent = p.name;
      rankRows.set(p.id, {
        row,
        em: row.querySelector("em")!,
        b: row.querySelector("b")!,
        order: "",
        rank: "",
        val: "",
        holder: false,
        pinned: false,
        receiving: false,
      });
      board.append(row);
    });
  }
  rows.forEach((p, i) => {
    const entry = rankRows.get(p.id)!;
    const order = String(i);
    if (order !== entry.order) {
      entry.order = order;
      entry.row.style.order = order;
    }
    const holder = p.id === frame.party.carrier;
    if (holder !== entry.holder) {
      entry.holder = holder;
      entry.row.classList.toggle("holder", holder);
    }
    const isPinned = p.id === pinned;
    if (isPinned !== entry.pinned) {
      entry.pinned = isPinned;
      entry.row.classList.toggle("pinned", isPinned);
    }
    const receiving = !!p.incoming;
    if (receiving !== entry.receiving) {
      entry.receiving = receiving;
      entry.row.classList.toggle("receiving", receiving);
    }
    const rank = String(distanceBoard ? i + 1 : cupRank(rows, p));
    if (rank !== entry.rank) {
      entry.rank = rank;
      entry.em.textContent = rank;
    }
    const val = distanceBoard
      ? Math.max(0, Math.floor(p.x / 10)) + "m"
      : p.score + "分";
    if (val !== entry.val) {
      entry.val = val;
      entry.b.textContent = val;
    }
  });
  const msgText =
    me && !me.incoming ? me.mail || frame.party.announcement || me.msg : "";
  if (msgText !== lastMsgText) {
    lastMsgText = msgText;
    msgEl.textContent = msgText;
  }
  if (me) {
    if (
      prev?.id === me.id &&
      (me.stars > prev.stars ||
        me.perfect > prev.perfect ||
        me.stormPlays > prev.stormPlays)
    )
      beep(620, 1830, 0.28);
    else if (prev?.id === me.id && me.coins > prev.coins) beep(810, 1450);
    if (prev && me.slow > prev.slow) beep(215, 70, 0.25);
    if (me.item && me.item !== prev?.item) beep(550, 1280, 0.2);
    const scoreText = me.score + " 分";
    if (scoreText !== lastScoreText) {
      lastScoreText = scoreText;
      scoreEl.textContent = scoreText;
    }
    const level = stage(me.x);
    const zoneText =
      "第 " +
      (level + 1) +
      " 关 · " +
      zones[level % 3] +
      " · " +
      Math.max(0, Math.floor(me.x / 10)) +
      "m";
    if (zoneText !== lastZoneText) {
      lastZoneText = zoneText;
      zoneEl.textContent = zoneText;
    }
    const hudText =
      "第 " +
      cupRank(frame.players, me) +
      " 名　● " +
      me.coins +
      "　" +
      (me.mirror
        ? "反弹 " + Math.ceil(me.mirror) + "s"
        : me.vacuum
          ? "吸星 " + Math.ceil(me.vacuum) + "s"
          : me.shield
            ? "护盾 " + Math.ceil(me.shield) + "s"
            : me.slow
              ? "减速"
              : me.boost
                ? "加速"
                : "");
    if (hudText !== lastHudText) {
      lastHudText = hudText;
      hudSpan.textContent = hudText;
    }
    // 雷暴剩余时间可能短于冷却时间，只有两者重叠的部分按双倍计算。
    const { weather } = frame;
    const saved =
      weather.kind === "storm" && weather.phase === "active"
        ? Math.min(weather.remaining, me.cooldown / 2)
        : 0;
    const dashText = me.cooldown
      ? "冷却 " + Math.ceil(me.cooldown - saved) + "s"
      : "冲刺";
    if (dashText !== lastDashText) {
      lastDashText = dashText;
      dashSpan.textContent = dashText;
    }
    const useReady = !!me.item;
    if (useReady !== lastUseReady) {
      lastUseReady = useReady;
      useBtn.classList.toggle("ready", useReady);
    }
    const useText = items[me.item];
    if (useText !== lastUseText) {
      lastUseText = useText;
      useSpan.textContent = useText;
    }
  } else {
    if (lastDashText !== "冲刺") {
      lastDashText = "冲刺";
      dashSpan.textContent = "冲刺";
    }
    if (lastUseText !== items[""]) {
      lastUseText = items[""];
      useSpan.textContent = items[""];
    }
  }
}
function connect() {
  ws = new WebSocket("ws://" + location.host);
  ws.onopen = () => {
    if (joining) send("join");
    else if (watching) send("watch");
  };
  ws.onmessage = (e) => update(JSON.parse(e.data));
  ws.onclose = () => {
    syncMusic("fish", 0, false);
    start.disabled = true;
    if (lastStatusOk) {
      lastStatusOk = false;
      statusEl.classList.remove("ok");
    }
    if (lastStatusText !== "重连中") {
      lastStatusText = "重连中";
      statusSpan.textContent = "重连中";
    }
    pred = undefined;
    setTimeout(connect, 950);
  };
}
initParty(send);
initWeather();
function nextTarget() {
  if (me && state && !watching) {
    nextRival(state, me);
    updateMail(state, me, me, false);
  }
}
initMail(nextTarget);
connect();
function projectY(
  p: Player,
  dt: number,
  platforms: Frame["platforms"],
  lunar: boolean,
  activeWeather: string | undefined,
  diving: boolean,
  y0: number,
  vy0: number,
) {
  if (p.speed === 0 || (vy0 === 0 && p.jumps === 0)) return y0;
  const g =
    (lunar ? 1080 : 1550) *
    (p.balloon > 0 && !diving ? 0.7 : 1) *
    (diving
      ? 1
      : activeWeather === "typhoon"
        ? 0.62
        : activeWeather === "meteor"
          ? 1.3
          : 1);
  let y = y0 + vy0 * dt - 0.5 * g * dt * dt;
  const x = p.x + p.speed * dt;
  if (vy0 - g * dt <= 0) {
    const plat = platforms.find((v) => x >= v.x && x <= v.x + v.w);
    if (plat && y0 >= plat.y && y <= plat.y) y = plat.y;
  }
  if ((lunar || p.balloon > 0 || p.spring > 0 || activeWeather === "typhoon") && y > 300) {
    y = 300;
  }
  return y;
}
function action(type: string) {
  if (!me || watching || dialog.open) return;
  send(type === "sendGift" && me.incoming ? "catchGift" : type);
  const now = performance.now();
  const lunar = !!(state?.party.kind === "moon" && state.party.active);
  const activeWeather =
    state?.weather.phase === "active" ? state.weather.kind : undefined;
  const curJumps = pred ? pred.jumps : me.jumps;
  const curDiving = pred ? pred.diving : me.diving;
  const curDash = pred ? pred.dash : me.dash;
  const dtCur = pred
    ? Math.max(0, Math.min(0.1, (now - pred.at) / 1000))
    : Math.max(0, Math.min(0.1, (now - at) / 1000));
  const curY =
    state && me.speed > 0
      ? projectY(
          me,
          dtCur,
          state.platforms,
          lunar,
          activeWeather,
          curDiving,
          pred ? pred.y : me.y,
          pred ? pred.vy : me.vy,
        )
      : me.y;
  const curVy = pred ? pred.vy : me.vy;
  if (type === "dive" && curJumps > 0 && !curDiving) {
    beep(670, 100, 0.16);
    if (me.speed > 0) {
      pred = {
        at: now,
        baseJumps: me.jumps,
        baseDiving: me.diving,
        baseDash: me.dash,
        y: curY,
        vy: -950,
        jumps: curJumps,
        diving: true,
        dash: curDash,
      };
    }
  }
  if (type === "jump" && !curDiving && curJumps < (lunar ? 3 : 2)) {
    beep(300 + curJumps * 150, 850);
    if (me.speed > 0) {
      let vy = lunar
        ? [565, 470, 380][curJumps]
        : curJumps === 0
          ? 615
          : 550;
      if (activeWeather === "blizzard") vy *= 0.88;
      if (me.balloon > 0 && curJumps === 0) vy *= 1.2;
      if (me.spring > 0) vy *= 1.15;
      pred = {
        at: now,
        baseJumps: me.jumps,
        baseDiving: me.diving,
        baseDash: me.dash,
        y: curY,
        vy,
        jumps: curJumps + 1,
        diving: false,
        dash: curDash,
      };
    }
  }
  if (type === "dash" && !me.cooldown) {
    beep(120, 960, 0.2);
    if (me.speed > 0) {
      pred = {
        at: now,
        baseJumps: me.jumps,
        baseDiving: me.diving,
        baseDash: me.dash,
        y: curY,
        vy: curVy,
        jumps: curJumps,
        diving: curDiving,
        dash: 0.55,
      };
    }
  }
  if (type === "use" && me.item) beep(800, 300);
}
window.onkeydown = (e) => {
  if (e.repeat || dialog.open || !me) return;
  partyKey(e.code);
  if (e.code === "KeyQ") nextTarget();
  const type = (
    {
      Space: "jump",
      ShiftLeft: "dash",
      ShiftRight: "dash",
      KeyE: "use",
      KeyF: "sendGift",
      KeyR: "cycleGift",
      KeyS: "dive",
      ArrowDown: "dive",
      ArrowUp: "jump",
    } as Record<string, string>
  )[e.code];
  if (type) {
    e.preventDefault();
    action(type);
  }
};
canvas.onpointerdown = (e) => {
  if (me && !watching && !dialog.open) {
    e.preventDefault();
    action("jump");
  }
};
document.querySelectorAll<HTMLButtonElement>("[data-act]").forEach((el) => {
  el.onpointerdown = (e) => {
    e.preventDefault();
    el.classList.add("pressed");
    action(el.dataset.act!);
  };
  const clear = () => el.classList.remove("pressed");
  el.addEventListener("pointerup", clear);
  el.addEventListener("pointercancel", clear);
  el.addEventListener("pointerleave", clear);
  el.onclick = (e) => {
    if (!e.detail) action(el.dataset.act!);
  };
});
const names = document.createElement("div");
names.id = "names";
canvas.after(names);
const labelRects: { x: number; y: number }[] = [];
const nameTags: {
  el: HTMLElement;
  text: string;
  color: string;
  transform: string;
}[] = [];
const zones = ["落日天台", "月光街区", "极光之城"];
function stage(x: number) {
  return Math.max(0, Math.floor(x / 5000));
}
function render(now: number) {
  const t = now / 1000,
    dt = Math.max(0, Math.min(0.1, (now - at) / 1000));
  if (!viewW || !viewH) syncSize();
  const width = viewW,
    height = viewH;
  if (!width || !height) {
    requestAnimationFrame(render);
    return;
  }
  const w = canvas.width,
    h = canvas.height;
  const base = Math.round(h * (me ? 0.72 : 0.8)),
    cam = me ? (me.x + me.speed * dt) * 0.5 - w * 0.28 : 0;

  let visible = 0;
  if (!me || !state) {
    sky(c, w, h, cam, t);
    previewSky(c, w, h, t);
    festival(c, w, h, cam, t, preview, 0.4, false, true);
    const cut = Math.round(w * 0.76);
    roof(c, -5, base, cut + 5, h);
    roof(c, cut + Math.round(w * 0.078), base - 13, w, h);
    const s = Math.max(1, Math.round(Math.min(w / 220, h / 158)));
    cat(c, w * 0.18, base, 1, s, Math.round(t * 8) % 2);
    cat(c, w * 0.36, base, color, s, Math.round(t * 9) % 2);
    adorn(c, w * 0.36, base, s, outfit);
    cat(c, w * 0.57, base - 10 - Math.abs(Math.sin(t * 2)) * 19, 2, s, 1);
    for (let i = 0; i < 3; i++)
      prop(c, w * 0.64 + i * w * 0.051, base - 11 - i * 9, "coin", t);
    prop(c, w * 0.91, base - 28, "box", t);
  } else {
    scenery(c, state, base, cam, t, now < feastUntil, me.jumps > 0, dt);
    drawEffects(c, w, h, base, cam, t);
    let topScore = 0;
    for (let i = 0; i < state.players.length; i++) {
      if (state.players[i].score > topScore) topScore = state.players[i].score;
    }
    const lunar = state.party.kind === "moon" && state.party.active;
    const activeWeather =
      state.weather.phase === "active" ? state.weather.kind : undefined;
    labelRects.length = 0;
    const drawPlayer = (p: Player) => {
      const isMe = p === me;
      const pDt = isMe && pred ? Math.max(0, Math.min(0.1, (now - pred.at) / 1000)) : dt;
      const py = projectY(
        p,
        pDt,
        state!.platforms,
        lunar,
        activeWeather,
        isMe && pred ? pred.diving : p.diving,
        isMe && pred ? pred.y : p.y,
        isMe && pred ? pred.vy : p.vy,
      );
      const x = (p.x + p.speed * dt) / 2 - cam,
        y = base - py / 2;
      if (x < 0 || x > w) return;
      if (isMe && pred) {
        const viewMe = {
          ...p,
          vy: pred.vy,
          jumps: pred.jumps,
          diving: pred.diving,
          dash: pred.dash,
        };
        runnerSprite(c, state!, viewMe, x, y, t);
      } else {
        runnerSprite(c, state!, p, x, y, t);
      }
      const lx = Math.max(36, Math.min(width - 36, (x * width) / w));
      let ly = Math.round(((y - (p.cosmetic ? 29 : 23)) * height) / h) - 21;
      while (
        labelRects.some(
          (l) => Math.abs(l.x - lx) < 78 && Math.abs(l.y - ly) < 21,
        )
      )
        ly -= 22;
      ly = Math.max(2, ly);
      labelRects.push({ x: lx, y: ly });
      let tag = nameTags[visible];
      if (!tag) {
        const el = document.createElement("span");
        names.appendChild(el);
        tag = { el, text: "", color: "", transform: "" };
        nameTags.push(tag);
      }
      visible++;
      const label =
        (p.id === pinned ? "◎ " : "") +
        (p.score === topScore && p.score > 0 ? "♛ " : "") +
        (p.id === state!.id ? "▼ 我" : p.name);
      if (tag.text !== label) {
        tag.text = label;
        tag.el.textContent = label;
      }
      const col = isMe
        ? "#ffdf57"
        : p.id === pinned
          ? "#57ffe5"
          : colors[p.color];
      if (tag.color !== col) {
        tag.color = col;
        tag.el.style.color = col;
      }
      const tf =
        "translate(" + Math.round(lx) + "px," + ly + "px) translateX(-50%)";
      if (tag.transform !== tf) {
        tag.transform = tf;
        tag.el.style.transform = tf;
      }
    };
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p !== me) drawPlayer(p);
    }
    drawPlayer(me);
    if (me.ink > 0) inkSplash(c, w, h, t, me.ink);
  }
  while (nameTags.length > visible) {
    nameTags.pop()!.el.remove();
  }
  requestAnimationFrame(render);
}
requestAnimationFrame(render);
