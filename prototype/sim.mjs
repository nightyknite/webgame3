import { FIELD as F, PROPS, PATTERNS, TRACKING, LESSON, REQUESTS, REWARDS } from './data.mjs';

export const STEP = 1 / 120;
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const approach = (value, target, amount) => value + clamp(target - value, -amount, amount);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const foot = p => F.floor - PROPS[p.type].radius;
const heightOf = p => F.gravity * PROPS[p.type].gravity;
export const phaseOf = hp => hp > 66 ? 0 : hp > 33 ? 1 : 2;
export const multiplier = s => 1 + s.hype / 100 + s.variety * .12;
export const rankOf = s => s.result !== 'win' ? 'C' : s.score >= 12000 ? 'S' : s.score >= 8000 ? 'A' : 'B';

export function seedRandom(seed) {
  let state = Number(seed) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let n = Math.imul(state ^ state >>> 15, state | 1);
    n ^= n + Math.imul(n ^ n >>> 7, n | 61);
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}

export function createRun(seed = 1) {
  return {
    seed, random: seedRandom(seed), time: 0, clock: 0, hype: 44, score: 0, variety: 0,
    history: [], lastStyle: {}, events: [], props: [], nextId: 1,
    result: null, freeze: 0, slow: 0,
    player: { x: 259, vx: 0, face: 1, dash: 0, dashCooldown: 0, invincible: 0,
      hurt: 0, kick: 0, pose: 0, posing: false, poseDone: false, holding: false,
      receive: 0, kickQueue: 0, catchQueue: 0 },
    boss: { x: 936, goal: 936, hp: 100, hurt: 0, tell: null, release: 0, guard: 0 },
    blade: null, pattern: null, patternLog: [], lessonIndex: 0, nextPattern: 10,
    request: null, nextRequest: 10, requestIndex: -1, stats: {}, anchor: 259, anchoredAt: 0,
  };
}

function emit(s, kind, data = {}) {
  s.events.push({ kind, ...data });
}
export function takeEvents(s) {
  return s.events.splice(0);
}

export function spotlights(s) {
  const t = s.time;
  if (t < 10) return [{ x: 355 + 30 * Math.sin(t * .54), radius: 109 }];
  return [
    { x: 342 + 157 * Math.sin((t - 10) * .28), radius: 91 },
    { x: 756 + 105 * Math.sin(t * .24 + 1), radius: 77 },
  ];
}
export const inLight = s => spotlights(s).some(light => Math.abs(light.x - s.player.x) < light.radius);
export const lessonAt = s => s.time >= 10 ? null : LESSON.findLast(lesson => lesson.at <= s.time);

function satisfy(s, kind, type) {
  const request = s.request;
  if (!request || request.done) return;
  if (request.id !== kind && !(request.id === 'flower' && kind === 'delivery' && type === 'flower')) return;
  request.done = true;
  s.score += Math.round(340 * multiplier(s));
  s.hype = Math.min(100, s.hype + 10);
  emit(s, 'request', { label: request.label });
}

export function reward(s, kind, type, x = s.player.x, y = F.floor - 82) {
  const [gain, points] = REWARDS[kind];
  const key = kind + (kind === 'hit' ? '/' + type : '');
  s.history = s.history.filter(entry => s.time - entry.at < 12);
  const repeated = s.history.filter(entry => entry.key === key).length;
  const distinct = new Set(s.history.map(entry => entry.kind)).size;
  const fresh = !s.history.some(entry => entry.kind === kind);
  const factor = kind === 'encore' ? 1 : Math.max(.15, .57 ** repeated) * (fresh ? 1 + distinct * .07 : 1);
  s.history.push({ key, kind, at: s.time });
  s.variety = Math.min(5, new Set(s.history.map(entry => entry.kind)).size - 1);
  s.hype = clamp(s.hype + gain * factor, 0, 100);
  s.score += Math.round(points * factor * multiplier(s));
  s.stats[kind] = (s.stats[kind] ?? 0) + 1;
  if (['pose', 'dodge', 'throw', 'encore', 'rig'].includes(kind) && factor > .38) {
    s.boss.guard = Math.max(0, s.boss.guard - (kind === 'encore' ? 3 : 2));
  }
  if (factor < .4 && s.time - (s.lastStyle.bored ?? -4) > 3) {
    emit(s, 'bored', { x, y });
    s.lastStyle.bored = s.time;
  }
  emit(s, kind, { type, x, y, gain: gain * factor, stale: factor < .4 });
  satisfy(s, kind, type);
}

