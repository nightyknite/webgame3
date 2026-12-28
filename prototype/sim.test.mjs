import test from 'node:test';
import assert from 'node:assert/strict';
import { FIELD as F } from './data.mjs';
import {
  addProp, advance, createRun, inLight, kickCandidate, rankOf, reward, spotlights, STEP, takeEvents,
} from './sim.mjs';

const seeds = [1, 2, 3, 4, 5, 13, 42, 90, 2026];
function tick(s, seconds, controls = () => ({})) {
  for (let i = 0; i < Math.round(seconds / STEP) && !s.result; i++) advance(s, controls(s, i));
}
function sandbox() {
  const s = createRun(42);
  s.time = 11;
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
  defeat.hype = 13;
  addProp(defeat,'knife',{ x:defeat.player.x+20,y:453,vx:-390 });
  advance(defeat);
  assert.equal(defeat.hype,0);
  assert.equal(defeat.result,'hype');
  const win = sandbox();
  win.boss.hp = 3;
  addProp(win,'knife',{ x:win.boss.x-45,y:450,owner:'riva',source:'kick',vx:470 });
  advance(win);
  assert.equal(win.result,'win');
  assert.equal(rankOf(win),'B');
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
  assert.equal(s.hype,70);
  assert.equal(s.boss.hp,77);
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
  assert.equal(s.boss.hp,83);
});

test('同一行動の連発は得点・熱狂・倍率のいずれも多様な行動より低い', () => {
  const repeated = createRun(), variety = createRun();
  repeated.hype = variety.hype = 5;
  for (const action of ['hit','hit','hit','hit','hit']) reward(repeated,action,'knife');
  for (const action of ['hit','pose','throw','chain','delivery']) reward(variety,action,'knife');
  for (const field of ['hype','score','variety']) assert.ok(repeated[field]<variety[field],field);
  assert.ok(takeEvents(repeated).some(e=>e.kind==='bored'));
});

test('開始10秒は固定、同じシードは同じ列、別シードは別の攻撃列', () => {
  function getSequence(seed) {
    const s = createRun(seed);
    const teaching = [];
    tick(s,30,(run)=>{
      for (const e of takeEvents(run)) if (e.kind==='release' && run.time<10) teaching.push(e.type);
      return { move: Math.sin(run.time*2)>0 ? 1 : -1 };
    });
    return {teaching,patterns:s.patternLog};
  }
  const a = getSequence(42), b = getSequence(90);
  assert.deepEqual(a.teaching,['knife','flower']);
  assert.deepEqual(a.teaching,b.teaching);
  assert.deepEqual(a,getSequence(42));
  assert.notDeepEqual(a.patterns,b.patterns);
  console.log('SEED 42',a.patterns.slice(0,5),'SEED 90',b.patterns.slice(0,5));
});

function simulate(seed, strategy) {
  const s = createRun(seed);
  tick(s,90,(run,i)=>{
    takeEvents(run);
    return strategy(run,i);
  });
  return s;
}
function stationary(s,i) {
  return { kick:i%12===0,catch:i%13===0,pose:i%10<3,encore:true };
}
function kicks(s,i) {
  const target = s.time < 8 ? 350 : 400 + 105*Math.sin(s.time*1.4);
  const move = Math.abs(s.player.x-target)>16 ? Math.sign(target-s.player.x) : 0;
  return { kick:i%12===0, move };
}
function poses(s,i) {
  const light = spotlights(s)[0];
  const move = Math.abs(light.x-s.player.x)>14 ? Math.sign(light.x-s.player.x) : 0;
  return { move,pose:!move&&i%151<128 };
}
for (const [name,strategy] of [['定位置で連打',stationary],['移動とキック連打',kicks],['移動とポーズ連発',poses]]) {
  test(`${name}で 0/${seeds.length} 勝`,()=>{
    const results = seeds.map(seed=>simulate(seed,strategy));
    console.log(name, results.map(s=>`${s.seed}=${s.result}/${s.boss.hp.toFixed(1)}%`).join(' '));
    assert.ok(results.every(s=>s.result!==null && s.result!=='win'));
  });
}

test('タイミング・狙い・ポーズ・アンコールを選ぶ入力で、実際に試合を完走して勝てる', () => {
  const results = seeds.map(seed => {
    let lastDelivery = -10;
    let lastPose = -10;
    return simulate(seed,s=>{
      const p = s.player;
      const near = kickCandidate(s);
      const flower = s.props.find(q=>q.type==='flower'&&q.owner!=='riva'&&Math.hypot(q.x-p.x,q.y-453)<74);
      const knife = s.props.find(q=>q.owner==='boss'&&q.type==='knife'&&!q.grounded&&q.x>=p.x-24&&q.x<p.x+360);
      const spawn = s.pattern?.data.actions[s.pattern.index];
      const safe = !knife && (!spawn || spawn.at+s.pattern.start-s.time>.28);
      const light = spotlights(s).find(l=>Math.abs(l.x-p.x)<l.radius-18) ?? spotlights(s)[0];
      const input = { move: Math.abs(light.x-p.x)>45 ? Math.sign(light.x-p.x) : 0, encore:s.hype>=100 };
      if (s.time>1 && s.time<6.2) input.move = 0;
      if (flower || p.holding) {
        input.catch = true;
        input.aim = (s.request?.id==='flower' && !s.request.done) || s.hype<48 ? 'crowd' : 'boss';
        input.move = 0;
      }
      if (near && !flower && !p.holding) {
        input.move = 0;
        if (near.type!=='knife' || near.grounded || Math.abs(near.x-p.x)<=42) {
          input.kick = true;
          if (s.boss.guard>=3 && s.time-lastDelivery>3.5 && s.hype<95 && near.type!=='bomb') {
            input.aim = 'crowd';
            lastDelivery = s.time;
          }
        }
      }
      if (!near && !flower && !p.holding && inLight(s) && !input.move && s.time>=6.15
          && s.time-lastPose>3.5 && (safe || p.pose>.35)) input.pose = true;
      if (p.poseDone) lastPose = s.time;
      if (s.pattern?.data.id==='tracking' && s.pattern.target!==null) {
        input.move = p.x < s.pattern.target ? -1 : 1;
        input.pose = false;
      }
      if (s.blade && !s.blade.hit && s.blade.at-s.time<.22 && Math.abs(s.blade.x-p.x)<82) {
        Object.assign(input,{move:-1,dash:true,pose:false});
      }
      return input;
    });
  });
  assert.ok(results.every(s=>s.result==='win' && s.stats.pose>0 && s.stats.encore>0));
  console.log('多様な入力',results.map(s=>`${s.seed}=${s.clock.toFixed(1)}s/${rankOf(s)}`).join(' '));
});
