import { pathToFileURL } from 'node:url';
import { advance, createRun, inLight, isGuarding, lessonAt, kickCandidate, spotlights, STEP, takeEvents } from '../sim.mjs';

export const seeds = [1, 2, 3, 4, 5, 13, 42, 90, 2026];
export const spam = { stationary, kicks, poses };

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
export function skilled(allowPose = true) {
  let lastDelivery = -10;
  let lastPose = -10;
  return s=>{
    const p = s.player;
    const near = kickCandidate(s);
    const flower = s.props.find(q=>q.type==='flower'&&q.owner!=='riva'&&Math.hypot(q.x-p.x,q.y-453)<74);
    const knife = s.props.find(q=>q.owner==='boss'&&q.type==='knife'&&!q.grounded&&q.x>=p.x-24&&q.x<p.x+360);
    const spawn = s.pattern?.data.actions[s.pattern.index];
    const safe = !knife && (!spawn || spawn.at+s.pattern.start-s.time>.28);
    const light = spotlights(s).find(l=>Math.abs(l.x-p.x)<l.radius-18) ?? spotlights(s)[0];
    const input = { move: Math.abs(light.x-p.x)>45 ? Math.sign(light.x-p.x) : 0, encore:s.hype>=100 };
    if (['kick','catch'].includes(lessonAt(s)?.id)) input.move = 0;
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
    if (allowPose && !near && !flower && !p.holding && inLight(s) && !input.move && (s.lesson.done || lessonAt(s)?.id === 'pose')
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
  };
}

export function simulate(seed, strategy, delayMs = 0) {
  const s = createRun(seed);
  const lag = Math.round(delayMs / 1000 / STEP);
  const queued = Array(lag).fill({});
  let guarded = 0;
  let lessonHeat;
  let finalPhase = 0;
  for (let frame = 0; !s.result && frame < 10801; frame++) {
    const decision = strategy(s, frame);
    queued.push(decision);
    if (isGuarding(s)) guarded += STEP;
    if (s.boss.hp <= 33) finalPhase += STEP;
    advance(s, queued.shift());
    if (lessonHeat === undefined && (s.lesson ? s.lesson.done : s.time >= 10)) lessonHeat = s.hype;
    takeEvents(s);
  }
  return {state:s, lessonHeat, guarded, finalPhase};
}

export function report() {
  const run = (name, strategy, delay) => seeds.map(seed => {
    const {state:s, lessonHeat, guarded, finalPhase} = simulate(seed,strategy(),delay);
    const round = value => typeof value === 'number' ? Number(value.toFixed(2)) : null;
    return { level:name,seed,result:s.result, seconds:round(s.clock), hype:round(s.hype), hp:round(s.boss.hp),
      guardPercent:round(guarded/s.clock*100), lessonHeat:round(lessonHeat), phase3Seconds:round(finalPhase), score:s.score, actions:s.stats };
  });
  return [
    ...run('skilled',()=>skilled(),0),
    ...run('delay250',()=>skilled(),250),
    ...run('delay400NoPose',()=>skilled(false),400),
    ...Object.entries(spam).flatMap(([name,strategy])=>run(name,()=>strategy,0)),
  ];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(report(),null,2));
}