export function addProp(s, type, options = {}) {
  const prop = {
    id: s.nextId++, type, x: s.boss.x - 39, y: F.floor - 152, vx: 0, vy: 0,
    angle: 0, age: 0, grounded: 0, bounces: 0, fuse: type === 'bomb' ? PROPS.bomb.life : Infinity,
    fuseTick: 0, owner: 'boss', source: '', grace: 0, live: true, dodged: false, ...options,
  };
  s.props.push(prop);
  return prop;
}

function throwAt(s, action, tutorial = false) {
  const type = action.type;
  const x = s.boss.x - 42;
  const y = F.floor - 149;
  const targetX = tutorial ? clamp(s.player.x, 125, 730) : clamp(action.target, 125, 810);
  const flight = action.flight;
  const targetY = F.floor - (action.high ? 151 : type === 'bomb' ? 20 : 53);
  const gravity = F.gravity * PROPS[type].gravity;
  addProp(s, type, {
    x, y, high: action.high, vx: (targetX - x) / flight, vy: (targetY - y) / flight - gravity * flight / 2,
    fuse: type === 'bomb' ? (s.blade ? 2.9 : 3.24) : Infinity,
  });
  s.boss.release = .23;
  emit(s, 'release', { type, x, y });
}

function selectPattern(s) {
  const phase = phaseOf(s.boss.hp);
  const available = PATTERNS.filter(p => p.phase.includes(phase) && p.id !== s.pattern?.data.id);
  const seeded = available[Math.floor(s.random() * available.length)];
  const data = s.time - s.anchoredAt > 4.9 ? TRACKING : seeded;
  s.pattern = { data, start: s.time, index: 0, fakeShown: false, target: null };
  s.nextPattern = s.time + data.span;
  s.boss.goal = clamp(s.boss.x + data.move, 813, 1000);
  if (data.blade) {
    // The blade's rails remain fixed. Its hatched impact lane is shared with the bomb.
    s.blade = { x: 592, width: data.blade.width, at: s.time + data.blade.at, hit: false };
  }
  s.patternLog.push(data.id);
  emit(s, 'pattern', { name: data.name, phase });
}

function bossStep(s, dt) {
  const b = s.boss;
  b.x = approach(b.x, b.goal, dt * (phaseOf(b.hp) === 2 ? 182 : 102));
  b.hurt = Math.max(0, b.hurt - dt);
  b.release = Math.max(0, b.release - dt);
  b.tell = null;
  if (s.time < 10) {
    const next = LESSON[s.lessonIndex + 1];
    if (next && s.time >= next.release) {
      throwAt(s, { type: next.type, flight: next.flight }, true);
      s.lessonIndex++;
    } else if (next?.type && s.time >= next.release - .61) {
      b.tell = { type: next.type, progress: clamp(1 - (next.release - s.time) / .61, 0, 1) };
    }
    return;
  }
  if (s.time >= s.nextPattern) selectPattern(s);
  const p = s.pattern;
  if (!p) return;
  const age = s.time - p.start;
  const action = p.data.actions[p.index];
  if (p.data.fake && age < p.data.fake) {
    b.tell = { type: 'fake', progress: clamp(age / p.data.fake, 0, 1) };
  } else if (action) {
    const left = action.at - age;
    if (left <= (action.high ? .76 : .4) && p.target === null) p.target = s.player.x + action.lead;
    if (left <= 0) {
      throwAt(s, { ...action, target: p.target });
      p.target = null;
      p.index++;
    } else if (left < .57) {
      b.tell = { type: action.type, high: action.high, progress: 1 - left / .57 };
    }
  }
}

