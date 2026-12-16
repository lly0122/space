import type { Race, Runner } from "./server.ts";

export const pranks = ["ink", "balloon", "magnet", "spring"] as const;
export type Prank = (typeof pranks)[number];
export const flightSeconds = 1.6;
export const returnWindow = 0.65;
const labels = { ink: "墨汁", balloon: "气球", magnet: "磁铁", spring: "发条" };
const loot = {
  ink: ["ice", "冰冻"],
  balloon: ["vacuum", "吸星铃"],
  magnet: ["mirror", "反射镜"],
  spring: ["boost", "加速"],
} as const;
type Parcel = {
  from: string;
  kind: Prank;
  remaining: number;
  returned: boolean;
};

export function parcelState() {
  return {
    prank: "ink" as Prank,
    incoming: null as Parcel | null,
    giftCooldown: 3,
    immunity: 0,
    ink: 0,
    balloon: 0,
    spring: 0,
    vacuum: 0,
    mirror: 0,
    sentGifts: 0,
    returns: 0,
    unpacked: 0,
    burst: 0,
    mail: "",
  };
}

function notify(p: Runner, msg: string) {
  p.mail = msg;
  p.internal.mailTime = 1.5;
}

// 显式指定的目标一旦离场，不可偷偷换成另一个人。
export function selectOpponent(players: Runner[], p: Runner, target?: string) {
  if (target === undefined) {
    const i = players.indexOf(p);
    return i === 0 ? players[1] : players[i - 1];
  }
  return typeof target === "string" && target !== p.id
    ? players.find((q) => q.id === target)
    : undefined;
}

export function cycleGift(p: Runner) {
  p.prank = pranks[(pranks.indexOf(p.prank) + 1) % pranks.length];
  notify(p, "已换包 · " + labels[p.prank]);
}

// 拆包和退件共享金色窗口。只有在空中主动发起急坠，才拿得到包裹里的道具。
export function canUnpack(
  p: Pick<Runner, "incoming" | "jumps" | "vy" | "x" | "y" | "diving">,
  platforms: Race["platforms"],
) {
  if (
    !p.incoming ||
    p.incoming.returned ||
    p.incoming.remaining > returnWindow ||
    (!p.jumps && !p.vy) ||
    p.diving
  )
    return false;
  // 必须真的跳离屋顶，防止同一帧连按跳跃和急坠在地面直接拆包。
  const roof = platforms.find((g) => p.x >= g.x && p.x <= g.x + g.w);
  return p.y >= (roof?.y ?? -65) + 32;
}

export function unpackGift(race: Race, p: Runner) {
  const packet = p.incoming;
  if (!packet || !canUnpack(p, race.platforms)) return;
  const [item, description] = loot[packet.kind];
  const sender = race.players.find((q) => q.id === packet.from);
  if (sender) notify(sender, p.name + " 空中拆了你的快递！");
  p.incoming = null;
  p.unpacked++;
  p.burst = 0.75;
  if (p.item) {
    p.score += 20;
    notify(p, "空中拆包 · 满格 +20 分");
  } else {
    p.item = item;
    notify(p, "空中拆包 · 获得" + description);
  }
}

