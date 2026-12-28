export const FIELD = Object.freeze({
  width: 1120, height: 640, floor: 506, duration: 90, gravity: 680,
  left: 100, right: 1035, crowdGate: 42, kickRange: 93, catchRange: 79,
  decay: 0.84, speed: 320, dashSpeed: 860, dashTime: .23, dashCooldown: 1.15,
});
export const PROPS = Object.freeze({
  knife: { radius: 13, gravity: .35, damage: 6.4, hurt: 19, color: '#f7eddd', spin: 18, life: 2.5, stop: .055, shake: 4 },
  flower: { radius: 18, gravity: .50, damage: 4, hurt: 0, color: '#ef70b4', spin: 3, life: 2.3, stop: .037, shake: 2 },
  bomb: { radius: 20, gravity: 1.15, damage: 10, hurt: 24, color: '#ffb060', spin: 7, life: 4.2, stop: .078, shake: 7 },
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
export const LESSON = [
  { at: 0, text: '← →  /  A D　光のほうへ', touch: '◀ ▶　光のほうへ' },
  { at: 1.65, text: 'Z　ナイフを蹴り返す', touch: 'キック　ナイフを蹴り返す', type: 'knife', release: 2.48, flight: .71 },
  { at: 3.9, text: 'X　花束を受け取り、もう一度 X', touch: 'キャッチ　2回目で投げ返す', type: 'flower', release: 4.45, flight: 1.06 },
  { at: 6.15, text: '光の中で C 長押し　決めポーズ', touch: '光の中で「ポーズ」長押し' },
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