export function aimMode(s, input) {
  if (input.pointer) return 'pointer';
  const towards = Math.sign(s.boss.x - s.player.x) || 1;
  if (input.move === -towards || input.aim === 'crowd') return 'crowd';
  if (input.up || input.aim === 'lob') return 'lob';
  if (input.down || input.aim === 'roll') return 'roll';
  return 'boss';
}

function ballistic(p, target, seconds) {
  return { vx: (target.x - p.x) / seconds,
    vy: (target.y - p.y) / seconds - heightOf(p) * seconds / 2 };
}

export function launchVector(s, p, input) {
  const mode = aimMode(s, input);
  const toward = Math.sign(s.boss.x - p.x) || 1;
  const gap = Math.abs(s.boss.x - p.x);
  if (mode === 'pointer') {
    const dx = input.pointer.x - p.x;
    const dy = input.pointer.y - p.y;
    const length = Math.hypot(dx, dy);
    if (length > 5) {
      const speed = p.type === 'bomb' ? 780 : p.type === 'flower' ? 815 : 950;
      return { vx: speed * dx / length, vy: speed * dy / length };
    }
  }
  if (mode === 'crowd') {
    return ballistic(p, { x: F.crowdGate - 15, y: F.floor - 65 }, clamp((p.x - F.crowdGate) / 790, .12, 1.12));
  }
  if (mode === 'roll') return { vx: 760 * toward, vy: 480 };
  const speed = p.type === 'bomb' ? 770 : 910;
  const flight = mode === 'lob' ? clamp(gap / 530 + .43, .6, 2.1) : clamp(gap / speed, .12, 1.25);
  const targetX = s.boss.x + clamp(s.boss.goal - s.boss.x, -flight * 100, flight * 100);
  return ballistic(p, { x: targetX, y: F.floor - (mode === 'lob' ? 132 : 88) }, flight);
}

const playerPoint = s => ({ x: s.player.x, y: F.floor - 53 });
export function kickCandidate(s) {
  const center = playerPoint(s);
  let best = F.kickRange;
  let prop;
  for (const item of s.props) {
    if (!item.live || (item.high && !item.grounded) || item.grace > 0 || (item.owner === 'riva' && (!item.grounded || Math.abs(item.vx) > 410))) continue;
    const length = distance(item, center);
    if (length < best) {
      prop = item;
      best = length;
    }
  }
  return prop;
}

function returnProp(s, p, input, source) {
  const velocity = launchVector(s, p, input);
  p.vx = velocity.vx;
  p.vy = velocity.vy;
  p.owner = 'riva';
  p.source = source;
  p.roll = aimMode(s, input) === 'roll';
  p.grounded = 0;
  p.dodged = false;
  p.high = false;
  p.grace = .13;
  p.bounces = 0;
}

function hurtPlayer(s, amount, type) {
  const p = s.player;
  if (p.invincible > 0) return;
  s.hype = clamp(s.hype - amount, 0, 100);
  p.hurt = .34;
  p.invincible = .55;
  p.pose = 0;
  p.posing = false;
  if (p.holding) {
    addProp(s, 'flower', { x: p.x, y: F.floor - 68, vx: -p.face * 100, vy: -95, grace: .24, owner: 'loose' });
    p.holding = false;
  }
  s.stats.hurt = (s.stats.hurt ?? 0) + 1;
  emit(s, 'hurt', { x: p.x, y: F.floor - 72, type });
}

