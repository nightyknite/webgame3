import { pathToFileURL } from 'node:url';
import { advance, createRun, kickCandidate, inLight, spotlights, STEP, takeEvents, clamp } from '../sim.mjs';
import { seeds } from './playtest.mjs';

const CENTER=453;
const dist=(prop,p)=>Math.hypot(prop.x-p.x,prop.y-CENTER);

export function voxPlayer(policy='read', allowPose=true) {
  let lastPose=-10;
  return (s,i)=>{
    const player=s.player;
    const command=s.vox.command;
    const active=command && !command.outcome;
    const follow=policy==='follow' || policy==='read' && command?.truth;
    const want=active ? (follow ? command.id : command.id==='hit' ? 'flower' : 'hit') : 'free';
    const light=spotlights(s).find(l=>Math.abs(l.x-player.x)<l.radius-19) ?? spotlights(s)[0];
    const target=clamp(light.x,240,688);
    const move=Math.abs(target-player.x)>44 ? Math.sign(target-player.x) : 0;
    if(policy==='spam') {
      const x=410+100*Math.sin(s.time*1.28);
      return {kick:i%12===0, kickAim:{aim:'boss'}, move:Math.abs(player.x-x)>13 ? Math.sign(x-player.x) : 0};
    }
    const input={ move };
    const near=kickCandidate(s);
    const flower=s.props.find(q=>q.type==='flower'&&q.owner!=='riva'&&dist(q,player)<73);
    const knife=s.props.find(q=>q.type==='knife'&&q.owner==='boss'&&!q.grounded&&dist(q,player)<200);
    const danger=knife&&dist(knife,player)<125;
    if(active && s.clock<command.readyAt) return input;
    if(s.hype>=100 && !active && s.lesson.done && policy==='read') input.encore=true;
    if(!s.lesson.done) input.move=0;
    if(near?.type==='mic' && policy==='read' && !player.holding) {
      input.kick=true;
      input.kickAim={aim:'crowd'};
      input.move=0;
      return input;
    }
    if(want==='pose' && allowPose && inLight(s) && !danger) {
      input.pose=true;
      input.move=0;
    }
    if(want==='free' && policy==='read' && allowPose && inLight(s) && s.time-lastPose>4.4 && !near && !danger && s.hype<70) {
      input.pose=true;
      input.move=0;
    }
    if(player.poseDone) lastPose=s.time;
    if(want==='free' && policy!=='read') return input;
    if(player.holding || flower && ['free','flower','hit'].includes(want) && !danger) {
      input.catch=true;
      input.catchAim={aim:want==='flower'||(want==='free'&&s.hype<60) ? 'crowd':'boss'};
      input.move=0;
    }
    if(near && !player.holding && !input.catch && !input.pose) {
      input.move=0;
      if(want==='chain') {
        const other=s.props.find(q=>q.id!==near.id&&q.owner!=='riva'&&q.x>near.x+36&&q.x<near.x+270&&Math.abs(q.y-near.y)<115);
        if(other) {
          const eta=(other.x-near.x)/1000;
          input.kick=true;
          input.kickAim={pointer:{x:other.x+other.vx*eta,y:other.y+other.vy*eta}};
        }
      } else if(near.type!=='knife' || near.owner!=='boss' || near.grounded || Math.abs(near.x-player.x)<=45) {
        const eligible=want==='free'||want==='hit'||(want==='flower'&&near.type==='flower');
        if(eligible) {
          input.kick=true;
          input.kickAim={aim:want==='flower' ? 'crowd':'boss'};
        }
      }
    }
    if(!input.kick&&!input.catch&&knife&&dist(knife,player)<44&&want!=='hit'&&want!=='free') {
      input.dash=true;
      input.move=knife.vx<0 ? 1:-1;
      input.pose=false;
    }
    if(s.blade&&!s.blade.hit&&s.blade.at-s.time<.25&&Math.abs(s.blade.x-player.x)<83) {
      Object.assign(input,{move:-1,dash:true,pose:false});
    }
    return input;
  };
}

export function runVox(seed, player, delay=0) {
  const s=createRun(seed,'vox');
  const queue=Array(Math.round(delay/1000/STEP)).fill({});
  for(let frame=0;!s.result && frame<10801;frame++) {
    queue.push(player(s,frame));
    advance(s,queue.shift());
    takeEvents(s);
  }
  return s;
}

export function voxReport() {
  const levels=[['skilled','read',0,true],['delay250','read',250,true],
    ['delay400NoPose','read',400,false],['alwaysFollow','follow',0,true],
    ['alwaysReverse','reverse',0,true],['kickSpam','spam',0,false]];
  return levels.flatMap(([level,policy,delay,pose])=>seeds.map(seed=>{
    const s=runVox(seed,voxPlayer(policy,pose),delay);
    const round=value=>Number(value.toFixed(2));
    const commands=s.vox.decisions.filter(row=>row.action!=='cancel');
    return { level, seed, result:s.result, seconds:round(s.clock), heat:round(s.hype), hp:round(s.boss.hp),
      decisions:commands.length, outcomes:Object.fromEntries(['follow','reverse','miss','cancel'].map(action=>
        [action,s.vox.decisions.filter(row=>row.action===action).length])),
      reversals:commands.filter(row=>row.action==='reverse' && row.truth===false).length,
      reversalPercent:round(s.vox.opposingDamage/(100-s.boss.hp||1)*100),
      trapReversalPercent:round(s.vox.trapReversalDamage/(100-s.boss.hp||1)*100),support:round(s.vox.support),outages:s.vox.outlets,
      details:s.vox.decisions, actions:s.stats };
  }));
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(voxReport(),null,2));
}
