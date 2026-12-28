import { VOX, outageRemaining } from './vox.mjs';
import { MUMU, mournRemaining } from './mumu.mjs';
import { FIELD as F } from './data.mjs';
import { advance, createRun, isGuarding, lessonAt, playtestLog, poseCharge, inLight, protectedOpening, multiplier, phaseOf, rankOf, STEP, takeEvents } from './sim.mjs';
import { createView } from './view.mjs';
import { createSound } from './audio.mjs';

const $ = id => document.getElementById(id);
const canvas = $('stage');
const view = createView(canvas);
const sound = createSound();
const coarse = matchMedia('(pointer: coarse)');
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const params = new URLSearchParams(location.search);
const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const initialSeed = params.has('seed') && /^\d+$/.test(params.get('seed')) ? Number(params.get('seed')) >>> 0 : randomSeed();
const stored = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem('encore.vslice.' + key)) ?? fallback; } catch { return fallback; }
};
const save = (key, value) => {
  try { localStorage.setItem('encore.vslice.' + key,JSON.stringify(value)); } catch { /* browser storage is optional */ }
};
let muted = stored('muted',false);
let reduced = stored('reduced',preference.matches);
let s = createRun(initialSeed);
let status = 'intro';
let keys = new Set();
let holds = new Map();
let queued = {};
let pointer = null;
let pointerOver = false;
let aim = 'boss';
const touchModes = { lob:'山なり', roll:'転がす', crowd:'客席' };
let kickSwipe = null;
let notice = null;
let requestFeedback = null;
let voxCancelUntil = 0;
let attack = '';
let attackUntil = 0;
let previous = performance.now();
let accumulator = 0;
const telemetry = params.has('bench') ? {
  frames: [], updates: [], events: [], paths: [],
  get state() { return s; },
  get status() { return status; },
  get input() { return readInput(); },
} : null;
if (telemetry) window.encoreBench = telemetry;
const actionKeys = { z:'kick',j:'kick',x:'catch',k:'catch',shift:'dash',' ':'encore' };
const heldKeys = new Set(['arrowleft','arrowright','arrowup','arrowdown','a','d','c','l']);
const bossName = () => s.vox ? VOX.name : s.mumu ? MUMU.name : 'チカ';
const phaseNames = ['I　狙い撃ち','II　二連投・落刃','III　移動連投'];
const displays = Object.fromEntries(['hype','hp','clock','score','multiplier','phase','seed','prompt','pause','request','attack','ready','touch-encore','heat-protection','hud','guide','pose-hold','pose-key','prompt-text'].map(id => [id,$(id)]));
const requestLabel = displays.request.querySelector('strong');
const requestTimer = displays.request.querySelector('small');
const fillHype = $('hype-fill');
const fillHP = $('hp-fill');
const setText = (element, value) => { if (element.textContent !== value) element.textContent = value; };