function hitBoss(s, amount, type, source) {
  const guarded = source === 'kick' || source === 'chain';
  if (guarded) {
    const reduction = [1, 1, .72, .40, .13][s.boss.guard];
    amount *= reduction;
    s.boss.guard = Math.min(4, s.boss.guard + 1);
    if (reduction < .5) emit(s, 'guard', { x: s.boss.x, y: F.floor - 153 });
  }
  s.boss.hp = Math.max(0, s.boss.hp - amount);
  s.boss.hurt = .37;
  if (source !== 'encore' && source !== 'rig') {
    reward(s, source === 'throw' ? 'throw' : 'hit', type, s.boss.x, F.floor - 140);
  }
  emit(s, 'bossHit', { x: s.boss.x, y: F.floor - 106, type, amount });
}

function actions(s, input, dt) {
  const p = s.player;
  const queuedKick = p.kickQueue > 0;
  for (const key of ['dash', 'dashCooldown', 'invincible', 'hurt', 'kick', 'receive', 'kickQueue', 'catchQueue']) {
    p[key] = Math.max(0, p[key] - dt);
  }
  if (input.encore && s.hype >= 100) {
    for (const prop of s.props) emit(s, 'sweep', { type: prop.type, x: prop.x, y: prop.y });
    s.props.length = 0;
    s.blade = null;
    s.hype = 70;
    p.invincible = 2;
    p.hurt = 0;
    reward(s, 'encore');
    hitBoss(s, 23, 'encore', 'encore');
  }
  const move = clamp(input.move ?? 0, -1, 1);
  if (move && p.dash === 0) p.face = move;
  if (input.dash && p.dashCooldown === 0 && p.hurt === 0) {
    p.dash = F.dashTime;
    p.dashCooldown = F.dashCooldown;
    p.invincible = Math.max(p.invincible, F.dashTime);
    p.vx = p.face * F.dashSpeed;
    p.pose = 0;
    emit(s, 'dash', { x: p.x, y: F.floor - 32 });
  }
  p.posing = Boolean(input.pose && p.dash === 0 && p.hurt === 0 && p.kick === 0);
  const speed = F.speed * (p.holding ? .58 : 1);
  if (p.dash === 0) p.vx = approach(p.vx, p.posing || p.hurt ? 0 : move * speed, dt * 3500);
  p.x = clamp(p.x + dt * p.vx, F.left, F.right);
  if (Math.abs(p.x - s.anchor) > 75) {
    s.anchor = p.x;
    s.anchoredAt = s.time;
  }
  if (p.kickQueue > 0 && !p.kick && !p.posing && !p.hurt) {
    const prop = kickCandidate(s);
    if (prop) {
      p.kickQueue = 0;
      p.kick = .26;
      const perfect = prop.owner === 'boss' && !prop.grounded && distance(prop, playerPoint(s)) < 50;
      returnProp(s, prop, p.kickAim, 'kick');
      p.face = Math.sign(prop.vx) || p.face;
      if (perfect) {
        s.slow = .25;
        reward(s, 'perfect', prop.type, prop.x, prop.y);
      }
      s.freeze = PROPS[prop.type].stop + (perfect ? .025 : 0);
      emit(s, 'kick', { type: prop.type, x: prop.x, y: prop.y, perfect });
    }
  }
  if (queuedKick && p.kickQueue === 0 && !p.kick && !p.hurt && !p.posing) {
    p.kick = .115;
  }
  if (p.catchQueue > 0 && !p.posing && !p.hurt && !p.dash) {
    if (p.holding) {
      const prop = addProp(s, 'flower', { x: p.x, y: F.floor - 71 });
      returnProp(s, prop, p.catchAim, 'throw');
      p.face = Math.sign(prop.vx) || p.face;
      p.receive = .23;
      p.holding = false;
      p.catchQueue = 0;
      emit(s, 'toss', { type: prop.type, x: prop.x, y: prop.y });
    } else {
      const flower = s.props.find(prop => prop.type === 'flower' && prop.owner !== 'riva' && prop.live && distance(prop, playerPoint(s)) < F.catchRange);
      if (flower) {
        flower.live = false;
        p.holding = true;
        p.receive = .32;
        p.catchQueue = 0;
        reward(s, 'catch', 'flower', flower.x, flower.y);
      }
    }
  }
  if (!p.posing) {
    p.pose = 0;
    p.poseDone = false;
  } else if (!p.poseDone) {
    p.pose = inLight(s) ? p.pose + dt : 0;
    if (p.pose >= .82) {
      p.poseDone = true;
      reward(s, 'pose');
    }
  }
}

