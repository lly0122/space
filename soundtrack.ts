// 小节按八分音符编排，音高相对主题主音。form 决定段落次序和 30 秒内的总拍数。
type Track = {
  tonic: number;
  form: number[];
  chords: number[][];
  melody: (number | null)[][];
};
const rest = null;
const tracks: Record<"fish" | "dragon" | "moon", Track> = {
  fish: {
    tonic: 62,
    form: [0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3, 4, 5, 6, 7, 3, 0],
    chords: [
      [0, 4, 7],
      [-3, 0, 4],
      [-7, -3, 0],
      [-5, -1, 2],
      [-7, -3, 0],
      [-5, -1, 2],
      [-8, -5, -1],
      [-3, 0, 4],
    ],
    melody: [
      [4, rest, 7, 9, rest, 7, 4, 2],
      [0, 4, rest, 7, 9, rest, 12, rest],
      [9, rest, 5, 4, rest, 5, 9, 12],
      [11, 9, 7, rest, 2, rest, 2, 4],
      [5, 9, 12, rest, rest, 9, 7, 5],
      [7, rest, 11, 14, rest, 11, 9, 7],
      [4, 7, rest, 11, 7, rest, 4, 2],
      [0, rest, 4, 7, 9, 7, 4, rest],
    ],
  },
  dragon: {
    tonic: 60,
    form: [0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3, 5, 6, 0],
    chords: [
      [0, 4, 7],
      [-5, 0, 2],
      [-3, 0, 4],
      [0, 2, 7],
      [-3, 0, 4],
      [-10, -5, -3],
      [-5, -3, 2],
      [0, 4, 7],
    ],
    melody: [
      [7, 9, 12, rest, 9, 7, 4, rest],
      [2, 4, 7, rest, rest, 4, 2, 0],
      [-3, 0, 2, 4, 7, rest, 9, 7],
      [4, 2, 0, rest, rest, 2, 4, rest],
      [9, rest, 12, 14, 16, rest, 14, 12],
      [9, 7, 4, rest, 2, 4, 7, 9],
      [7, rest, 2, 4, 7, 4, 2, rest],
      [0, 2, 4, rest, 7, rest, 0, rest],
    ],
  },
  moon: {
    tonic: 59,
    form: [0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 3, 0],
    chords: [
      [0, 3, 7],
      [-4, 0, 3],
      [-9, -5, -2],
      [-2, 2, 5],
      [0, 3, 7],
      [-4, 0, 3],
      [-7, -4, 0],
      [-2, 2, 5],
    ],
    melody: [
      [7, rest, rest, 14, 15, rest, 14, rest],
      [12, rest, 7, rest, 8, 7, 3, rest],
      [2, 3, 7, rest, 10, rest, rest, 7],
      [5, rest, 2, rest, rest, 5, 7, rest],
      [15, 14, rest, 10, 12, rest, 7, rest],
      [8, rest, 12, rest, 15, 14, 12, rest],
      [5, 7, 8, rest, 12, rest, 7, 5],
      [2, rest, 5, rest, 10, 7, 5, rest],
    ],
  },
};
type Theme = keyof typeof tracks;
const signals = {
  forecast: [74, 67, 74],
  weather: [59, 66, 71, 78],
  catch: [74, 81, 86],
  vote: [72, 76],
  cheer: [67, 71, 74, 79],
  feast: [60, 64, 67, 72, 76],
  ready: [67, 74],
  prize: [72, 76, 79, 84, 88],
};