function syncSettings() {
  $('sound').textContent = muted ? '音 OFF' : '音 ON';
  $('sound').setAttribute('aria-pressed',muted);
  $('reduced').textContent = reduced ? '演出 軽減' : '演出 標準';
  $('reduced').setAttribute('aria-pressed',reduced);
  sound.mute(muted);
}
function resetInputs() {
  keys.clear();
  holds.clear();
  queued = {};
  pointer = null;
  pointerOver = false;
  aim = 'boss';
  kickSwipe = null;
  updateTouchAim('boss');
}
function screen(next) {
  status = next;
  displays.hud.hidden = next === 'intro';
  $('overlay').hidden = next === 'playing';
  $('overlay').classList.toggle('modal',next !== 'intro');
  $('intro').hidden = next !== 'intro';
  $('paused').hidden = next !== 'pause';
  $('result').hidden = next !== 'result';
  displays.pause.disabled = next !== 'playing' && next !== 'pause';
  displays.pause.textContent = next === 'pause' ? '▶' : 'Ⅱ';
  displays.pause.setAttribute('aria-label',next === 'pause' ? '再開' : '一時停止');
  $('touch').hidden = !coarse.matches || next !== 'playing';
  if (next === 'pause') $('resume').focus();
  if (next === 'result') $('retry').focus();
}
function start(seed, encounter = s.encounter) {
  s = createRun(seed,encounter);
  document.body.dataset.encounter = s.encounter;
  $('boss-name').textContent = bossName();
  attack = '';
  attackUntil = 0;
  notice = null;
  requestFeedback = null;
  voxCancelUntil = 0;
  accumulator = 0;
  view.reset();
  resetInputs();
  screen('playing');
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  sound.play(true);
  if (telemetry) {
    for (const key of ['frames','updates','events','paths']) telemetry[key].length = 0;
  }
}
function togglePause() {
  if (status === 'playing') {
    sound.pause();
    resetInputs();
    screen('pause');
  } else if (status === 'pause') {
    screen('playing');
    document.activeElement?.blur();
    sound.play();
  }
}
function end() {
  sound.pause();
  resetInputs();
  $('verdict').textContent = { win:'勝利 ／ ' + bossName() + 'の余裕を削り切った',hype:'敗北 ／ 熱狂が尽きた',timeout:'敗北 ／ 時間切れ' }[s.result];
  $('rank').textContent = rankOf(s);
  $('result-score').textContent = s.score.toLocaleString() + ' 点 ／ ' + s.clock.toFixed(1) + ' 秒';
  $('result-bonus').textContent = s.result === 'win'
    ? ['勝利 +' + s.bonuses.win.toLocaleString(), '残り時間 +' + s.bonuses.time.toLocaleString(),
        '残り熱狂 +' + s.bonuses.heat.toLocaleString()].join('　')
    : bossName() + 'の余裕 あと ' + Math.ceil(s.boss.hp) + '% ／ 残り熱狂 ' + Math.floor(s.hype) + '%';
  $('result-log').value = JSON.stringify(playtestLog(s),null,2);
  $('result-log').hidden = true;
  $('copy-status').hidden = true;
  $('result-styles').textContent = [bossName() + '命中 ' + ((s.stats.hit??0)+(s.stats.throw??0)), '配達 ' + (s.stats.delivery??0), '連鎖 ' + (s.stats.chain??0), 'ポーズ ' + (s.stats.pose??0)].join('　');
  screen('result');
}
function pointerAt(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX-rect.left)/rect.width*F.width, y: (event.clientY-rect.top)/rect.height*F.height };
}

