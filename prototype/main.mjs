import { FIELD as F } from './data.mjs';
import { advance, createRun, isGuarding, lessonAt, playtestLog, protectedOpening, multiplier, phaseOf, rankOf, STEP, takeEvents } from './sim.mjs';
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
const touchModes = { boss:'チカ', lob:'山なり', roll:'転がす', crowd:'客席' };
let kickSwipe = null;
let helpUntil = 0;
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
const phaseNames = ['I　狙い撃ち','II　二連投・落刃','III　移動連投'];
const displays = Object.fromEntries(['hype','hp','clock','score','multiplier','phase','seed','prompt','pause','request','attack','ready','touch-encore','guard-help','heat-protection'].map(id => [id,$(id)]));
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
function start(seed) {
  s = createRun(seed);
  attack = '';
  attackUntil = 0;
  helpUntil = 0;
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
  $('verdict').textContent = { win:'勝利 ／ チカの余裕を削り切った',hype:'敗北 ／ 熱狂が尽きた',timeout:'敗北 ／ 時間切れ' }[s.result];
  $('rank').textContent = rankOf(s);
  $('result-score').textContent = s.score.toLocaleString() + ' 点 ／ ' + s.clock.toFixed(1) + ' 秒';
  $('result-bonus').textContent = s.result === 'win'
    ? ['勝利 +' + s.bonuses.win.toLocaleString(), '残り時間 +' + s.bonuses.time.toLocaleString(),
        '残り熱狂 +' + s.bonuses.heat.toLocaleString()].join('　')
    : 'チカの余裕 あと ' + Math.ceil(s.boss.hp) + '% ／ 残り熱狂 ' + Math.floor(s.hype) + '%';
  $('result-log').value = JSON.stringify(playtestLog(s),null,2);
  $('result-log').hidden = true;
  $('copy-status').hidden = true;
  $('result-styles').textContent = ['チカ命中 ' + ((s.stats.hit??0)+(s.stats.throw??0)), '配達 ' + (s.stats.delivery??0), '連鎖 ' + (s.stats.chain??0), 'ポーズ ' + (s.stats.pose??0)].join('　');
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
  $('touch-aim').textContent = touchModes[mode];
  $('touch-kick').setAttribute('aria-label','キック。狙い ' + touchModes[mode]);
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
$('start').onclick = () => start(s.seed);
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
    pointer:pointerOver ? pointer : null, active:status === 'playing', intro:status === 'intro',
  };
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
  setText(displays.phase,isGuarding(s) ? '見切り中　返球ダメージ35%' : phaseNames[phaseOf(s.boss.hp)]);
  displays['guard-help'].hidden = !live || s.clock > helpUntil || helpUntil === 0;
  displays['heat-protection'].hidden = !live || !protectedOpening(s);
  setText(displays.seed,'SEED ' + s.seed);
  const lesson = live ? lessonAt(s) : null;
  displays.prompt.hidden = !lesson;
  if (lesson) {
    const label = coarse.matches ? lesson.touch : lesson.text;
    setText(displays.prompt,s.lesson.retry ? 'もう一度　' + label : label);
    displays.prompt.classList.toggle('retry',s.lesson.retry);
  }
  displays.request.hidden = !live || !s.request;
  if (s.request) {
    setText(requestLabel,s.request.label);
    setText(requestTimer,s.request.done ? '達成' : Math.max(0,Math.ceil(s.request.until-s.time)) + 's');
    displays.request.classList.toggle('done',s.request.done);
  }
  displays.attack.hidden = !live || !attack || s.time > attackUntil;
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
      if (event.kind === 'pattern') { attack = event.name; attackUntil = s.time + 1.1; }
      if (event.kind === 'guardHelp') {
        helpUntil = s.clock + 5;
        setText(displays['guard-help'],'見切られた！ ポーズ・キャッチ投げ・配達・連鎖で崩せ');
      }
      view.notify(event,reduced);
      sound.effect(event);
      if (telemetry) telemetry.events.push({ ...event, at:s.time });
    }
    sound.update(s.hype);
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
