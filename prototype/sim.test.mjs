import test from 'node:test';
import assert from 'node:assert/strict';
import { FIELD as F, BALANCE as B } from './data.mjs';
import {
  addProp, advance, createRun, GUARD_LIMIT, isGuarding, playtestLog, rankOf, reward, spotlights, STEP, takeEvents,
} from './sim.mjs';

import { report, seeds, simulate, skilled } from './verification/playtest.mjs';
function tick(s, seconds, controls = () => ({})) {
  for (let i = 0; i < Math.round(seconds / STEP) && !s.result; i++) advance(s, controls(s, i));
}
function sandbox() {
  const s = createRun(42);
  s.time = s.clock = 35;
  s.lesson.done = true;
  s.hype = 44;
  s.nextPattern = 150;
  s.nextRequest = 150;
  s.player.x = 440;
  return s;
}

test('キーボードの直線・山なり・転がしでチカに当たる', () => {
  for (const direction of [{}, { up: true }, { down: true }]) {
    const s = sandbox();
    const prop = addProp(s,'knife',{ x:480,y:F.floor-53,vx:-400 });
    advance(s,{ kick:true,...direction });
    if (direction.up) assert.ok(prop.vy < -120);
    if (direction.down) {
      assert.ok(prop.vy > 0);
      tick(s,.43);
      assert.ok(prop.grounded > 0);
    }
    tick(s,2);
    assert.equal(s.stats.hit,1,JSON.stringify(direction));
    assert.ok(s.boss.hp < 100);
  }
});

test('逆入力で花束を観客席へ。依頼を達成してチカは無傷', () => {
  const s = sandbox();
  s.request = {id:'flower',label:'花束を観客へ',done:false};
  addProp(s,'flower',{ x:480,y:F.floor-50 });
  advance(s,{ kick:true,move:-1 });
  tick(s,1.5);
  assert.equal(s.stats.delivery,1);
  assert.equal(s.boss.hp,100);
  assert.equal(s.request.done,true);
  assert.ok(s.hype > 65);
});

test('マウスの狙いを変えると、同じ配置から命中・配達・連鎖を選び分けられる', () => {
  const outcomes = [];
  for (const target of ['boss','crowd','chain']) {
    const s = sandbox();
    const prop = addProp(s,'knife',{ x:488,y:450 });
    addProp(s,'flower',{ x:620,y:357,vx:-20,vy:-25 });
    const points = {
      boss:{ x:s.boss.x,y:420 }, crowd:{ x:28,y:447 }, chain:{ x:620,y:350 },
    };
    advance(s,{ kick:true,pointer:points[target] });
    assert.equal(prop.owner,'riva');
    tick(s,1.5);
    outcomes.push([s.stats.hit??0,s.stats.delivery??0,s.stats.chain??0]);
  }
  assert.deepEqual(outcomes,[[1,0,0],[0,1,0],[0,0,1]]);
});

test('キャッチで保持し、移動が遅くなり、もう一度押すとチカに投げ返す', () => {
  const s = sandbox();
  const other = sandbox();
  addProp(s,'flower',{ x:474,y:450 });
  advance(s,{ catch:true });
  assert.equal(s.player.holding,true);
  assert.equal(s.props.length,0);
  tick(s,.35,()=>({move:1}));
  tick(other,.35,()=>({move:1}));
  assert.ok(s.player.x < other.player.x - 35);
  advance(s,{ catch:true });
  assert.equal(s.player.holding,false);
  tick(s,1);
  assert.equal(s.stats.catch,1);
  assert.equal(s.stats.throw,1);
});

test('先行入力中に方向を離しても、押したときの狙いを保持する', () => {
  const s = sandbox();
  advance(s,{kick:true,kickAim:{move:-1}});
  addProp(s,'knife',{x:500,y:450,vx:-190});
  advance(s,{move:0});
  tick(s,1.2);
  assert.equal(s.stats.delivery,1);
  assert.equal(s.boss.hp,100);
});

