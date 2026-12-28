import test from 'node:test';
import assert from 'node:assert/strict';
import { FIELD as F, PROPS } from './data.mjs';
import { MUMU, mournRemaining } from './mumu.mjs';
import { addProp, advance, createRun, kickCandidate, playtestLog, reward, STEP, takeEvents } from './sim.mjs';
import { mumuReport } from './verification/mumu-playtest.mjs';

function scene() {
  const s = createRun(42,'mumu');
  s.lesson.done = true;
  s.nextPattern = Infinity;
  s.nextRequest = Infinity;
  s.time = s.clock = 35;
  return s;
}
function tick(s, seconds) {
  for(let i=0;i<Math.round(seconds/STEP);i++) advance(s);
}
function hit(s,type='knife') {
  addProp(s,type,{x:s.boss.x-27,y:F.floor-38,vx:450,owner:'riva',source:'kick'});
  advance(s);
}
function open(s) {
  reward(s,'delivery','flower');
  reward(s,'pose');
  reward(s,'chain','knife');
}

test('盾では35%だが熱狂が入る。黙祷中に同じナイフは150%',()=>{
  const s=scene();
  const heat=s.hype;
  hit(s);
  const shield=takeEvents(s).find(e=>e.kind==='bossHit');
  assert.equal(shield.guardScale,.35);
  assert.ok(s.hype>heat);
  open(s);
  hit(s);
  const exposed=takeEvents(s).find(e=>e.kind==='bossHit');
  assert.equal(exposed.guardScale,1.5);
  assert.ok(Math.abs(shield.amount/.35-exposed.amount/1.5)<1e-9);
});

test('試合中の黙祷は6秒、終盤は4秒。投球と落刃が止まり、盾が回復する',()=>{
  for(const [hp,duration] of [[100,6],[32,4]]) {
    const s=scene();
    s.boss.hp=hp;
    s.blade={x:592,width:126,at:s.time+.4,hit:false};
    s.nextPattern=s.time+.1;
    open(s);
    assert.equal(mournRemaining(s),duration);
    assert.equal(s.blade,null);
    tick(s,duration-.07);
    const quiet=takeEvents(s);
    assert.ok(quiet.some(e=>e.kind==='offering'));
    assert.ok(quiet.every(e=>e.kind!=='release'&&e.kind!=='blade'));
    tick(s,.2);
    assert.equal(s.mumu.silence,MUMU.silence);
    assert.equal(s.mumu.until,0);
    assert.ok(takeEvents(s).some(e=>e.kind==='mournEnd'));
  }
});

test('客席への花束とリクエスト達成は別々に静寂を削る',()=>{
  const s=scene();
  s.request={id:'flower',label:'花束を観客へ',done:false};
  reward(s,'delivery','flower');
  assert.equal(s.mumu.silence,2);
  assert.equal(s.request.done,true);
});

test('アンコールは盾の上なら3目盛、黙祷中なら直接ダメージ',()=>{
  const s=scene();
  s.hype=100;
  advance(s,{encore:true});
  assert.equal(s.mumu.silence,2);
  assert.equal(s.boss.hp,100);
  reward(s,'pose');
  assert.ok(mournRemaining(s)>0);
  s.hype=100;
  advance(s,{encore:true});
  assert.ok(Math.abs(s.boss.hp-(100-MUMU.encoreOpen))<1e-9);
});

test('花輪は床を転がって連鎖し、盾を1目盛崩す。黙祷中は大きなダメージ',()=>{
  const s=scene();
  s.player.x=420;
  const wreath=addProp(s,'wreath',{x:461,y:F.floor-PROPS.wreath.radius,vx:-160,grounded:.1});
  assert.equal(kickCandidate(s),wreath);
  addProp(s,'flower',{x:555,y:478,owner:'loose',vy:10});
  advance(s,{kick:true});
  tick(s,.48);
  assert.ok(wreath.x>480);
  assert.ok(s.stats.chain>=1);
  const quiet=scene(), guarded=scene();
  hit(guarded,'wreath');
  assert.equal(guarded.mumu.silence,4);
  open(quiet);
  hit(quiet,'wreath');
  assert.ok(quiet.mumu.exposedDamage>guarded.mumu.shieldedDamage*4);
});

test('無操作でも15秒前後で練習を抜け、黙祷の実演と通常の攻撃に進む',()=>{
  const s=createRun(42,'mumu');
  tick(s,16.2);
  assert.ok(s.lesson.done);
  assert.ok(s.lesson.totalSeconds>=14.8&&s.lesson.totalSeconds<15.8);
  assert.ok(s.patternLog.length>0);
  assert.deepEqual(s.lesson.records.map(step=>step.outcome),['skipped','skipped','skipped']);
  assert.ok(s.hype>20);
  const log=playtestLog(s);
  assert.equal(log.encounter,'mumu');
  assert.equal(log.mourning.windows,1);
});

test('中盤は観客側の花と爆弾、終盤はムムの移動と落刃が混ざる',()=>{
  const middle=scene();
  middle.boss.hp=55;
  middle.nextPattern=middle.time;
  middle.player.invincible=12;
  tick(middle,11);
  const releases=takeEvents(middle).filter(e=>e.kind==='release');
  assert.ok(releases.some(e=>e.type==='flower' && e.x===64));
  assert.ok(releases.some(e=>e.type==='wreath') && releases.some(e=>e.type==='bomb'));

  const late=scene();
  late.boss.hp=33;
  late.nextPattern=late.time;
  late.player.invincible=12;
  const x=late.boss.x;
  let moved=false;
  for(let i=0;i<1200;i++) {
    advance(late);
    moved ||= late.boss.x!==x;
  }
  assert.ok(moved);
  assert.ok(takeEvents(late).some(e=>e.kind==='blade'));
});

const report=mumuReport();
test('熟練は9シードすべて55〜75秒で勝利、黙祷4〜6回、黙祷中に過半のダメージ',()=>{
  const skilled=report.filter(row=>row.level==='skilled');
  assert.equal(skilled.length,9);
  for(const row of skilled) {
    assert.ok(row.result==='win' && row.seconds>=55 && row.seconds<=75,JSON.stringify(row));
    assert.ok(row.windows>=4 && row.windows<=6 && row.exposedPercent>50,JSON.stringify(row));
  }
});
test('反応を250／400ms遅らせても全シードが30秒以上生存',()=>{
  for(const level of ['delay250','delay400NoPose']) assert.equal(report.filter(row=>row.level===level&&row.seconds>=30).length,9);
});
test('キック連打、ポーズ連発、配達だけはそれぞれ9シード全敗',()=>{
  for(const level of ['kickSpam','poseSpam','deliveryOnly']) assert.equal(report.filter(row=>row.level===level&&row.result!=='win').length,9);
});