function deliver(players: Runner[], p: Runner, manual: boolean) {
  const packet = p.incoming;
  if (!packet) return;
  p.incoming = null;
  const sender = players.find((q) => q.id === packet.from);
  if (!sender) return;
  const perfect =
    manual && packet.remaining <= returnWindow && !packet.returned;
  const name = labels[packet.kind];
  // 主动退件优先于自动防御，允许摔倒或冲刺时照样抢按。
  if (perfect || p.mirror > 0) {
    if (!perfect) p.mirror = 0;
    if (!packet.returned && !sender.incoming && sender.immunity <= 0) {
      p.returns++;
      sender.incoming = {
        from: p.id,
        kind: packet.kind,
        remaining: flightSeconds,
        returned: true,
      };
      notify(p, (perfect ? "完美退回" : "镜面反弹") + " → " + sender.name);
      notify(sender, p.name + " 退回了" + name);
    } else {
      notify(p, "快递已拦截");
      notify(sender, p.name + " 拦截了" + name);
    }
    return;
  }
  if (p.internal.dash > 0 || p.shield > 0) {
    const reason = p.internal.dash > 0 ? "冲刺躲开" : "护盾抵消";
    if (!p.internal.dash) p.shield = 0;
    notify(p, reason + " · " + name);
    notify(sender, p.name + " " + reason);
    return;
  }

  p.immunity = 2.5;
  const intensity = manual ? 0.5 : 1;
  let result = name;
  switch (packet.kind) {
    case "ink":
      p.ink = 3 * intensity;
      break;
    case "balloon":
      p.balloon = 5 * intensity;
      p.internal.floating = false;
      break;
    case "spring":
      p.spring = 2.4 * intensity;
      break;
    case "magnet": {
      const amount = Math.min(p.score, Math.floor(35 * intensity));
      sender.score += amount;
      p.score -= amount;
      result += " " + amount + " 分";
      break;
    }
  }
  notify(p, (manual ? "签收减半 · " : "收到 · ") + result);
  notify(sender, p.name + (manual ? " 减半签收 · " : " 收到 · ") + result);
}

// 客户端按下的是哪一个动作就只结算哪一个，避免网络延迟造成误寄、误收。
export function catchGift(players: Runner[], p: Runner) {
  deliver(players, p, true);
}

export function sendGift(
  players: Runner[],
  p: Runner,
  closing: boolean,
  target?: string,
) {
  // 救援只暂停移动，落坑时也能选目标和收寄快递。
  if (p.incoming || p.giftCooldown > 0 || closing) return;
  const receiver = selectOpponent(players, p, target);
  if (!receiver) {
    notify(p, "收件人无效，请重新选择");
    return;
  }
  if (receiver.immunity > 0 || receiver.incoming) {
    notify(p, receiver.name + (receiver.incoming ? " 正在收件" : " 免打扰中"));
    return;
  }
  p.sentGifts++;
  p.giftCooldown = 9;
  if (p.bot) p.internal.sentThisRound = true;
  receiver.incoming = {
    from: p.id,
    kind: p.prank,
    remaining: flightSeconds,
    returned: false,
  };
  notify(p, labels[p.prank] + " → " + receiver.name);
  notify(receiver, p.name + " 寄来了" + labels[p.prank]);
}

export function forgetParcels(players: Runner[], leaving?: Runner) {
  for (const p of players) {
    if (!leaving) {
      p.internal.sentThisRound = false;
      if (p.incoming) notify(p, "本轮结束 · 快递已撤回");
      p.incoming = null;
    } else if (p === leaving) p.incoming = null;
    else if (p.incoming?.from === leaving.id) {
      p.incoming = null;
      notify(p, "寄件人离场 · 快递已撤回");
    }
  }
}

// 以帧为单位递减，确保 96 帧送达和最后 39 帧的退件窗口精确。
// 全体先更新倒计时再送达，避免新退件因玩家顺序提前一帧触发。
const step = (s: number) => Math.max(0, Math.round(s * 60) - 1) / 60;
export function tickParcels(players: Runner[]) {
  for (const p of players) {
    for (const k of [
      "ink",
      "balloon",
      "spring",
      "giftCooldown",
      "vacuum",
      "mirror",
      "immunity",
      "burst",
    ] as const)
      if (p[k]) p[k] = step(p[k]);
    if (p.internal.floating && !p.balloon) p.internal.floating = false;
    if (
      p.internal.mailTime &&
      !(p.internal.mailTime = step(p.internal.mailTime))
    )
      p.mail = "";
    if (p.incoming)
      p.incoming = { ...p.incoming, remaining: step(p.incoming.remaining) };
  }
  for (const p of players)
    if (p.incoming?.remaining === 0) deliver(players, p, false);
}
