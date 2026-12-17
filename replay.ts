import { runnerSprite, scenery } from "./track";
import type { Race } from "./server";
type Frame = ReturnType<Race["snapshot"]>;
type Moment = { frame: Frame; id: string; when: number };
type Clip = { caption: string; frames: Moment[]; priority: number };
const replay = document.querySelector<HTMLButtonElement>("#replay")!;
let recording: Moment[] = [];
let clip: Clip | undefined;
let best = { priority: 0, index: 0, title: "" };

function save() {
  if (recording.length >= 35 && (!clip || best.priority >= clip.priority)) {
    const start = Math.max(
      0,
      Math.min(
        recording.length - 140,
        best.priority ? best.index - 70 : recording.length - 140,
      ),
    );
    clip = {
      priority: best.priority,
      frames: recording.slice(start, start + 140),
      caption: best.title || "天台追逐",
    };
    replay.hidden = false;
  }
  recording = [];
  best = { priority: 0, index: 0, title: "" };
}

// 只保留当轮和上一个高光片段。利用快照重绘，避免录屏和上传。
export function capture(frame: Frame, id?: string) {
  let last = recording.at(-1);
  const entering = !last && id;
  if (
    last &&
    (!id ||
      frame.round !== last.frame.round ||
      frame.id !== last.frame.id ||
      frame.remaining > last.frame.remaining)
  ) {
    save();
    last = undefined;
  }
  if (!id) return;
  // 新的一次参赛重新评选高光，避免退出前的短暂空档覆盖精彩片段。
  if (entering && clip) clip.priority = -1;
  const now = performance.now();
  const p = frame.players.find((q) => q.id === id)!;
  const old = last?.frame.players.find((q) => q.id === id);
  const consider = (priority: number, title: string) => {
    if (priority >= best.priority)
      best = {
        priority,
        index: recording.length,
        title: p.name + " · " + title,
      };
  };
  if (last && old) {
    if (p.stormPlays > old.stormPlays) consider(9, "极限反击");
    if (p.unpacked > old.unpacked) consider(12, "空中拆包");
    if (p.returns > old.returns) consider(11, "完美退件");
    if (p.sentGifts > old.sentGifts) consider(4, "整蛊快递");
    if (frame.party.carrier === id && last.frame.party.carrier !== id)
      consider(last.frame.party.carrier ? 10 : 8, "金鱼到手");
    if (frame.party.feasts > last.frame.party.feasts) consider(7, "飞龙开饭");
    if (
      p.partyCount > old.partyCount &&
      frame.party.kind === "moon" &&
      p.partyCount % 5 === 0
    )
      consider(7, "逐月飞跃");
    if (p.perfect > old.perfect) consider(6, "精准飞跃");
    if (p.stars > old.stars) consider(5, "空中摘星");
    if (p.dash > old.dash) consider(3, "闪电冲刺");
  }
  if (last && now - last.when < 40) {
    last.frame = frame;
    if (best.index === recording.length) best.index = recording.length - 1;
  } else if (recording.length < 620) {
    recording.push({ frame, id, when: now });
  }
}

export function playClip(dialog: HTMLDialogElement) {
  if (!clip) return;
  const { frames, caption } = clip;
  const article = dialog.querySelector("article")!;
  article.innerHTML =
    '<h2></h2><canvas width="514" height="286"></canvas><div class="transport"><button>暂停</button><input aria-label="回放进度" type="range" min="0" step="1" value="0"><button>1×</button></div>';
  article.querySelector("h2")!.textContent = caption;
  dialog.classList.add("cinema");
  dialog.showModal();
  const c = article.querySelector("canvas")!.getContext("2d")!;
  const slider = article.querySelector("input")!;
  const [pause, rate] = article.querySelectorAll("button");
  let position = 0,
    speed = 1,
    index = 0,
    playing = true,
    prev = performance.now(),
    handle = 0;
  const duration = frames.at(-1)!.when - frames[0].when;
  slider.max = String(duration);
  slider.oninput = () => {
    position = Number(slider.value);
    index = 0;
  };
  pause.onclick = () => {
    playing = !playing;
    pause.textContent = playing ? "暂停" : "播放";
  };
  rate.onclick = () => {
    speed = speed === 1 ? 0.5 : 1;
    rate.textContent = speed + "×";
  };
  function draw(time: number) {
    if (playing) position += Math.min(80, time - prev) * speed;
    prev = time;
    if (position > duration) {
      position = 0;
      index = 0;
    }
    const at = position + frames[0].when;
    while (index < frames.length - 1 && frames[index + 1].when <= at) index++;
    const { frame, id, when } = frames[index];
    const focus = frame.players.find((p) => p.id === id)!;
    const dt = Math.min(0.05, Math.max(0, at - when) / 1000);
    const base = 204,
      cam = (focus.x + focus.speed * dt) / 2 - 157;
    c.lineWidth = 1;
    scenery(c, frame, base, cam, position / 1000, false, focus.jumps > 0, dt);
    const labels: { x: number; y: number; name: string; mine: boolean }[] = [];
    for (const p of [...frame.players.filter((p) => p !== focus), focus]) {
      const x = (p.x + p.speed * dt) / 2 - cam,
        y = base - (p.y + p.vy * dt) / 2;
      if (x < -18 || x > c.canvas.width + 18) continue;
      runnerSprite(c, frame, p, x, y, position / 1000);
      const lx = Math.max(44, Math.min(c.canvas.width - 44, x));
      let ly = y - 32;
      while (
        labels.some(
          (tag) => Math.abs(tag.x - lx) < 85 && Math.abs(tag.y - ly) < 16,
        )
      )
        ly -= 17;
      labels.push({ x: lx, y: ly, name: p.name, mine: p.id === id });
    }
    for (const tag of labels) {
      c.fillStyle = tag.mine ? "#ffdd54" : "#fff";
      c.textAlign = "center";
      c.font = "bold 12px sans-serif";
      c.lineWidth = 3;
      c.strokeStyle = "#251b42";
      c.strokeText(tag.name, tag.x, tag.y, 80);
      c.fillText(tag.name, tag.x, tag.y, 80);
    }
    c.fillStyle = "#201639ee";
    c.fillRect(0, 255, 514, 31);
    c.fillStyle = "#fff6db";
    c.textAlign = "left";
    c.font = "bold 14px sans-serif";
    c.fillText(
      "第 " +
        frame.round +
        " 轮   " +
        focus.score +
        " 分    " +
        (focus.mail || frame.party.announcement || focus.msg),
      12,
      275,
    );
    slider.value = String(position);
    handle = requestAnimationFrame(draw);
  }
  draw(prev);
  dialog.addEventListener(
    "close",
    () => {
      cancelAnimationFrame(handle);
      dialog.classList.remove("cinema");
    },
    { once: true },
  );
}