function soundEngine(ctx: AudioContext) {
  // 共用低通与打击乐噪声采样，削弱方波高次谐波。
  const filter = ctx.createBiquadFilter();
  filter.frequency.value = 2400;
  filter.Q.value = 0.5;
  filter.connect(ctx.destination);
  const noise = ctx.createBuffer(
    1,
    Math.ceil(ctx.sampleRate * 0.1),
    ctx.sampleRate,
  );
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  let bus: GainNode | undefined;
  let theme: Theme | undefined;
  let epoch = 0,
    next = 0;
  let lastBeepAt = 0;

  function stop() {
    if (!bus) return;
    const old = bus;
    bus = theme = undefined;
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
    window.setTimeout(() => {
      old.disconnect();
      if (!bus && !theme && performance.now() - lastBeepAt > 250)
        void ctx.suspend().catch(() => {});
    }, 80);
  }

  function note(
    time: number,
    pitch: number,
    length: number,
    volume: number,
    voice: "sine" | "square" | "triangle" | "kick" | "hat",
  ) {
    if (!bus) {
      bus = ctx.createGain();
      bus.connect(filter);
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
    gain.connect(bus);
    if (voice === "hat") {
      const hat = ctx.createBufferSource();
      hat.buffer = noise;
      hat.connect(gain);
      hat.onended = () => {
        hat.disconnect();
        gain.disconnect();
      };
      hat.start(time, 0, length);
      return;
    }
    const source = ctx.createOscillator();
    if (voice === "kick") {
      source.frequency.setValueAtTime(156, time);
      source.frequency.exponentialRampToValueAtTime(55, time + 0.085);
    } else {
      source.type = voice;
      source.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
    }
    source.connect(gain);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    source.start(time);
    source.stop(time + length);
  }

  function play(kind: Theme, step: number, time: number, beat: number) {
    const song = tracks[kind],
      bar = Math.floor(step / 8),
      i = step % 8;
    const part = song.form[bar],
      chord = song.chords[part];
    const rush = step * beat >= 25;
    const moon = kind === "moon",
      dragon = kind === "dragon";
    const melody = song.melody[part][i];
    if (melody !== rest)
      note(
        time,
        song.tonic + melody,
        beat * (moon ? 2.6 : 1.4),
        moon ? 0.039 : 0.019,
        moon ? "sine" : "square",
      );
    if (i === 0 || i === 4 || (!moon && i === 3) || (rush && i === 6)) {
      const root = song.tonic + chord[0] - 12;
      note(time, root + (i === 3 ? 12 : 0), beat * 1.9, 0.043, "triangle");
    }
    if (i % 2 === 1 || rush || moon) {
      const offset = chord[(step + bar) % 3] + 12;
      note(
        time,
        song.tonic + offset,
        beat * 1.4,
        moon ? 0.021 : 0.012,
        "triangle",
      );
      if (rush)
        note(
          time + beat / 2,
          song.tonic + chord[(step + 1) % 3] + 12,
          beat * 0.75,
          0.01,
          "sine",
        );
    }
    if (i % 4 === 0 || (!dragon && i === 5) || (rush && i === 7))
      note(time, 0, 0.17, 0.067, "kick");
    if (i % 4 === 2) note(time, 0, 0.09, 0.033, "hat");
    else if ((i % 2 === 1 && !moon) || rush) note(time, 0, 0.036, 0.014, "hat");
  }

  // 让 Web Audio 按音频时钟播放，20 Hz 网络帧只负责预排短时间内的音符。
  function sync(kind: Theme, remaining: number) {
    const now = ctx.currentTime,
      elapsed = 30 - remaining;
    const total = tracks[kind].form.length * 8,
      beat = 30 / total;
    if (!theme && ctx.state !== "running") void ctx.resume().catch(() => {});
    if (theme !== kind || Math.abs(epoch + elapsed - now) > 0.2) {
      theme = kind;
      epoch = now - elapsed;
      next = Math.max(0, Math.ceil((elapsed - 0.025) / beat));
    }
    while (next < total && epoch + next * beat < now + 0.12) {
      const time = epoch + next * beat;
      if (time >= now - 0.05)
        play(kind, next, Math.max(now + 0.005, time), beat);
      next++;
    }
  }

  function signal(event: keyof typeof signals) {
    signals[event].forEach((pitch, i) =>
      note(ctx.currentTime + 0.06 * i, pitch, 0.22, 0.045, "triangle"),
    );
  }
  function fxBeep(freq: number, end: number, duration = 0.12) {
    lastBeepAt = performance.now();
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime;
    o.type = "square";
    o.frequency.value = freq;
    o.frequency.exponentialRampToValueAtTime(end, t + duration);
    g.gain.value = 0.038;
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    o.connect(g).connect(ctx.destination);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
    o.start(t);
    o.stop(t + duration);
  }
  return { ctx, stop, sync, signal, fxBeep };
}

let engine: ReturnType<typeof soundEngine> | undefined;
let enabled = false;
let soundEnabled = true;
function ensureEngine() {
  if (engine) return engine;
  const Audio =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Audio) return undefined;
  try {
    engine = soundEngine(new Audio());
  } catch {
    /* 音频不可用时仍可继续比赛 */
  }
  return engine;
}
export function setSound(on: boolean) {
  soundEnabled = on;
  enabled = on;
  if (!on) engine?.stop();
}
export function beep(freq: number, end: number, duration = 0.12) {
  if (!soundEnabled || document.hidden) return;
  const e = ensureEngine();
  if (!e) return;
  try {
    e.fxBeep(freq, end, duration);
  } catch {
    /* 音频不可用时忽略 */
  }
}
export function setMusic(on: boolean) {
  soundEnabled = on;
  enabled = on;
  if (!on || document.hidden) {
    engine?.stop();
    return;
  }
  const e = ensureEngine();
  if (e && e.ctx.state !== "running") void e.ctx.resume().catch(() => {});
}
export function syncMusic(kind: Theme, remaining: number, racing: boolean) {
  if (!engine || !enabled) return;
  if (!racing || document.hidden || remaining <= 0) {
    engine.stop();
    return;
  }
  engine.sync(kind, remaining);
}
export function cue(event: keyof typeof signals) {
  if (enabled && !document.hidden) engine?.signal(event);
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) engine?.stop();
  else if (enabled) setMusic(true);
});