test('同じ予備動作から、ポーズ続行で被弾、ダッシュで回避。安全ならポーズ報酬', () => {
  function scene() {
    const s = sandbox();
    s.player.x = spotlights(s)[0].x;
    tick(s,.45,()=>({pose:true}));
    addProp(s,'knife',{ x:s.player.x+51,y:453,vx:-390 });
    return s;
  }
  const exposed = scene(), dodge = scene();
  tick(exposed,.46,()=>({pose:true}));
  assert.equal(exposed.stats.hurt,1);
  assert.equal(exposed.stats.pose,undefined);
  advance(dodge,{ dash:true,move:1 });
  tick(dodge,.46);
  assert.equal(dodge.stats.dodge,1);
  assert.equal(dodge.stats.hurt,undefined);
  const safe = sandbox();
  safe.player.x = spotlights(safe)[0].x;
  tick(safe,1.12,()=>({pose:true}));
  assert.equal(safe.stats.pose,1);
  assert.ok(safe.hype > 58);
});

test('熱狂0で即敗北、余裕0で即勝利、余裕が残れば90秒で敗北', () => {
  const defeat = sandbox();
  defeat.hype = 10;
  addProp(defeat,'knife',{ x:defeat.player.x+20,y:453,vx:-390 });
  advance(defeat);
  assert.equal(defeat.hype,0);
  assert.equal(defeat.result,'hype');
  const win = sandbox();
  win.boss.hp = 2;
  addProp(win,'knife',{ x:win.boss.x-45,y:450,owner:'riva',source:'kick',vx:470 });
  advance(win);
  assert.equal(win.result,'win');
  assert.equal(rankOf(win),'B');
  assert.ok(win.score > B.scoreCap);
  const timeout = sandbox();
  timeout.clock = 90 - STEP;
  advance(timeout);
  assert.equal(timeout.result,'timeout');
});

test('アンコールは満タンを保持し、一掃・大ダメージ・無敵を得る', () => {
  const s = sandbox();
  s.hype = 100;
  addProp(s,'knife',{ x:720,y:430 });
  tick(s,.2);
  assert.equal(s.hype,100);
  addProp(s,'bomb',{ x:s.player.x,y:456,fuse:.04 });
  advance(s,{ encore:true });
  assert.equal(s.props.length,0);
  assert.equal(s.hype,B.encoreHeat);
  assert.equal(s.boss.hp,100-B.encoreDamage);
  assert.ok(s.player.invincible >= 1.9);
});

test('刃の予告ゾーンへ転がした爆弾を止めて、落刃コンボを成立させる', () => {
  const s = sandbox();
  s.player.x = 369;
  s.blade = { x:592,width:126,at:s.time+1.06,hit:false };
  const bomb = addProp(s,'bomb',{ x:410,y:482,vx:-255,fuse:2.2 });
  advance(s,{ kick:true,down:true });
  tick(s,1.16);
  assert.ok(Math.abs(bomb.x-592) < 63);
  assert.equal(s.stats.rig,1);
  assert.equal(s.boss.hp,100-B.rigDamage);
});

test('同一行動の連発は得点・熱狂・倍率のいずれも多様な行動より低い', () => {
  const repeated = createRun(), variety = createRun();
  repeated.hype = variety.hype = 5;
  for (const action of ['hit','hit','hit','hit','hit']) reward(repeated,action,'knife');
  for (const action of ['hit','pose','throw','chain','delivery']) reward(variety,action,'knife');
  for (const field of ['hype','score','variety']) assert.ok(repeated[field]<variety[field],field);
  assert.ok(takeEvents(repeated).some(e=>e.kind==='bored'));
});

test('固定のチュートリアル、同じシードで同じ列、別のシードで別の列', () => {
  function getSequence(seed) {
    const s = createRun(seed);
    const teaching = [];
    tick(s,37,(run)=>{
      for (const e of takeEvents(run)) if (e.kind==='release' && !run.lesson.done) teaching.push(e.type);
      return { move: Math.sin(run.time*2)>0 ? 1 : -1 };
    });
    return {teaching,patterns:s.patternLog};
  }
  const a = getSequence(42), b = getSequence(90);
  assert.deepEqual(a.teaching,['knife','knife','flower','flower']);
  assert.deepEqual(a.teaching,b.teaching);
  assert.deepEqual(a,getSequence(42));
  assert.notDeepEqual(a.patterns,b.patterns);
});

