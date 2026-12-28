import { pathToFileURL } from 'node:url';
import { createRun, advance, inLight, kickCandidate, lessonAt, spotlights, STEP, takeEvents } from '../sim.mjs';
import { mournRemaining } from '../mumu.mjs';
import { seeds, spam } from './playtest.mjs';

export function mumuPlayer({ pose = true, deliveryOnly = false } = {}) {
  let lastPose = -10;
  return s=>{
    const p = s.player;
    const open = mournRemaining(s)>0;
    const lesson = lessonAt(s)?.id;
    const light = spotlights(s).find(l=>Math.abs(l.x-p.x)<l.radius-18) ?? spotlights(s)[0];
    const target = lesson ? 340 : open ? p.x : Math.min(645,light.x);
    const move = Math.abs(target-p.x)>35 ? Math.sign(target-p.x) : 0;
    const input = { move, encore:!deliveryOnly&&!lesson&&s.hype>=100&&(open||s.mumu.silence>=3) };
    const near = kickCandidate(s);
    const flower = s.props.find(q=>q.type==='flower'&&q.owner!=='riva'&&Math.hypot(q.x-p.x,q.y-453)<74);
    const incoming = s.props.some(q=>q.owner==='boss'&&q.type!=='flower'&&q.x>p.x-25&&q.x<p.x+255);
    if (p.holding || flower) {
      input.catch = true;
      input.aim = open&&!deliveryOnly ? 'boss' : 'crowd';
      input.move = 0;
    }
    if (near && !p.holding && !flower) {
      input.move = 0;
      if (near.type!=='knife' || near.owner!=='boss' || near.grounded || Math.abs(near.x-p.x)<=42) {
        input.kick = true;
        input.aim = deliveryOnly || (!open && lesson!=='shield' && near.type!=='wreath') ? 'crowd' : 'boss';
      }
    }
    if (pose && !deliveryOnly && !lesson && !open && !near && !flower && !p.holding && !input.move
      && inLight(s) && s.time-lastPose>2.9 && (!incoming || p.pose>.35)) input.pose = true;
    if (p.poseDone) lastPose = s.time;
    if (s.blade && !s.blade.hit && s.blade.at-s.time<.25 && Math.abs(s.blade.x-p.x)<86) {
      Object.assign(input,{move:-1,dash:true,pose:false});
    }
    return input;
  };
}

export function runMumu(seed, player, delay = 0) {
  const s=createRun(seed,'mumu');
  const queue=Array(Math.round(delay/1000/STEP)).fill({});
  for (let frame=0; !s.result && frame<10801; frame++) {
    queue.push(player(s,frame));
    advance(s,queue.shift());
    takeEvents(s);
  }
  return s;
}

export function mumuReport() {
  const levels=[
    ['skilled',()=>mumuPlayer(),0],
    ['delay250',()=>mumuPlayer(),250],
    ['delay400NoPose',()=>mumuPlayer({pose:false}),400],
    ['kickSpam',()=>spam.kicks,0],
    ['poseSpam',()=>spam.poses,0],
    ['deliveryOnly',()=>mumuPlayer({pose:false,deliveryOnly:true}),0],
  ];
  return levels.flatMap(([level,player,delay])=>seeds.map(seed=>{
    const s=runMumu(seed,player(),delay);
    const {windows,exposedDamage,shieldedDamage}=s.mumu;
    const round=x=>Number(x.toFixed(2));
    return {level,seed,result:s.result,seconds:round(s.clock),heat:round(s.hype),hp:round(s.boss.hp),windows,
      exposedDamage:round(exposedDamage),shieldedDamage:round(shieldedDamage), lesson:s.lesson.records,
      exposedPercent:round(100*exposedDamage/(exposedDamage+shieldedDamage||1)),actions:s.stats};
  }));
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(mumuReport(),null,2));
}
