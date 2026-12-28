import test from 'node:test';
import assert from 'node:assert/strict';
import { FIELD as F } from './data.mjs';
import { addProp, advance, createRun, playtestLog, reward, STEP, takeEvents } from './sim.mjs';
import { VOX, VOX_PATTERNS, outageRemaining } from './vox.mjs';
import { voxReport } from './verification/vox-playtest.mjs';

function scene() {
  const s=createRun(42,'vox');
  s.lesson.done=true;
  s.nextPattern=Infinity;
  s.vox.next=Infinity;
  s.vox.nextMic=Infinity;
  s.clock=s.time=38;
  return s;
}
function order(s,id,truth) {
  s.vox.command={id,truth,issued:s.clock,readyAt:s.clock,ends:s.clock+8,offerAt:Infinity,outcome:null};
}
function hit(s,type='knife') {
  addProp(s,type,{x:s.boss.x-24,y:F.floor-41,vx:390,source:'kick',owner:'riva',order:s.vox.command?.issued});
  advance(s);
}
function tick(s,seconds) {
  for(let i=0;i<Math.round(seconds/STEP);i++) advance(s);
}

test('本物に従うと熱狂、余裕ダメージ、観客の後押しを得る',()=>{
  const s=scene();
  order(s,'flower',true);
  reward(s,'delivery','flower',null,null,{order:s.clock});
  assert.equal(s.vox.decisions[0].action,'follow');
  assert.equal(s.vox.audienceTrust,1);
  assert.ok(s.hype>80);
  assert.equal(s.boss.hp,100-VOX.genuineDamage);
});

test('罠に従うと支持が上がり、逆らうと支持と余裕を削る',()=>{
  const followed=scene();
  const resisted=scene();
  order(followed,'pose',false);
  reward(followed,'pose');
  assert.equal(followed.vox.support,VOX.initialSupport+VOX.falseFollowSupport);
  assert.equal(followed.boss.hp,100);

  order(resisted,'pose',false);
  resisted.vox.audienceTrust=1;
  hit(resisted);
  assert.equal(resisted.vox.decisions[0].action,'reverse');
  assert.equal(resisted.vox.decisions[0].backed,true);
  assert.equal(resisted.vox.support,VOX.initialSupport-VOX.reverseSupport);
  assert.ok(resisted.boss.hp<100-VOX.reverseDamage);
});

test('本物に逆らうと熱狂が下がる。期限切れは支持が上がる',()=>{
  const s=scene();
  order(s,'pose',true);
  hit(s);
  assert.ok(s.hype<35);
  const before=s.vox.support;
  order(s,'flower',false);
  tick(s,8.04);
  assert.equal(s.vox.support,before+VOX.missSupport);
  assert.equal(s.vox.decisions.at(-1).action,'miss');
});

test('指示より前に蹴った小道具は判定せず、同じ指示は一度しか判定しない',()=>{
  const s=scene();
  order(s,'hit',true);
  addProp(s,'knife',{x:s.boss.x-24,y:450,vx:390,source:'kick',owner:'riva',order:s.clock-1});
  advance(s);
  assert.equal(s.vox.decisions.length,0);
  hit(s);
  hit(s);
  assert.equal(s.vox.decisions.length,1);
});

test('マイクを当てると支持が減り、次の指示だけ中止。客席なら熱狂が増える',()=>{
  const dropped=scene();
  dropped.vox.nextMic=dropped.clock;
  advance(dropped);
  const mic=dropped.props.find(p=>p.type==='mic');
  assert.ok(mic.x>dropped.boss.x-75 && mic.vx<0);
  const s=scene();
  s.vox.next=s.clock+1;
  hit(s,'mic');
  assert.equal(s.vox.support,VOX.initialSupport-VOX.micSupport);
  tick(s,1.06);
  assert.deepEqual(s.vox.decisions.map(d=>d.action),['cancel']);
  assert.equal(s.vox.cancelNext,false);

  const delivered=scene();
  const before=delivered.hype;
  addProp(delivered,'mic',{x:F.crowdGate+2,y:F.floor-55,vx:-500,owner:'riva',source:'kick'});
  advance(delivered);
  assert.ok(delivered.hype>before+24);
  assert.equal(delivered.vox.support,VOX.initialSupport);
});

test('支持が0で放送事故になり、返球150%。時間後に支持と放送が戻る',()=>{
  const s=scene();
  s.vox.support=12;
  hit(s,'mic');
  assert.ok(outageRemaining(s)>4);
  hit(s);
  assert.equal(takeEvents(s).find(e=>e.kind==='bossHit'&&e.type==='knife').guardScale,1.5);
  tick(s,VOX.blackout+.1);
  assert.equal(outageRemaining(s),0);
  assert.equal(s.vox.support,VOX.resetSupport);
});

test('無操作でも約15秒で練習を抜けて交差連投が始まる',()=>{
  const s=createRun(42,'vox');
  tick(s,16.2);
  assert.ok(s.lesson.done);
  assert.ok(s.lesson.totalSeconds>=14.8 && s.lesson.totalSeconds<=15.2);
  assert.ok(s.patternLog.length>0);
  const log=playtestLog(s);
  assert.deepEqual(log.instructions.map(c=>c.action),['miss','miss']);
  assert.equal(log.encounter,'vox');
});

test('支持が高いほど投球が速く、終盤のポーズ中はヴォックスが無防備',()=>{
  function release(support) {
    const s=scene();
    s.vox.support=support;
    s.nextPattern=s.time;
    s.random=()=>0;
    tick(s,.52);
    return s.props.find(p=>p.type==='knife').vx;
  }
  assert.ok(Math.abs(release(86))>Math.abs(release(16)));
  const s=scene();
  s.boss.hp=29;
  s.pattern={data:VOX_PATTERNS.find(p=>p.pose),start:s.time-1.33,index:2,target:null};
  advance(s);
  assert.ok(s.vox.posing);
  hit(s);
  assert.ok(takeEvents(s).some(e=>e.kind==='bossHit'&&e.guardScale===1.5));
});

const report=voxReport();
test('熟練は全9シードで55〜75秒に勝利し、5〜7判定、逆転が過半のダメージ',()=>{
  for(const row of report.filter(r=>r.level==='skilled')) {
    assert.ok(row.result==='win'&&row.seconds>=55&&row.seconds<=75,JSON.stringify(row));
    assert.ok(row.decisions>=5&&row.decisions<=7&&row.reversalPercent>50,JSON.stringify(row));
  }
});
test('二つの遅延水準はそれぞれ全9シードで30秒以上生存',()=>{
  for(const level of ['delay250','delay400NoPose']) assert.equal(report.filter(r=>r.level===level&&r.seconds>=30).length,9);
});
test('従うだけ、逆らうだけ、キック連打だけは各9シード全敗',()=>{
  for(const level of ['alwaysFollow','alwaysReverse','kickSpam']) assert.equal(report.filter(r=>r.level===level&&r.result!=='win').length,9);
});