test('各行動の再試行は一度。練習保護は熱狂を20%未満に落とさない', () => {
  const s = createRun(42);
  s.hype = 21;
  for (let frame=0; !s.lesson.done && frame < 19/STEP; frame++) advance(s);
  assert.deepEqual(takeEvents(s).filter(e=>e.kind==='lessonRetry').map(e=>e.id),['kick','catch','pose']);
  assert.ok(s.lesson.done);
  assert.equal(s.hype,B.protectionFloor);
  assert.equal(s.result,null);
  assert.ok(s.stats.hurt > 0);
  const successful = simulate(42,skilled());
  assert.ok(successful.lessonHeat >= 60 && successful.lessonHeat <= 75);
});

test('見切りは5回で成立し初回だけ説明。配達・連鎖・時間でも解除できる', () => {
  const s = sandbox();
  function hit() {
    addProp(s,'knife',{ x:s.boss.x-30,y:450,owner:'riva',source:'kick',vx:270 });
    advance(s);
  }
  const begin = s.boss.hp;
  hit();
  const first = begin-s.boss.hp;
  for (let i=1; i<GUARD_LIMIT; i++) hit();
  assert.ok(isGuarding(s));
  const before = s.boss.hp;
  hit();
  assert.ok(Math.abs((before-s.boss.hp)/first - .35)<1e-8);
  for (const action of ['delivery','chain']) {
    reward(s,action,'flower');
    assert.ok(!isGuarding(s));
    hit();
    assert.ok(isGuarding(s));
  }
  assert.equal(takeEvents(s).filter(e=>e.kind==='guardHelp').length,1);
  tick(s,B.guardWait+B.guardStep+.1);
  assert.ok(s.boss.guard <= GUARD_LIMIT-2);
});

test('低熱狂で配達すると立て直し報酬が付き、勝利は失敗の得点上限を超える', () => {
  const low = sandbox(), high = sandbox();
  low.hype = 25;
  high.hype = 45;
  reward(low,'delivery','flower');
  reward(high,'delivery','flower');
  assert.equal((low.hype-25)-(high.hype-45),B.comebackDelivery);
  const close = sandbox();
  close.boss.hp = 8;
  close.score = B.scoreCap;
  close.clock = F.duration - STEP;
  advance(close);
  assert.equal(rankOf(close),'A');
  const win = sandbox();
  win.boss.hp = 1;
  addProp(win,'knife',{x:win.boss.x-20,y:440,owner:'riva',source:'kick'});
  advance(win);
  assert.ok(win.score > close.score);
  const log = playtestLog(win);
  assert.equal(log.seed,42);
  assert.equal(log.result,'win');
  assert.equal(log.chikaRemainingPercent,0);
  assert.deepEqual(log.bonuses,win.bonuses);
  assert.ok(log.bonuses.time > 0 && log.bonuses.heat > 0);
  assert.equal(log.actions.hit,1);
  assert.equal(log.actions.catch,0);
});

const results = report();
for (const level of ['stationary','kicks','poses']) {
  test(`連打 ${level} は9シード全敗`,()=>{
    const rows = results.filter(row=>row.level===level);
    assert.equal(rows.length,seeds.length);
    assert.ok(rows.every(row=>['timeout','hype'].includes(row.result)));
  });
}

test('上手い自動入力は55〜75秒で勝利。見切りは戦闘の2割以下', () => {
  const rows = results.filter(row=>row.level==='skilled');
  assert.equal(rows.length,seeds.length);
  assert.ok(rows.every(row=>row.result==='win' && row.seconds>=55 && row.seconds<=75 && row.guardPercent<=20));
  assert.ok(rows.every(row=>row.phase3Seconds>5));
});

test('反応を遅延させた2水準でも8/9シード以上で30秒生存', () => {
  for (const level of ['delay250','delay400NoPose']) {
    assert.ok(results.filter(row=>row.level===level && row.seconds>=30).length>=8);
  }
});
