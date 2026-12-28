import { VOX, VOX_COMMANDS, VOX_LESSON, VOX_PATTERNS, outageRemaining, voxVulnerable } from './vox.mjs';
import { MUMU, MUMU_LESSON, MUMU_PATTERNS, mournRemaining } from './mumu.mjs';
import { FIELD as F, BALANCE as B, PROPS, PATTERNS, TRACKING, LESSON, POSE_SECONDS, REQUESTS, REWARDS } from './data.mjs';

export const STEP = 1 / 120;
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const approach = (value, target, amount) => value + clamp(target - value, -amount, amount);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const foot = p => F.floor - PROPS[p.type].radius;
const heightOf = p => F.gravity * PROPS[p.type].gravity;
export const phaseOf = hp => hp > 66 ? 0 : hp > 33 ? 1 : 2;
export const multiplier = s => 1 + s.hype / 100 + s.variety * .12;
export const GUARD_LIMIT = B.guardReduction.length - 1;
export const isGuarding = s => s.boss.guard >= GUARD_LIMIT;

export function rankOf(s) {
  if (s.result === 'win') return s.score >= 23000 ? 'S' : s.score >= 19000 ? 'A' : 'B';
  if (s.boss.hp <= 10 && s.score >= 5500) return 'A';
  if (s.boss.hp <= 35 && s.score >= 3000) return 'B';
  return 'C';
}

export function playtestLog(s) {
  const round = value => Number(value.toFixed(2));
  return {
    seed: s.seed, result: s.result, seconds: round(s.clock), remainingSeconds: round(F.duration - s.clock),
    heat: round(s.hype), score: s.score,
    ...(s.vox ? { encounter:'vox', voxRemainingPercent:round(s.boss.hp), support:round(s.vox.support),
      instructions:s.vox.decisions, reversalDamage:round(s.vox.opposingDamage), trapReversalDamage:round(s.vox.trapReversalDamage), outages:s.vox.outlets } :
      s.mumu ? { encounter:'mumu', mumuRemainingPercent:round(s.boss.hp),
      mourning:{ windows:s.mumu.windows, exposedDamage:round(s.mumu.exposedDamage),
        shieldedDamage:round(s.mumu.shieldedDamage) } } : { chikaRemainingPercent:round(s.boss.hp) }),
    rank: rankOf(s), bonuses: s.bonuses,
    tutorial: {
      completed: s.lesson.done, seconds: s.lesson.totalSeconds,
      steps: s.lesson.records,
    },
    poses: { attempts: s.stats.poseAttempts ?? 0, successes: s.stats.pose ?? 0 },
    guardActivations: s.stats.guardActivations ?? 0,
    actions: Object.fromEntries(
      ['kick','hit','catch','toss','throw','delivery','chain','pose','dash','dodge','perfect','encore','rig','hurt']
        .map(action => [action,s.stats[action] ?? 0]),
    ),
  };
}

function addScore(s, points) {
  s.score = Math.min(B.scoreCap, s.score + points);
}

function settleScore(s) {
  if (s.result !== 'win') return;
  s.bonuses = {
    win: B.winBonus, time: Math.round((F.duration - s.clock) * B.secondBonus),
    heat: Math.round(s.hype * B.heatBonus),
  };
  s.score += s.bonuses.win + s.bonuses.time + s.bonuses.heat;
}

export function seedRandom(seed) {
  let state = Number(seed) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let n = Math.imul(state ^ state >>> 15, state | 1);
    n ^= n + Math.imul(n ^ n >>> 7, n | 61);
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}

