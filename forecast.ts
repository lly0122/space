import type { Race } from "./server";
import {
  hazards,
  skies,
  type HazardKind,
  type WeatherFrame,
  type WeatherKind,
} from "./weather";
import { drawWeather, weatherIcon } from "./weatherArt";
import { hazardIcon } from "./hazardArt";
import { cue } from "./soundtrack";
import type { C } from "./art";

const forecasts = {
  gale: [
    "顺风急流",
    "腾空提速 · 急坠刹车",
    "地面快 16%，空中快 30%。急坠能减速，别冲过屋顶。",
  ],
  sand: [
    "逆风沙暴",
    "逆风减速 · 跳起提速",
    "地面慢 16%，空中反而快 8%。连续跳跃摆脱逆风。",
  ],
  storm: [
    "雷暴雨",
    "冲刺冷却恢复翻倍",
    "跑速降低 6%，冲刺冷却恢复速度翻倍。瞄准电板冲刺。",
  ],
  blizzard: [
    "暴风雪",
    "冰面加速 · 起跳变低",
    "地面快 18%，起跳速度降低 12%。留好下一跳补高度。",
  ],
  typhoon: [
    "龙卷风",
    "升力增强 · 急坠脱身",
    "地面慢 10%，空中快 12%，重力减弱 38%。急坠可破风。",
  ],
  meteor: [
    "流星雨",
    "贴地加速 · 下落加快",
    "地面快 13%，重力增强 30%。贴地跑能避开悬空火球。",
  ],
} satisfies Record<WeatherKind, string[]>;

const obstacles = {
  bolt: ["雷电地板", "跳过避险，或冲刺穿过拿 18 分。"],
  sand: ["流沙", "踩中减速 1.5 秒。跳过或冲刺脱身。"],
  vent: ["风口", "踩中被弹起，从高处急坠压住风口拿 18 分。"],
  meteor: ["火流星", "贴地通过，或空中冲刺撞碎拿 18 分。"],
} satisfies Record<HazardKind, string[]>;

const panel = document.querySelector<HTMLElement>("#forecast")!;
const demo = document.querySelector<HTMLButtonElement>("#weather-demo")!;
const icon = panel.querySelector("canvas")!;
const title = panel.querySelector("b")!;
const detail = panel.querySelector("small")!;
const timer = panel.querySelector("time")!;
const bar = panel.querySelector("i")!;
let preview: WeatherFrame | undefined;
let lastTimerText = "";
function paint(canvas: HTMLCanvasElement, kind: WeatherKind) {
  const c = canvas.getContext("2d")!;
  c.clearRect(0, 0, canvas.width, canvas.height);
  weatherIcon(c, kind, canvas.width / 2, canvas.height / 2);
}

// 大厅可逐个试看，不会改动局域网其他人的天气或赛程。
export function initWeather() {
  const canvas = demo.querySelector("canvas")!;
  paint(canvas, "storm");
  demo.onclick = () => {
    const kind = skies[preview ? skies.indexOf(preview.kind) + 1 : 0];
    preview = kind
      ? { kind, phase: "active", remaining: 4, duration: 8 }
      : undefined;
    demo.querySelector("b")!.textContent = kind
      ? forecasts[kind][0]
      : "天气预览";
    demo.querySelector("small")!.textContent = kind ? forecasts[kind][1] : "";
    paint(canvas, kind ?? "storm");
  };
}

export function previewSky(c: C, w: number, h: number, t: number) {
  if (preview) drawWeather(c, w, h, 0, t, preview);
}

export function updateForecast(
  frame: ReturnType<Race["snapshot"]>,
  playing: boolean,
) {
  const { weather } = frame;
  const { kind, phase, remaining, duration } = weather;
  panel.hidden = !playing || phase === "clear";
  if (panel.hidden) {
    panel.dataset.phase = "clear";
    return;
  }
  const warning = phase === "warning";
  if (panel.dataset.phase !== phase || panel.dataset.sky !== kind) {
    panel.dataset.phase = phase;
    panel.dataset.sky = kind;
    paint(icon, kind);
    title.textContent = forecasts[kind][0];
    detail.textContent = forecasts[kind][1];
    cue(warning ? "forecast" : "weather");
  }
  const timerText = warning
    ? (Math.ceil(remaining * 10) / 10).toFixed(1) + "s 后"
    : Math.ceil(remaining) + "s";
  if (timerText !== lastTimerText) {
    lastTimerText = timerText;
    timer.textContent = timerText;
  }
  bar.style.transform = "scaleX(" + remaining / duration + ")";
}

export function weatherGuide() {
  const list = document.querySelector<HTMLElement>("#weather-guide")!;
  function row(name: string, text: string) {
    const entry = document.createElement("div");
    const canvas = document.createElement("canvas");
    canvas.width = 38;
    canvas.height = 32;
    const label = document.createElement("b");
    label.textContent = name;
    const note = document.createElement("span");
    note.textContent = text;
    entry.append(canvas, label, note);
    list.append(entry);
    return canvas.getContext("2d")!;
  }
  for (const kind of skies) {
    const [name, , description] = forecasts[kind];
    weatherIcon(row(name, description), kind, 19, 16);
  }
  const heading = document.createElement("h3");
  heading.textContent = "屋顶陷阱";
  list.append(heading);
  for (const kind of hazards) {
    const [name, description] = obstacles[kind];
    hazardIcon(row(name, description), kind, 19, 16);
  }
}