function explode(s, p, rig = false) {
  p.live = false;
  const radius = rig ? 122 : 105;
  emit(s, 'explode', { x: p.x, y: p.y, type: 'bomb', rig });
  if (rig) {
    reward(s, 'rig', 'bomb', p.x, p.y);
    hitBoss(s, 17, 'bomb', 'rig');
  } else if (p.owner === 'riva' && Math.abs(p.x - s.boss.x) < radius) {
    hitBoss(s, PROPS.bomb.damage, 'bomb', p.source);
  }
  if (distance(p, playerPoint(s)) < radius) hurtPlayer(s, PROPS.bomb.hurt, 'bomb');
}

function bladeStep(s) {
  if (!s.blade) return;
  const zone = s.blade;
  if (!zone.hit && s.time >= zone.at) {
    zone.hit = true;
    emit(s, 'blade', { x: zone.x, y: F.floor - 5 });
    for (const p of s.props) {
      if (p.type === 'bomb' && p.live && p.owner === 'riva' && Math.abs(p.x - zone.x) < zone.width / 2 && p.y > F.floor - 145) explode(s, p, true);
    }
    if (Math.abs(s.player.x - zone.x) < zone.width / 2) {
      if (s.player.dash && !zone.dodged) reward(s, 'dodge', 'blade');
      else hurtPlayer(s, 30, 'blade');
    }
  }
  if (s.time - zone.at > .47) s.blade = null;
}

function floorBounce(s, p, def, dt) {
  if (p.y < foot(p)) return;
  p.y = foot(p);
  if (p.type === 'bomb' && !p.roll && Math.abs(p.vy) > 95 && p.bounces < 3) {
    p.bounces++;
    p.vy *= -.49;
    p.vx *= .79;
    emit(s, 'bounce', { x: p.x, y: p.y, type: p.type });
    return;
  }
  if (!p.grounded && p.type === 'knife' && p.owner !== 'riva') {
    emit(s, 'stick', { x: p.x, y: p.y, type: p.type });
    p.angle = Math.PI * .42;
  }
  p.grounded += dt;
  p.vy = 0;
  if (p.owner !== 'riva' && p.type === 'knife') p.vx = 0;
  else p.vx *= Math.exp(-dt * (p.type === 'bomb' ? 1.15 : p.owner === 'riva' ? .95 : 4.5));
  if (p.type !== 'bomb' && p.grounded > def.life) p.live = false;
}