export function createRun(seed = 1, boss = 'chika') {
  return {
    seed, encounter: ['mumu','vox'].includes(boss) ? boss : 'chika',
    vox: boss === 'vox' ? { support:VOX.initialSupport, outageUntil:0, posing:false,
      next:VOX.openedAt, command:null, decisions:[], cancelNext:false, nextMic:VOX.micFirst,
      audienceTrust:0, issuedCount:0, lastType:null, truthBag:[], lastLesson:-1, opposingDamage:0, trapReversalDamage:0, outlets:0 } : null,
    mumu: boss === 'mumu' ? { silence:MUMU.silence, until:0, windows:0, offeringAt:0,
      offerings:0, exposedDamage:0, shieldedDamage:0 } : null,
    random: seedRandom(seed), time: 0, clock: 0, hype: B.startingHeat, score: 0, bonuses: { win: 0, time: 0, heat: 0 }, variety: 0,
    history: [], lastStyle: {}, events: [], props: [], nextId: 1,
    result: null, freeze: 0, slow: 0,
    player: { x: 259, vx: 0, face: 1, dash: 0, dashCooldown: 0, invincible: 0,
      hurt: 0, kick: 0, pose: 0, poseHeld: false, posing: false, poseDone: false, holding: false,
      receive: 0, kickQueue: 0, catchQueue: 0 },
    boss: { x: 936, goal: 936, hp: 100, hurt: 0, tell: null, release: 0, guard: 0, guardUntil: 0 },
    blade: null, pattern: null, patternLog: [], nextPattern: 0,
    lesson: { index: 0, since: 0, startedAt: 0, retry: false, passedAt: null, thrown: false,
      done: false, totalSeconds: null, records: [] },
    request: null, nextRequest: Infinity, requestIndex: -1, stats: {}, anchor: 259, anchoredAt: 0,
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
  if (s.vox && s.lesson.done) {
    const phase = phaseOf(s.boss.hp);
    if (phase===0) return [{x:376,radius:132},{x:624+s.vox.support*.54,radius:83}];
    if (s.vox.posing) return [{x:645,radius:121},{x:s.boss.x-12,radius:103}];
    return [{x:329+Math.sin(t*.39)*104+s.vox.support*.79,radius:111},
      {x:648+Math.sin(t*.25)*61+s.vox.support*1.19,radius:94}];
  }
  if (!s.lesson.done) return [{ x: 355 + 30 * Math.sin(t * .54), radius: 109 }];
  return [
    { x: 342 + 157 * Math.sin((t - s.lesson.since) * .28), radius: 91 },
    { x: 756 + 105 * Math.sin(t * .24 + 1), radius: 77 },
  ];
}
export const inLight = s => spotlights(s).some(light => Math.abs(light.x - s.player.x) < light.radius);
const lessonsFor = s => s.vox ? VOX_LESSON : s.mumu ? MUMU_LESSON : LESSON;
export const lessonAt = s => s.lesson.done ? null : lessonsFor(s)[s.lesson.index];
export const poseCharge = s => clamp(s.player.pose / POSE_SECONDS,0,1);
export const protectedOpening = s => s.clock < B.protectionSeconds || !s.lesson.done;

function lessonStep(s) {
  const lesson = s.lesson;
  const phase = lessonAt(s);
  const elapsed = s.clock - lesson.startedAt;
  const timedOut = phase.maxSeconds && elapsed >= phase.maxSeconds;
  const readyToMourn = s.mumu && phase.id==='delivery' && s.mumu.silence===0;
  if (s.time - lesson.since < phase.duration && !timedOut && !readyToMourn) return;
  if (phase.type) s.props = s.props.filter(prop => prop.lesson !== phase.id || prop.owner === 'riva');
  const passed = lesson.passedAt !== null;
  if (passed || lesson.retry || phase.id === 'move' || timedOut || readyToMourn) {
    lesson.records.push({
      id: phase.id, outcome: passed ? 'passed' : 'skipped', rounds: lesson.retry ? 2 : 1,
      seconds: Number(elapsed.toFixed(2)),
      successAfterSeconds: passed ? Number((lesson.passedAt-lesson.startedAt).toFixed(2)) : null,
    });
    if (s.vox && s.vox.command && !s.vox.command.outcome) decideVox(s,'miss');
    lesson.index++;
    if (lesson.index === lessonsFor(s).length) {
      lesson.done = true;
      lesson.totalSeconds = Number(s.clock.toFixed(2));
      s.nextPattern = s.time + .4;
      s.nextRequest = s.time + 3;
      s.anchor = s.player.x;
      s.anchoredAt = s.time;
      emit(s, 'lessonEnd', { poseSkipped: !s.vox && !s.mumu && !passed });
    }
    if (s.mumu && lessonAt(s)?.id === 'delivery') {
      breakSilence(s,Math.max(0,s.mumu.silence-2));
    }
    if (s.mumu && lessonAt(s)?.id === 'mourning') openMourning(s);
    lesson.retry = false;
    lesson.startedAt = s.clock;
    lesson.passedAt = null;
  } else {
    lesson.retry = true;
    emit(s, 'lessonRetry', { id: phase.id });
  }
  lesson.since = s.time;
  lesson.thrown = false;
}

function passLesson(s, id) {
  if (lessonAt(s)?.id === id && s.lesson.passedAt === null) s.lesson.passedAt = s.clock;
}

function heatGain(s, amount) {
  if (!s.lesson.done) return Math.min(Math.max(0,B.lessonHeatCap-s.hype),amount * B.lessonHeatFactor);
  if (s.hype >= 70) return amount * B.excessHeatFactor;
  const easy = Math.min(amount,70-s.hype);
  return easy + (amount-easy) * B.excessHeatFactor;
}

function satisfy(s, kind, type) {
  const request = s.request;
  if (!request || request.done) return;
  if (request.id !== kind && !(request.id === 'flower' && kind === 'delivery' && type === 'flower')) return;
  request.done = true;
  addScore(s,Math.round(340 * multiplier(s)));
  s.hype = Math.min(100, s.hype + heatGain(s,10));
  emit(s, 'request', { label: request.label });
  if (s.mumu) breakSilence(s,MUMU.relief.request);
}

export function reward(s, kind, type, x = s.player.x, y = F.floor - 82, details = {}) {
  const [gain, points] = REWARDS[kind];
  const key = kind + (kind === 'hit' ? '/' + type : '');
  s.history = s.history.filter(entry => s.time - entry.at < 12);
  const repeated = s.history.filter(entry => entry.key === key).length;
  const distinct = new Set(s.history.map(entry => entry.kind)).size;
  const fresh = !s.history.some(entry => entry.kind === kind);
  const factor = kind === 'encore' ? 1 : Math.max(.15, .57 ** repeated) * (fresh ? 1 + distinct * .07 : 1);
  s.history.push({ key, kind, at: s.time });
  s.variety = Math.min(5, new Set(s.history.map(entry => entry.kind)).size - 1);
  const help = kind === 'delivery' && s.hype < B.easyHeatThreshold ? B.comebackDelivery : 0;
  const earned = Math.min(100-s.hype,heatGain(s,gain * factor + help));
  s.hype += earned;
  addScore(s,Math.round(points * factor * multiplier(s)));
  s.stats[kind] = (s.stats[kind] ?? 0) + 1;
  if (s.mumu) {
    const relief = MUMU.relief[kind] ?? 0;
    if (kind === 'delivery' && type === 'flower') passLesson(s,'delivery');
    if (relief) breakSilence(s,factor > .38 && (kind!=='delivery' || type==='flower') ? relief : 1);
  }
  if (s.vox) reactToVox(s,kind,type,details);
  if (!s.vox && !s.mumu && B.guardRelief[kind] && factor > .38) {
    s.boss.guard = Math.max(0, s.boss.guard - B.guardRelief[kind]);
  }
  if (factor < .4 && s.time - (s.lastStyle.bored ?? -4) > 3) {
    emit(s, 'bored', { x, y });
    s.lastStyle.bored = s.time;
  }
  emit(s, kind, { type, x, y, gain: earned, stale: factor < .4, ...details });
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
  const x = action.crowd ? 64 : s.boss.x - 42;
  const y = action.crowd ? F.floor - (s.vox && type==='knife' ? 140 : 70) : F.floor - 149;
  const targetX = tutorial ? clamp(s.player.x, 125, 730) : clamp(action.target, 125, 810);
  const flight = action.flight;
  const targetY = F.floor - (action.high ? 151 : type === 'bomb' ? 20 : 53);
  const gravity = F.gravity * PROPS[type].gravity;
  if (type === 'wreath') {
    addProp(s,type,{x,y:F.floor-PROPS.wreath.radius,vx:-410,grounded:.01});
  } else {
    addProp(s, type, {
      x, y, lesson: tutorial ? lessonAt(s).id : null, high: action.high,
      vx:(targetX-x)/flight, vy:(targetY-y)/flight-gravity*flight/2,
      fuse:type === 'bomb' ? (s.blade ? 2.9 : 3.24) : Infinity,
    });
  }
  s.boss.release = .23;
  emit(s, 'release', { type, x, y });
}

function selectPattern(s) {
  const phase = phaseOf(s.boss.hp);
  const patterns = s.vox ? VOX_PATTERNS : s.mumu ? MUMU_PATTERNS : PATTERNS;
  const available = patterns.filter(p => p.phase.includes(phase) && p.id !== s.pattern?.data.id
    && !(s.mumu && phase===0 && p.id==='wreath'));
  const seeded = available[Math.floor(s.random() * available.length)];
  const opening = s.clock < B.openingPressureUntil;
  const tracking = !s.vox && !s.mumu && s.time - s.anchoredAt > 4.9 && (!opening || s.pattern?.data.id !== TRACKING.id);
  const data = tracking ? TRACKING : seeded;
  s.pattern = { data, start: s.time, index: 0, fakeShown: false, target: null };
  const cadence = s.vox ? 1.3-s.vox.support*.0041 : s.mumu ? Math.max(.76,1.13-s.mumu.windows*.072) : opening ? B.openingCadence : 1;
  s.nextPattern = s.time + data.span * cadence;
  if ((!s.vox && !s.mumu) || phase===2 || (s.vox && phase===1)) s.boss.goal = clamp(s.boss.x + data.move, 813, 1000);
  if (data.blade || (s.mumu && phase===2 && s.patternLog.length%3===2)) {
    // The blade's rails remain fixed. Its hatched impact lane is shared with the bomb.
    s.blade = { x: 592, width: data.blade?.width ?? 130, at: s.time + (data.blade?.at ?? 2.04), hit: false };
  }
  s.patternLog.push(data.id);
  emit(s, 'pattern', { name: data.name, phase });
}

function breakSilence(s, amount) {
  const m = s.mumu;
  if (m.until || !amount) return;
  const lost = Math.min(m.silence,amount);
  if (!lost) return;
  m.silence -= lost;
  emit(s,'silenceBreak',{ amount:lost,x:s.boss.x,y:F.floor-210 });
  if (m.silence === 0 && s.lesson.done) openMourning(s);
}

function openMourning(s) {
  const m = s.mumu;
  m.silence = 0;
  m.windows++;
  m.until = s.clock+MUMU.mourning[phaseOf(s.boss.hp)];
  m.offeringAt = s.clock+.38;
  m.offerings = 0;
  m.offeringInterval = !s.lesson.done || s.history.some(entry=>['pose','catch'].includes(entry.kind))
    ? MUMU.offeringInterval : MUMU.sparseInterval;
  s.pattern = null;
  s.blade = null;
  s.boss.goal = s.boss.x;
  s.boss.tell = null;
  for (const p of s.props) {
    if (p.owner!=='boss') continue;
    if (p.type==='bomb') p.live = false;
    else p.owner = 'loose';
  }
  emit(s,'mournStart',{ x:s.boss.x,y:F.floor-200 });
}

function mourningStep(s) {
  const m = s.mumu;
  if (!m.until) return false;
  if (s.clock >= m.until) {
    m.until = 0;
    m.silence = MUMU.silence;
    s.nextPattern = s.time+.16;
    emit(s,'mournEnd');
    return false;
  }
  if (s.clock >= m.offeringAt && m.until - s.clock > .72) {
    const types = s.lesson.done && phaseOf(s.boss.hp)>0 ? ['knife','wreath','flower'] : ['knife','flower','knife'];
    const type = types[m.offerings++ % types.length];
    const x = clamp(s.player.x+44,F.left+35,F.right+45);
    addProp(s,type,{ x,y:F.floor-163,vx:-20,vy:92,owner:'loose',offer:true });
    emit(s,'offering',{type,x,y:F.floor-163});
    m.offeringAt += m.offeringInterval;
  }
  return true;
}

function support(s, points) {
  const v=s.vox;
  if (outageRemaining(s)) return;
  v.support=clamp(v.support+points,0,100);
  if (v.support>0) return;
  v.outageUntil=s.clock+VOX.blackout;
  v.outlets++;
  v.posing=false;
  s.pattern=null;
  s.blade=null;
  s.boss.tell=null;
  s.boss.goal=s.boss.x;
  for (const p of s.props) {
    if (p.owner==='boss' && p.type==='bomb') p.live=false;
    else if (p.owner==='boss') p.owner='loose';
  }
  emit(s,'voxOutage',{x:s.boss.x,y:F.floor-235});
}

function voxHeat(s, change) {
  if (change>0) s.hype=Math.min(100,s.hype+heatGain(s,change));
  else s.hype=Math.max((protectedOpening(s) || s.clock<33) ? Math.min(s.hype,B.protectionFloor) : 0,
    s.hype+change*(s.clock<33 ? .58 : 1));
}

function decideVox(s, action) {
  const v=s.vox;
  const c=v.command;
  if (!c || c.outcome) return;
  const reverse=action==='reverse';
  const real=c.truth;
  c.outcome=action;
  c.revealUntil=s.clock+2.2;
  const backed=!real && reverse && v.audienceTrust>0;
  if (backed) v.audienceTrust--;
  const damage=reverse ? (real ? VOX.reverseRealDamage : !s.lesson.done ? VOX.lessonReverse
    : backed ? VOX.reverseDamage : v.trueFollows>0 ? VOX.trustedReverse : VOX.unsupportedReverse)
    : action==='follow' && real ? VOX.genuineDamage : 0;
  const dealt=Math.min(s.boss.hp,damage*(s.lesson.done ? 1 : .55));
  s.boss.hp-=dealt;
  if (reverse) {
    v.opposingDamage+=dealt;
    if (!real) v.trapReversalDamage+=dealt;
  }
  if (action==='follow') {
    voxHeat(s,real ? VOX.genuineHeat : VOX.falseHeat);
    support(s,real ? -9 : VOX.falseFollowSupport);
    if (real) {
      if (s.lesson.done) {
        v.trueFollows=(v.trueFollows??0)+1;
        v.audienceTrust=Math.min(2,v.audienceTrust+1);
      }
      passLesson(s,'follow');
    }
  } else if (reverse) {
    voxHeat(s,real ? -VOX.reversePenalty : 10);
    support(s,real ? -VOX.realReverseSupport : -VOX.reverseSupport);
    if (!real) passLesson(s,'reverse');
  } else if (action==='miss') support(s,VOX.missSupport);
  if (dealt) s.boss.hurt=.37;
  v.decisions.push({id:c.id,truth:real,action,damage:Number(dealt.toFixed(2)),backed,at:Number(s.clock.toFixed(2))});
  emit(s,'voxDecision',{id:c.id,truth:real,action,damage:dealt,backed,x:s.boss.x,y:F.floor-210});
}

function reactToVox(s, kind, type, details) {
  const c=s.vox.command;
  const action=(kind==='hit' || kind==='throw') ? 'hit' : kind==='delivery' && type==='flower' ? 'flower' : kind;
  const intentional=kind==='pose' || details.order===c?.issued;
  if (c && !c.outcome && s.clock>=c.readyAt && intentional && VOX_COMMANDS.some(def=>def.id===action)) {
    decideVox(s,action===c.id?'follow':'reverse');
  }
  if (kind==='delivery' && type==='mic') {
    voxHeat(s,VOX.micHeat);
    emit(s,'voxAudienceMic',{x:F.crowdGate+85,y:F.floor-95});
  }
}

function issueVox(s, id, truth, duration=VOX.instructionSeconds) {
  const v=s.vox;
  const def=VOX_COMMANDS.find(command=>command.id===id);
  v.lastType=id;
  v.command={...def,truth,ends:s.clock+duration,issued:s.clock,outcome:null,
    rushed:!truth && v.support<35,readyAt:s.clock+.42,offerAt:s.clock+1.1, offered:false};
  emit(s,'voxOrder',{truth,rushed:v.command.rushed,x:s.boss.x,y:F.floor-240});
}

function nextVoxTruth(s, phase) {
  const v=s.vox;
  if (!v.truthBag.length) {
    const bag=phase===0 ? [true,true,false] : [true,false];
    while (bag.length) v.truthBag.push(...bag.splice(Math.floor(s.random()*bag.length),1));
  }
  return v.truthBag.shift();
}

function voxSignals(s) {
  const v=s.vox;
  if (v.command && !v.command.outcome && s.clock>=v.command.ends) decideVox(s,'miss');
  if (!s.lesson.done) {
    if (v.lastLesson!==s.lesson.index) {
      v.lastLesson=s.lesson.index;
      const lesson=lessonAt(s);
      issueVox(s,lesson.command,lesson.truth,lesson.duration);
    }
    return;
  }
  if (s.clock>=v.next) {
    const phase=phaseOf(s.boss.hp);
    if (v.command && !v.command.outcome) decideVox(s,'miss');
    v.next=s.clock+VOX.interval[phase];
    if (v.cancelNext) {
      v.cancelNext=false;
      if (v.command) v.command.revealUntil=s.clock;
      v.decisions.push({id:'mic',truth:null,action:'cancel',damage:0,at:Number(s.clock.toFixed(2))});
      emit(s,'voxCancel');
    } else {
      const first=v.issuedCount++===0;
      const available=VOX_COMMANDS.filter(c=>c.id!==v.lastType);
      const command=first ? VOX_COMMANDS[1] : available[Math.floor(s.random()*available.length)];
      issueVox(s,command.id,first || nextVoxTruth(s,phase));
    }
  }
  const c=v.command;
  if (c && !c.outcome && !c.offered && s.clock>=c.offerAt) {
    c.offered=true;
    if (c.id==='flower' || c.id==='chain' || c.id==='hit' || c.id==='pose') {
      const x=clamp(s.player.x+72,F.left+45,F.right+58);
      const type=c.id==='hit'?'knife':'flower';
      addProp(s,type,{x,y:F.floor-118,vx:-42,vy:31,owner:'loose'});
      if (c.id==='hit') addProp(s,'flower',{x:x-17,y:F.floor-172,vx:18,vy:70,owner:'loose'});
      if (c.id==='chain') addProp(s,'knife',{x:x+139,y:F.floor-98,vx:-181,vy:-27,owner:'loose'});
    }
  }
  if (s.clock>=v.nextMic && !outageRemaining(s)) {
    const x=s.boss.x-55;
    const y=F.floor-191;
    const target=clamp(s.player.x+24,F.left+42,F.right+45);
    const flight=VOX.micFlight;
    const velocity=ballistic({x,y,type:'mic'},{x:target,y:F.floor-59},flight);
    addProp(s,'mic',{x,y,...velocity,owner:'loose'});
    emit(s,'voxMic',{x,y,type:'mic'});
    v.nextMic=s.clock+VOX.micInterval;
  }
}

function bossStep(s, dt) {
  const b = s.boss;
  b.x = approach(b.x,b.goal,dt*(s.mumu ? 54 : phaseOf(b.hp) === 2 ? 182 : 102));
  b.hurt = Math.max(0, b.hurt - dt);
  b.release = Math.max(0, b.release - dt);
  b.tell = null;
  if (!s.lesson.done) {
    lessonStep(s);
    const phase = lessonAt(s);
    if (s.vox && phase) voxSignals(s);
    if (s.mumu || s.vox) {
      if ((s.mumu && mourningStep(s)) || !phase?.times) return;
      const elapsed = s.time - s.lesson.since;
      const release = phase.times[s.lesson.thrown || 0];
      if (elapsed >= release) {
        throwAt(s,phase,true);
        s.lesson.thrown = (s.lesson.thrown || 0) + 1;
      } else if (elapsed > release-.42) {
        b.tell = {type:phase.type,progress:1-(release-elapsed)/.42};
      }
      return;
    }
    if (phase?.type && !s.lesson.thrown) {
      const elapsed = s.time - s.lesson.since;
      if (elapsed >= phase.tell + .5) {
        throwAt(s,phase,true);
        s.lesson.thrown = true;
      } else if (elapsed >= phase.tell) {
        b.tell = { type: phase.type, progress: (elapsed - phase.tell) / .5 };
      }
    }
    return;
  }
  if (s.mumu && mourningStep(s)) return;
  if (s.vox) {
    voxSignals(s);
    if (outageRemaining(s)) return;
    if (s.vox.outageUntil) {
      s.vox.outageUntil=0;
      s.vox.support=VOX.resetSupport;
      s.nextPattern=s.time+.34;
      emit(s,'voxOnAir');
    }
  }
  if (s.time >= s.nextPattern) selectPattern(s);
  const p = s.pattern;
  if (!p) return;
  const age = s.time - p.start;
  if (s.vox) {
    const pose=p.data.pose;
    s.vox.posing=Boolean(pose && age>=pose.at && age<pose.at+pose.length);
  }
  const action = p.data.actions[p.index];
  if (p.data.fake && age < p.data.fake) {
    b.tell = { type: 'fake', progress: clamp(age / p.data.fake, 0, 1) };
  } else if (action) {
    const left = action.at - age;
    if (left <= (action.high ? .76 : .4) && p.target === null) p.target = s.player.x + action.lead;
    if (left <= 0) {
      const pace = s.vox ? 1.13-s.vox.support*.004 : s.clock < B.openingPressureUntil && phaseOf(b.hp) === 0 ? 1.18 : 1;
      throwAt(s, { ...action, target: p.target, flight: action.flight * pace });
      p.target = null;
      p.index++;
    } else if (left < .57) {
      b.tell = { type: action.type, crowd:action.crowd, high: action.high, progress: 1 - left / .57 };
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
  if (p.type==='wreath') {
    velocity.vx = Math.sign(velocity.vx || s.boss.x-p.x)*710;
    velocity.vy = 0;
  }
  p.vx = velocity.vx;
  p.vy = velocity.vy;
  p.owner = 'riva';
  if (s.vox) p.order=s.vox.command?.issued;
  if (p.type==='wreath') p.y = foot(p);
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
  const protectedRun = protectedOpening(s);
  const damage = amount * (protectedRun ? B.protectionDamage : s.clock < B.openingPressureUntil ? (s.vox ? VOX.earlyDamage : B.openingDamage) : 1);
  s.hype = Math.max(protectedRun ? Math.min(s.hype,B.protectionFloor) : 0, s.hype - damage);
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

function hitBoss(s, amount, type, source, precise = false, order) {
  const exposed = s.mumu && mournRemaining(s)>0;
  const guardScale = s.vox ? (voxVulnerable(s) ? VOX.exposed : 1) : s.mumu ? (exposed ? MUMU.exposed : MUMU.shield)
    : source === 'kick' || source === 'chain' ? B.guardReduction[s.boss.guard] : 1;
  if (!s.mumu || source!=='encore') amount *= guardScale;
  if (source !== 'encore' && source !== 'rig') amount *= s.vox ? (precise || source==='throw' ? VOX.preciseDamage : VOX.normalDamage) :
    precise || source === 'throw' ? B.preciseDamage : s.mumu ? MUMU.regularDamage : B.regularDamage;
  if (!s.vox && !s.mumu && source === 'kick') {
    const previous = s.boss.guard;
    s.boss.guard = Math.min(GUARD_LIMIT, previous + 1);
    s.boss.guardUntil = s.clock + B.guardWait;
    const remaining = GUARD_LIMIT - s.boss.guard;
    if (remaining > 0 && remaining <= 2) emit(s,'guardWarning',{ remaining });
    if (previous < GUARD_LIMIT && isGuarding(s)) {
      s.stats.guardActivations = (s.stats.guardActivations ?? 0) + 1;
      emit(s,'guardHelp', { first: s.stats.guardActivations === 1 });
    }
  }
  if (s.mumu) {
    if (!s.lesson.done) amount *= .68;
    s.mumu[exposed ? 'exposedDamage' : 'shieldedDamage'] += Math.min(s.boss.hp,amount);
    passLesson(s,exposed ? 'mourning' : 'shield');
    if (type==='wreath' && !exposed) breakSilence(s,MUMU.wreathBreak);
  }
  s.boss.hp = Math.max(0, s.boss.hp - amount);
  s.boss.hurt = .37;
  if (s.vox && type==='mic') {
    s.vox.cancelNext=true;
    support(s,-VOX.micSupport);
    emit(s,'voxMicHit',{x:s.boss.x,y:F.floor-195});
  }
  if (source !== 'encore' && source !== 'rig') {
    reward(s, source === 'throw' ? 'throw' : 'hit', type, s.boss.x, F.floor - 140, { guardScale, mumu:Boolean(s.mumu), vox:Boolean(s.vox), exposed:Boolean(exposed), order });
  }
  emit(s, 'bossHit', { x: s.boss.x, y: F.floor - 106, type, amount, guardScale, mumu:Boolean(s.mumu), vox:Boolean(s.vox), exposed:Boolean(exposed) });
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
    s.hype = B.encoreHeat;
    p.invincible = 2;
    p.hurt = 0;
    reward(s, 'encore');
    if (!s.mumu || mournRemaining(s)>0) hitBoss(s,s.vox ? VOX.encoreDamage : s.mumu ? MUMU.encoreOpen : B.encoreDamage,'encore','encore');
    else breakSilence(s,MUMU.encoreShield);
  }
  const move = clamp(input.move ?? 0, -1, 1);
  if (move && p.dash === 0) p.face = move;
  if (input.dash && p.dashCooldown === 0 && p.hurt === 0) {
    p.dash = F.dashTime;
    p.dashCooldown = F.dashCooldown;
    p.invincible = Math.max(p.invincible, F.dashTime);
    p.vx = p.face * F.dashSpeed;
    p.pose = 0;
    s.stats.dash = (s.stats.dash ?? 0) + 1;
    emit(s, 'dash', { x: p.x, y: F.floor - 32 });
  }
  p.posing = Boolean(input.pose && p.dash === 0 && p.hurt === 0 && p.kick === 0);
  const speed = F.speed * (p.holding ? .58 : 1);
  if (p.dash === 0) p.vx = approach(p.vx, p.posing || p.hurt ? 0 : move * speed, dt * 3500);
  const nextX = p.x + dt * p.vx;
  p.x = clamp(nextX, F.left, F.right);
  if (nextX > F.right || nextX < F.left) p.vx = 0;
  if (lessonAt(s)?.id === 'move' && Math.abs(p.x - s.anchor) >= 45 && inLight(s)) passLesson(s,'move');
  if (Math.abs(p.x - s.anchor) > 75) {
    s.anchor = p.x;
    s.anchoredAt = s.time;
  }
  if (p.kickQueue > 0 && !p.kick && !p.posing && !p.hurt) {
    const prop = kickCandidate(s);
    if (prop) {
      p.kickQueue = 0;
      if (prop.lesson === 'kick') passLesson(s,'kick');
      s.stats.kick = (s.stats.kick ?? 0) + 1;
      p.kick = .26;
      const perfect = prop.owner === 'boss' && !prop.grounded && distance(prop, playerPoint(s)) < 50;
      returnProp(s, prop, p.kickAim, 'kick');
      prop.precise = perfect;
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
    p.kick = s.mumu ? MUMU.whiffRecovery : B.whiffRecovery;
  }
  if (p.catchQueue > 0 && !p.posing && !p.hurt && !p.dash) {
    if (p.holding) {
      const prop = addProp(s, 'flower', { x: p.x, y: F.floor - 71 });
      returnProp(s, prop, p.catchAim, 'throw');
      p.face = Math.sign(prop.vx) || p.face;
      p.receive = .23;
      p.holding = false;
      p.catchQueue = 0;
      s.stats.toss = (s.stats.toss ?? 0) + 1;
      emit(s, 'toss', { type: prop.type, x: prop.x, y: prop.y });
    } else {
      const flower = s.props.find(prop => prop.type === 'flower' && prop.owner !== 'riva' && prop.live && distance(prop, playerPoint(s)) < F.catchRange);
      if (flower) {
        flower.live = false;
        if (flower.lesson === 'catch') passLesson(s,'catch');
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
    if (p.pose >= POSE_SECONDS) {
      p.poseDone = true;
      passLesson(s,'pose');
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
    hitBoss(s, B.rigDamage, 'bomb', 'rig');
  } else if (p.owner === 'riva' && Math.abs(p.x - s.boss.x) < radius) {
    hitBoss(s, PROPS.bomb.damage, 'bomb', p.source,p.precise,p.order);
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
      else hurtPlayer(s, B.bladeHurt, 'blade');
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
  else p.vx *= Math.exp(-dt * (p.type === 'wreath' ? .31 : p.type === 'bomb' ? 1.15 : p.owner === 'riva' ? .95 : 4.5));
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
    if (p.type==='wreath') p.angle += p.vx/PROPS.wreath.radius*dt;
    else if (!p.grounded) p.angle += def.spin * dt * (p.vx < 0 ? -1 : 1);
    floorBounce(s, p, def, dt);
    if (p.type==='wreath' && p.grounded && Math.abs(p.vx)>95) {
      p.rollTick = (p.rollTick ?? 0)-dt;
      if (p.rollTick<=0) {
        p.rollTick = .32-clamp(Math.abs(p.vx)/710,0,1)*.18;
        emit(s,'wreathRoll',{x:p.x,y:p.y,type:p.type});
      }
    }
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
    if (p.type==='wreath' && p.owner==='boss' && Math.abs(p.x-center.x)<29 && p.y>F.floor-45) {
      if (!s.player.invincible) {
        hurtPlayer(s,def.hurt,'wreath');
        p.live = false;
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
        hurtPlayer(s, p.high ? def.hurt + B.highKnifeBonus : def.hurt, p.type);
      }
    }
    if (p.owner === 'riva' && p.grace === 0) {
      if (p.x <= F.crowdGate && p.y > F.floor - 171) {
        reward(s, 'delivery', p.type, Math.max(p.x, 30), F.floor - 84, {order:p.order});
        p.live = false;
      } else if (Math.abs(p.x - s.boss.x) < 35 + def.radius && p.y > F.floor - 181 && p.y <= F.floor) {
        hitBoss(s, def.damage, p.type, p.source,p.precise,p.order);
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
      if (s.vox) q.order=p.order;
      q.grounded = 0;
      q.grace = .11;
      q.vx = p.vx * .85;
      q.vy = p.vy * .58 - 155;
      if (q.type==='wreath') {
        q.y = foot(q);
        q.vy = 0;
      }
      p.vx *= .37;
      p.vy -= 95;
      reward(s, 'chain', q.type, q.x, q.y, {order:p.order});
      break;
    }
  }
  s.props = s.props.filter(prop => prop.live);
}

function updateRequest(s) {
  if (s.time < s.nextRequest) return;
  if (s.request && !s.request.done) emit(s,'requestMiss',{ label:s.request.label });
  s.requestIndex = (s.requestIndex + 1) % REQUESTS.length;
  s.request = { ...REQUESTS[s.requestIndex], done: false, until: s.nextRequest + 15 };
  if (s.mumu && s.request.id==='throw') s.request.label = 'キャッチ投げをムムへ';
  s.nextRequest += 15;
  emit(s, 'requestNew', { label: s.request.label });
}

export function advance(s, input = {}, dt = STEP) {
  if (s.result) return;
  s.clock = Math.min(F.duration, s.clock + dt);
  if (input.pose && !s.player.poseHeld) s.stats.poseAttempts = (s.stats.poseAttempts ?? 0) + 1;
  s.player.poseHeld = Boolean(input.pose);
  if (input.kick && !s.player.kickQueue && !s.player.kick) {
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
  if (s.boss.guard > 0 && s.clock >= s.boss.guardUntil) {
    s.boss.guard--;
    s.boss.guardUntil = s.clock + B.guardStep;
  }
  const poseRetry = lessonAt(s)?.id === 'pose' && s.lesson.retry;
  if (s.time > 6 && s.hype < 100 && !poseRetry) {
    const floor = protectedOpening(s) ? Math.min(s.hype,B.protectionFloor) : 0;
    const decay=s.vox ? (s.vox.posing && !inLight(s) ? 1.91 : .86) : s.mumu ? MUMU.decay : F.decay;
    s.hype = Math.max(floor, s.hype - decay * dt);
  }
  s.history = s.history.filter(entry => s.time - entry.at < 12);
  s.variety = clamp(new Set(s.history.map(entry => entry.kind)).size - 1, 0, 5);
  if (!s.vox) updateRequest(s);
  if (s.hype > 0) {
    bossStep(s, motion);
    actions(s, input, motion);
    bladeStep(s);
    if (s.boss.hp > 0 && s.hype > 0) propStep(s, motion);
  }
  if (s.hype <= 0) s.result = 'hype';
  else if (s.boss.hp <= 0) s.result = 'win';
  else if (s.clock >= F.duration - 1e-8) s.result = 'timeout';
  if (s.result) {
    settleScore(s);
    emit(s, 'end', { result: s.result });
  }
}
