export const FIELD = Object.freeze({
  width: 1120, height: 640, floor: 506, duration: 90, gravity: 680,
  left: 100, right: 723, crowdGate: 42, kickRange: 93, catchRange: 79,
  decay: 0.72, speed: 320, dashSpeed: 860, dashTime: .23, dashCooldown: 1.15,
});
export const BALANCE = Object.freeze({
  startingHeat: 52, protectionSeconds: 15, protectionFloor: 20, openingPressureUntil: 32,
  protectionDamage: .5, openingDamage: .50, openingCadence: 1.28, highKnifeBonus: 3, bladeHurt: 24,
  lessonHeatFactor: .66, lessonHeatCap: 72, excessHeatFactor: .65, easyHeatThreshold: 36,
  comebackDelivery: 11, encoreDamage: 11, encoreHeat: 65, rigDamage: 15, regularDamage: .57, preciseDamage: .83, whiffRecovery: .32,
  guardReduction: [1, 1, 1, .92, .68, .35], guardWait: 3.6, guardStep: 1.15,
  guardRelief: { pose: 2, throw: 2, dodge: 2, encore: 3, rig: 2, delivery: 1, chain: 1 },
  scoreCap: 12000, winBonus: 12500, secondBonus: 70, heatBonus: 25,
});
export const PROPS = Object.freeze({
  knife: { radius: 13, gravity: .35, damage: 5.6, hurt: 12, color: '#f7eddd', spin: 18, life: 2.5, stop: .055, shake: 4 },
  flower: { radius: 18, gravity: .50, damage: 3.6, hurt: 0, color: '#ef70b4', spin: 3, life: 2.3, stop: .037, shake: 2 },
  mic: { radius: 17, gravity: .76, damage: 6.2, hurt: 0, color: '#fbcb77', spin: 9, life: 4, stop: .06, shake: 4 },
  wreath: { radius: 25, gravity: .8, damage: 13.75, hurt: 8, color: '#d4f389', spin: 7, life: 9, stop: .058, shake: 4 },
  bomb: { radius: 20, gravity: 1.15, damage: 8.5, hurt: 19, color: '#ffb060', spin: 7, life: 4.2, stop: .078, shake: 7 },
});
const toss = (at, type, lead = 0, flight = .66) => ({ at, type, lead, flight });
export const TRACKING = {
  id: 'tracking', name: '頭上狙い・左右に避けろ', span: 1.85, move: -30,
  actions: [{ ...toss(.83, 'knife', 0, .33), high: true }],
};
export const PATTERNS = [
  { id: 'snipe', phase: [0, 1], name: '狙い撃ち', span: 2.1, move: 0, actions: [toss(.6, 'knife')] },
  { id: 'fake', phase: [0], name: 'フェイント', span: 2.6, fake: .52, move: 88, actions: [toss(1.05, 'knife', 50)] },
  { id: 'gift', phase: [0, 1, 2], name: '花の差し入れ', span: 2.6, move: -36, actions: [toss(.56, 'flower', 0, 1.22), toss(1.49, 'knife', -70)] },
  { id: 'cross', phase: [0, 1, 2], name: '交差二連', span: 2.46, move: 40, actions: [toss(.5, 'knife', 0, .61), toss(1.01, 'flower', 60, .95)] },
  { id: 'double', phase: [1, 2], name: '二連投', span: 2.05, move: -76, actions: [toss(.48, 'knife', -36), toss(.99, 'knife', 76)] },
  { id: 'blade', phase: [1, 2], name: '落刃予告', span: 3.15, move: 35, blade: { at: 1.79, width: 126 }, actions: [toss(.48, 'bomb', 0, 1.02)] },
  { id: 'rush', phase: [2], name: '移動連投', span: 2.5, move: 130, actions: [toss(.42, 'knife', -40, .52), toss(.93, 'bomb', 48, 1.02), toss(1.54, 'knife', 100, .55)] },
  { id: 'ricochet', phase: [2], name: '爆弾連投', span: 2.65, move: -130, actions: [toss(.49, 'bomb', -90, .94), toss(1.13, 'knife', 60, .56)] },
];
export const POSE_SECONDS = .82;
export const LESSON = [
  { id: 'move', duration: 1.65, text: '← →  /  A D　光のほうへ', touch: '◀ ▶　光のほうへ' },
  { id: 'kick', duration: 2.55, tell: .45, flight: .96, type: 'knife',
    text: 'Z　ナイフを蹴り返す', touch: 'キック　ナイフを蹴り返す' },
  { id: 'catch', duration: 2.58, tell: .41, flight: 1.12, type: 'flower',
    text: 'X　花束をキャッチ。もう一度 X で投げる', touch: 'キャッチ　2回目で投げ返す' },
  { id: 'pose', duration: 3.0, maxSeconds: 6, text: '光の中で C を押しっぱなし', touch: '光の中で「ポーズ」を押しっぱなし' },
];
export const REQUESTS = [
  { id: 'flower', label: '花束を観客へ' },
  { id: 'pose', label: '光の中で決めポーズ' },
  { id: 'chain', label: '小道具をぶつけて連鎖' },
  { id: 'dodge', label: 'ダッシュでギリギリ回避' },
  { id: 'perfect', label: 'パーフェクトキック' },
  { id: 'throw', label: 'キャッチ投げをチカへ' },
];
export const REWARDS = {
  hit: [6, 220], delivery: [20, 185], chain: [12, 310], catch: [4, 80],
  throw: [10, 320], pose: [17, 230], dodge: [8, 190],
  perfect: [4, 140], rig: [14, 420], encore: [0, 620],
};