window.addEventListener('keydown', e => {
  const key = e.key.toLowerCase();
  if (key === 'escape' || key === 'p') {
    if (!e.repeat) togglePause();
    return;
  }
  if (status !== 'playing' || (!heldKeys.has(key) && !actionKeys[key])) return;
  if (key === ' ' && e.target instanceof HTMLButtonElement && e.target === document.activeElement) return;
  e.preventDefault();
  pointerOver = false;
  if (heldKeys.has(key)) keys.add(key);
  const action = actionKeys[key];
  if (action && !e.repeat) {
    queued[action] = true;
    if (action === 'kick' || action === 'catch') queued[action + 'Aim'] = readInput();
  }
});
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => {
  if (status === 'playing') togglePause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && status === 'playing') togglePause();
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse' && status === 'playing') {
    pointer = pointerAt(e);
    pointerOver = true;
  }
});
canvas.addEventListener('pointerleave', () => { pointerOver = false; });
canvas.addEventListener('pointerdown', e => {
  if (status !== 'playing') return;
  if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
  e.preventDefault();
  pointer = pointerAt(e);
  pointerOver = e.pointerType === 'mouse';
  const action = e.button === 2 ? 'catch' : 'kick';
  queued[action] = true;
  queued[action + 'Aim'] = { ...readInput(), pointer };
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
function updateTouchAim(mode) {
  aim = mode;
  const label = mode==='boss' ? bossName() : touchModes[mode];
  $('touch-aim').textContent = label;
  $('touch-kick').setAttribute('aria-label','キック。狙い ' + label);
}
for (const button of $('touch').querySelectorAll('button[data-hold],button[data-action]:not(#touch-kick)')) {
  button.addEventListener('pointerdown', e => {
    if (status !== 'playing' || button.disabled) return;
    e.preventDefault();
    const action = button.dataset.action;
    if (action) {
      queued[action] = true;
      if (action === 'kick' || action === 'catch') queued[action + 'Aim'] = readInput();
    } else {
      button.setPointerCapture(e.pointerId);
      holds.set(e.pointerId,button.dataset.hold);
    }
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) {
    button.addEventListener(event,e => holds.delete(e.pointerId));
  }
}
const touchKick = $('touch-kick');
touchKick.addEventListener('pointerdown',e=>{
  if (status !== 'playing' || kickSwipe) return;
  e.preventDefault();
  touchKick.setPointerCapture(e.pointerId);
  kickSwipe = { id:e.pointerId, x:e.clientX, y:e.clientY };
});
touchKick.addEventListener('pointerup',e=>{
  if (!kickSwipe || kickSwipe.id !== e.pointerId || status !== 'playing') return;
  const dx = e.clientX-kickSwipe.x, dy = e.clientY-kickSwipe.y;
  kickSwipe = null;
  if (Math.hypot(dx,dy) >= 14) {
    updateTouchAim(Math.abs(dx)>Math.abs(dy) ? (dx<0 ? 'crowd' : 'boss') : (dy<0 ? 'lob' : 'roll'));
  }
  queued.kick = true;
  queued.kickAim = readInput();
});
touchKick.addEventListener('lostpointercapture',e=>{
  if (kickSwipe?.id === e.pointerId) kickSwipe = null;
});
displays['touch-encore'].onclick = () => { if (status === 'playing') queued.encore = true; };
$('copy-log').onclick = async () => {
  const field = $('result-log');
  const copyStatus = $('copy-status');
  copyStatus.hidden = false;
  try {
    await navigator.clipboard.writeText(field.value);
    copyStatus.textContent = 'プレイテストログをコピーしました';
  } catch {
    field.hidden = false;
    field.focus();
    field.select();
    copyStatus.textContent = '選択したログを手動でコピーできます';
  }
};
$('start').onclick = () => start(s.seed,'chika');
$('start-mumu').onclick = () => start(s.seed,'mumu');
if ($('start-vox')) $('start-vox').onclick = () => start(s.seed,'vox');
for (const button of document.querySelectorAll('[data-title]')) {
  button.onclick = () => {
    sound.pause();
    resetInputs();
    view.reset();
    s = createRun(s.seed);
    document.body.dataset.encounter = 'chika';
    screen('intro');
    $('start').focus();
  };
}
$('retry').onclick = () => start(randomSeed());
$('same').onclick = $('pause-retry').onclick = () => start(s.seed);
$('pause').onclick = $('resume').onclick = togglePause;
$('sound').onclick = () => { muted = !muted; save('muted',muted); syncSettings(); };
$('reduced').onclick = () => { reduced = !reduced; save('reduced',reduced); syncSettings(); };
coarse.addEventListener('change', () => { $('touch').hidden = !coarse.matches || status !== 'playing'; });

function readInput() {
  const held = [...holds.values()];
  const left = keys.has('a') || keys.has('arrowleft') || held.includes('left');
  const right = keys.has('d') || keys.has('arrowright') || held.includes('right');
  return {
    move:Number(right)-Number(left), up:keys.has('arrowup'), down:keys.has('arrowdown'), aim,
    pose:keys.has('c') || keys.has('l') || held.includes('pose'),
    pointer:pointerOver ? pointer : null, active:status === 'playing', intro:status === 'intro', hasVox:Boolean($('start-vox')),
  };
}
function syncVoxCard(live) {
  const card=$('vox-order');
  if (!card) return;
  const v=s.vox;
  const c=v?.command;
  const cancelled=live && v && s.clock<voxCancelUntil;
  const shown=live && v && (cancelled || c && (!c.outcome || s.clock<c.revealUntil));
  card.hidden=!shown;
  if (!shown) return;
  card.dataset.signal=cancelled ? 'silenced' : c.outcome ? 'resolved' : c.truth ? 'audience' : 'solo';
  setText($('vox-cue'),cancelled ? '放送を遮断' : c.outcome ? '判定結果' : 'ヴォックスの指示');
  setText($('vox-order-label'),cancelled ? '次の指示は中止' : c.label);
  setText($('vox-clock'),cancelled || c.outcome ? '' : Math.max(0,Math.ceil(c.ends-s.clock))+'秒');
  let message='';
  if (cancelled) message='マイクの返球が効いた';
  else if (!c.outcome) message=c.truth ? '「さあ、お客様と一緒に！」' : c.rushed ? '「い、今すぐだっ！」' : '「今すぐだ！ 聞こえてるか？」';
  else if (c.outcome==='miss') message=(c.truth?'本物':'罠')+'を見送り ／ 支持↑';
  else if (c.outcome==='follow') message=c.truth ? '本物に従った ／ 熱狂↑・余裕↓' : '罠に従った ／ ヴォックスの支持↑';
  else {
    const backed=v.decisions.at(-1)?.backed;
    message=c.truth ? '本物に逆らった ／ 逆転・熱狂↓・支持↓' : backed ? '罠に逆らった！ 逆転！ ／ 観客が後押し！' : '罠に逆らった！ 逆転！ ／ 支持↓・余裕↓';
  }
  setText($('vox-result'),message);
}

function syncHud() {
  const live = status === 'playing';
  setText(displays.hype, Math.floor(s.hype+1e-8) + '%');
  setText(displays.hp, Math.ceil(s.boss.hp) + '%');
  fillHype.style.transform = 'scaleX(' + s.hype / 100 + ')';
  fillHP.style.transform = 'scaleX(' + s.boss.hp / 100 + ')';
  setText(displays.multiplier,'×' + multiplier(s).toFixed(2));
  setText(displays.score,String(s.score).padStart(6,'0'));
  setText(displays.clock,Math.max(0,F.duration - s.clock).toFixed(1));
  displays.clock.parentElement.classList.toggle('danger',F.duration - s.clock < 12);
  const lesson = live ? lessonAt(s) : null;
  const outage=live ? outageRemaining(s) : 0;
  const voxPose=live && s.vox?.posing;
  const mourning = live ? mournRemaining(s) : 0;
  const mumuPhase = ['I　花と刃','II　花輪と爆弾','III　棺と落刃'];
  displays.phase.hidden = Boolean(lesson) && !s.mumu && !s.vox;
  setText(displays.phase,s.vox ? (outage ? '放送事故　返球150%' : voxPose ? '司会のポーズ　返球150%'
    : ['I　交差連投','II　罠と移動照明','III　独占スポットライト'][phaseOf(s.boss.hp)]) : s.mumu ? (mourning ? '黙祷　返球150%' : mumuPhase[phaseOf(s.boss.hp)]) : isGuarding(s) ? '見切り中　返球ダメージ35%' : phaseNames[phaseOf(s.boss.hp)]);
  displays['heat-protection'].hidden = !live || !protectedOpening(s);
  setText(displays.seed,'SEED ' + s.seed);
  displays.guide.hidden = status !== 'pause' && status !== 'intro' && !lesson;
  displays.seed.hidden=status==='intro';
  syncVoxCard(live);

  const validWarning = s.mumu || notice?.tone !== 'warning' || s.boss.guard >= 3;
  const hint = live && !lesson && notice && s.clock < notice.until && validWarning ? notice : null;
  const poseLesson = lesson?.id === 'pose';
  displays.prompt.hidden = !lesson && !hint && !mourning && !outage && !voxPose;
  displays.prompt.dataset.tone = (mourning || outage || voxPose) ? 'mourning' : hint?.tone ?? (s.lesson.retry ? 'retry' : '');
  displays['pose-hold'].hidden = !poseLesson;
  if (outage || voxPose) {
    const timer=outage ? '　' + (Math.ceil(outage*10)/10).toFixed(1) + '秒' : '';
    setText(displays['prompt-text'],outage ? '放送事故・今だ！'+timer+'　返球150%' : '司会のポーズ中　光の中で魅せろ！');
  } else if (mourning) {
    const seconds = (Math.ceil(mourning*10)/10).toFixed(1);
    const instruction = lesson ? (coarse.matches ? 'キックを→で返す' : '小道具をムムへ返す') : '返球150%';
    setText(displays['prompt-text'],'黙祷中・今だ！　' + seconds + '秒　' + instruction);
  } else if (poseLesson) {
    const outside = s.player.poseHeld && !inLight(s);
    setText(displays['prompt-text'],outside ? '先に光の中へ' : s.lesson.retry ? 'もう一度、光の中で' : '光の中で');
    setText(displays['pose-key'],coarse.matches ? 'ポーズ' : 'C');
    displays['pose-key'].style.setProperty('--charge',poseCharge(s)*100 + '%');
    displays['pose-key'].classList.toggle('held',s.player.poseHeld);
  } else if (lesson || hint) {
    const label = lesson ? (coarse.matches ? lesson.touch : lesson.text) : (coarse.matches ? hint.touch : hint.label);
    setText(displays['prompt-text'],lesson && s.lesson.retry ? 'もう一度　' + label : label);
  }

  const feedback = requestFeedback && s.clock < requestFeedback.until ? requestFeedback : null;
  const showRequest = live && !lesson && (feedback || (s.request && !s.request.done));
  displays.request.hidden = !showRequest;
  if (showRequest) {
    setText(requestLabel,feedback ? feedback.label : s.request.label);
    setText(requestTimer,feedback ? (feedback.done ? '✓ 達成' : '✕ 未達成') : Math.max(0,Math.ceil(s.request.until-s.time)) + 's');
    displays.request.dataset.outcome = feedback ? (feedback.done ? 'done' : 'missed') : '';
  }
  displays.attack.hidden = !live || Boolean(lesson || hint || feedback || mourning || outage || (s.vox?.command && !s.vox.command.outcome)) || !attack || s.time > attackUntil;
  if (attack) setText(displays.attack,attack);
  displays.ready.hidden = !live || s.hype < 100 || coarse.matches;
  displays['touch-encore'].hidden = !live || !coarse.matches || s.hype < 100;
}
function frame(now) {
  const elapsed = now - previous;
  previous = now;
  const dt = Math.min(.12,elapsed / 1000);
  const startTime = performance.now();
  const input = readInput();
  if (status === 'playing') {
    accumulator += dt;
    while (accumulator >= STEP && !s.result) {
      advance(s,{ ...input,...queued },STEP);
      if (telemetry && Object.keys(queued).length) telemetry.paths.push({ at:s.time,...input,...queued });
      queued = {};
      accumulator -= STEP;
    }
    for (const event of takeEvents(s)) {
      if (event.kind === 'voxCancel') voxCancelUntil=s.clock+2.5;
      if (event.kind === 'mournEnd') {
        const label = '盾が戻った　配達・ポーズで静寂を崩せ';
        notice = {label,touch:label,tone:'warning',until:s.clock+2.3};
      }
      if (event.kind === 'pattern') { attack = event.name; attackUntil = s.time + 1.1; }
      if (event.kind === 'lessonEnd' && event.poseSkipped) {
        notice = { label:'あとで光の中で C を長押し', touch:'あとで光の中で「ポーズ」を長押し', tone:'retry', until:s.clock+2.6 };
      }
      if (event.kind === 'guardWarning' && !(notice?.tone === 'guard' && s.clock < notice.until)) {
        const label = 'あと' + event.remaining + '回で見切られる';
        notice = { label, touch:label, tone:'warning', until:s.clock+2.4 };
      }
      if (event.kind === 'guardHelp') {
        const label = event.first ? '見切られた！ ポーズ・投げ・配達で崩せ' : '見切り中　技を変えて崩せ';
        notice = { label, touch:label, tone:'guard', until:s.clock+(event.first ? 4 : 2.2) };
      }
      if (event.kind === 'request' || event.kind === 'requestMiss') {
        requestFeedback = { label:event.label, done:event.kind==='request', until:s.clock+1.8 };
      }
      view.notify(event,reduced);
      sound.effect(event);
      if (telemetry) telemetry.events.push({ ...event, at:s.time });
    }
    sound.update(s.hype,mournRemaining(s)>0 || outageRemaining(s)>0);
    if (s.result) end();
  }
  syncHud();
  view.frame(s,input,status === 'pause' ? 0 : dt,reduced);
  if (telemetry && status === 'playing') {
    telemetry.frames.push(elapsed);
    telemetry.updates.push(performance.now()-startTime);
  }
  requestAnimationFrame(frame);
}

syncSettings();
screen('intro');
requestAnimationFrame(frame);