function propStep(s, dt) {
  const center = playerPoint(s);
  for (const p of s.props) {
    if (!p.live) continue;
    const def = PROPS[p.type];
    p.age += dt;
    p.grace = Math.max(0, p.grace - dt);
    p.vy += heightOf(p) * dt;
    p.x += (p.vx + (p.type === 'flower' && p.owner !== 'riva' && !p.grounded ? Math.sin(p.age * 10) * 36 : 0)) * dt;
    p.y += p.vy * dt;
    if (!p.grounded) p.angle += def.spin * dt * (p.vx < 0 ? -1 : 1);
    floorBounce(s, p, def, dt);
    if (s.blade && !s.blade.hit && p.type === 'bomb' && p.owner === 'riva' && p.grounded
        && Math.abs(p.x - s.blade.x) < s.blade.width / 2 - 8) {
      p.vx *= Math.exp(-dt * 32);
    }
    if (p.type === 'bomb') {
      p.fuse -= dt;
      p.fuseTick -= dt;
      if (p.fuse <= 0) { explode(s, p); continue; }
      if (p.fuseTick <= 0 && p.fuse < 1.42) {
        p.fuseTick = .075 + p.fuse * .22;
        emit(s, 'fuse', { x: p.x, y: p.y, type: 'bomb' });
      }
    }
    const target = p.high ? { x: center.x, y: F.floor - 137 } : center;
    const playerGap = distance(p, target);
    if (p.owner === 'boss' && !p.grounded && p.type !== 'flower') {
      if (s.player.dash > 0 && playerGap < 58 && !p.dodged) {
        p.dodged = true;
        reward(s, 'dodge', p.type, p.x, p.y);
      }
      if (p.type === 'knife' && Math.abs(p.x - center.x) < 25 && Math.abs(p.y - target.y) < (p.high ? 25 : 44) && !p.dodged && !s.player.invincible) {
        p.live = false;
        hurtPlayer(s, p.high ? def.hurt + 5 : def.hurt, p.type);
      }
    }
    if (p.owner === 'riva' && p.grace === 0) {
      if (p.x <= F.crowdGate && p.y > F.floor - 171) {
        reward(s, 'delivery', p.type, Math.max(p.x, 30), F.floor - 84);
        p.live = false;
      } else if (Math.abs(p.x - s.boss.x) < 35 + def.radius && p.y > F.floor - 181 && p.y <= F.floor) {
        hitBoss(s, def.damage, p.type, p.source);
        p.live = false;
      }
    }
    if (p.x < -65 || p.x > F.width + 60 || p.age > 12) p.live = false;
  }
  for (const p of s.props) {
    if (!p.live || p.owner !== 'riva' || Math.abs(p.vx) + Math.abs(p.vy) < 180) continue;
    for (const q of s.props) {
      if (!q.live || q.owner === 'riva' || q.age < .03 || p.id === q.id || distance(p, q) > PROPS[p.type].radius + PROPS[q.type].radius + 7) continue;
      q.owner = 'riva';
      q.source = 'chain';
      q.grounded = 0;
      q.grace = .11;
      q.vx = p.vx * .85;
      q.vy = p.vy * .58 - 155;
      p.vx *= .37;
      p.vy -= 95;
      reward(s, 'chain', q.type, q.x, q.y);
      break;
    }
  }
  s.props = s.props.filter(prop => prop.live);
}

function updateRequest(s) {
  if (s.time < s.nextRequest) return;
  s.requestIndex = (s.requestIndex + 1) % REQUESTS.length;
  s.request = { ...REQUESTS[s.requestIndex], done: false, until: s.nextRequest + 15 };
  s.nextRequest += 15;
  emit(s, 'requestNew', { label: s.request.label });
}

export function advance(s, input = {}, dt = STEP) {
  if (s.result) return;
  s.clock = Math.min(F.duration, s.clock + dt);
  if (input.kick) {
    s.player.kickQueue = .115;
    s.player.kickAim = input.kickAim ?? input;
  }
  if (input.catch) {
    s.player.catchQueue = .17;
    s.player.catchAim = input.catchAim ?? input;
  }
  if (s.freeze > 0 && s.clock < F.duration) {
    s.freeze -= dt;
    return;
  }
  const motion = s.slow > 0 ? dt * .43 : dt;
  s.slow = Math.max(0, s.slow - dt);
  s.time += motion;
  // At full heat the prompt must remain actionable until the crowd meter is spent or hit.
  if (s.time > 6 && s.hype < 100) s.hype = Math.max(0, s.hype - F.decay * dt);
  s.history = s.history.filter(entry => s.time - entry.at < 12);
  s.variety = clamp(new Set(s.history.map(entry => entry.kind)).size - 1, 0, 5);
  updateRequest(s);
  if (s.hype > 0) {
    bossStep(s, motion);
    actions(s, input, motion);
    bladeStep(s);
    if (s.boss.hp > 0 && s.hype > 0) propStep(s, motion);
  }
  if (s.hype <= 0) s.result = 'hype';
  else if (s.boss.hp <= 0) s.result = 'win';
  else if (s.clock >= F.duration - 1e-8) s.result = 'timeout';
  if (s.result) emit(s, 'end', { result: s.result });
}
