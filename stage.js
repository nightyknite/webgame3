// Simulation coordinates: x = 0..1000, y = 0 at the thrower, 400 at the stage.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const tasks=[
 ['knife','ナイフを返せ'],['catch','花束を受け取れ'],['flower','花束を蹴れ'],
 ['bomb','爆弾を蹴れ'],['catch','花束を受け取れ'],['knife','ナイフを返せ'],['flower','花束を蹴れ']
]
function script(){
 const cues=[]
 function add(at,type,target,flight,arc=0,source=500){
  cues.push({at,type,target,flight,arc,source})
 }
 // Chika locks on at release. The following knife can be intercepted by the first.
 for(let i=0;i<5;i++){
  const t=.55+i*3.75
  add(t,'knife',null,1.35)
  add(t+1.05,'flower',i%2?270:730,1.6,85)
  if(i)add(t+.64,'knife',null,1.35)
  add(t+1.88,'bomb',i%2?700:300,1.65)
 }
 // Mumu tosses a pair to opposite sides. The higher bouquet lands later.
 for(let i=0;i<6;i++){
  const t=20.35+i*3,side=i%2?1:-1
  add(t,'flower',500+side*245,2.03,155)
  add(t,i%2?'knife':'bomb',500-side*245,1.55,85)
  add(t+1.02,i%2?'bomb':'flower',500+side*140,1.67,110)
 }
 // Vox conducts crossing volleys from the wings.
 for(let i=0;i<6;i++){
  const t=40.35+i*3,side=i%2?-1:1
  add(t,'knife',500+side*225,1.5,0,500-side*430)
  add(t+.35,'bomb',500-side*235,1.55,0,500+side*430)
  add(t+.9,'flower',500+side*175,1.75,95,500-side*430)
  add(t+1.20,i%2?'knife':'bomb',500-side*325,1.35,0,500+side*430)
 }
 return cues.sort((a,b)=>a.at-b.at)
}
const kickRange=142
const bombFuse=.66
function trajectory(p,f){
 if(p.type==='knife'){
  return {x:p.source+(p.target-p.source)*f,y:400*f}
 }
 if(p.type==='bomb'){
  return {x:p.source+(p.target-p.source)*f,y:400*f*f-115*f*(1-f)}
 }
 const lateral=p.at>=40?f*(2-f):f
 const sway=38*Math.sin(f*Math.PI*5)*Math.sin(f*Math.PI)
 return {x:p.source+(p.target-p.source)*lateral+sway,y:400*f-4*p.arc*f*(1-f)}
}
function inReach(p,x){
 return p.y>=260&&Math.abs(p.x-x)<=kickRange+28
}
class Stage{
 constructor(){
  this.time=0;this.x=500;this.face=-1;this.heat=35;this.score=0
  this.cues=script();this.items=[];this.effects=[]
  this.swing=-1;this.buffer=-1;this.held=0;this.direction=0
  this.impact=null;this.reaction=null;this.events=[];this.stuck=[]
  this.hurt=-1;this.flash=-1
  this.requests=0;this.chains=0;this.encores=0;this.done=-1
 }
 get act(){return Math.min(2,Math.floor(this.time/20))}
 get round(){return Math.floor(this.time/9)}
 get task(){return tasks[this.round]}
 get incoming(){return this.items.filter(p=>!p.dead&&!p.out)}
 boost(n){this.heat=clamp(this.heat+n,0,100)}
 pop(text,x,y,color='#edff42'){
  this.effects.push({text,x,y,color,at:this.time})
 }
 award(action){
  if(this.done!==this.round&&action===this.task[0]){
   this.done=this.round;this.requests++;this.score+=400
  }
 }
 kick(){
  if(this.time-this.swing<.26)return
  this.swing=this.time
  this.buffer=this.time+.25
  this.tryKick()
 }
 tryKick(){
  if(this.time>this.buffer)return
  const target=this.incoming.filter(p=>inReach(p,this.x))
   .sort((a,b)=> Math.abs(a.x-this.x)-Math.abs(b.x-this.x)||b.y-a.y)[0]
  if(!target)return
  this.face=Math.sign(target.x-this.x)||this.face
  this.x=clamp(this.x+clamp(target.x-this.x,-40,40),45,955)
  this.buffer=-1
  this.impact={at:this.time,x:target.x,y:target.y,type:target.type,face:this.face}
  this.events.push({...this.impact,kind:'kick'})
  this.reflect(target)
 }
 encore(){
  const targets=this.incoming
  if(this.heat<100||!targets.length)return
  this.boost(-40);this.flash=this.time;this.encores++
  for(const p of targets){p.dead=true;this.score+=500;this.pop('+500',p.x,p.y)}
 }
 reflect(p,chain=false){
  p.out=true
  // Return through the centre of the throwing zone, without aiming controls.
  p.vx=(p.source-p.x)*1.65
  p.vy=p.type==='knife'?730:p.type==='flower'?560:665
  p.reflectedAt=this.time
  if(chain){
   this.chains++;this.score+=350;this.pop('CHAIN +350',p.x,p.y)
   return
  }
  this.award(p.type)
  if(p.type==='flower'){this.score+=500;this.pop('+500',p.x,p.y)}
  if(p.type==='knife'){this.score+=150;this.boost(2);this.pop('+150',p.x,p.y)}
  if(p.type==='bomb'){this.boost(7);this.pop('熱狂 +7',p.x,p.y)}
 }
 step(dt,dir,mouse=null){
  this.time=Math.min(60,this.time+dt)
  this.held=dir&&dir===this.direction?this.held+dt:0
  this.direction=dir
  const move=dir*(245+440*clamp((this.held-.075)/.24,0,1))*dt
  const follow=mouse===null?0:clamp((mouse-this.x)*21*dt,-950*dt,950*dt)
  this.x=clamp(this.x+(dir?move:follow),45,955)
  if(this.time-this.swing>.25&&(move||Math.abs(follow)>.1))this.face=Math.sign(move||follow)
  while(this.cues.length&&this.cues[0].at<=this.time){
   const p=this.cues.shift()
   const speed={knife:.86,flower:1.08,bomb:.93}[p.type]
   this.items.push({...p,flight:p.flight*speed,target:p.target??this.x,x:p.source,y:0})
  }
  for(const p of this.items){
   if(p.dead)continue
   if(p.out){
    p.x+=p.vx*dt;p.y-=p.vy*dt
    if(p.y<=8&&!p.arrived){
     p.arrived=true
     this.reaction={at:this.time,source:p.source,act:Math.min(2,Math.floor(p.at/20))}
     this.events.push({kind:'return',x:p.x,y:8,type:p.type})
    }
    if(p.y< -15)p.dead=true
    continue
   }
   const age=this.time-p.at-p.flight
   const f=clamp((this.time-p.at)/p.flight,0,1)
   Object.assign(p,trajectory(p,f))
   if(p.type==='bomb'&&age>=0){
    const roll=Math.min(1,age/bombFuse)
    p.x=clamp(p.target+Math.sign(p.target-p.source||1)*95*(2*roll-roll*roll),20,980)
    p.y=400-60*Math.abs(Math.sin(roll*Math.PI*2))*(1-roll)
   }
  }
  this.tryKick()
  for(const p of this.incoming){
   const age=this.time-p.at-p.flight
   if(age<0)continue
   const dx=Math.abs(this.x-p.x)
   if(p.type==='flower'&&dx<=72&&age>=.10){
    this.boost(22);this.award('catch');this.pop('熱狂 +22',p.x,365);p.dead=true
    this.events.push({kind:'catch',x:p.x,y:400,type:p.type})
   }else if(p.type==='knife'&&age>=.105){
    if(dx<=68){
     this.hurt=this.time;this.boost(-12);this.pop('−12',p.x,355,'#ff8888')
    }else this.stuck.push({x:p.x,at:this.time})
    this.events.push({kind:'stab',x:p.x,y:400,type:p.type})
    p.dead=true
   }else if(p.type==='bomb'&&age>=bombFuse){
    this.boost(-11);this.pop('爆発 −11',p.x,360,'#ff8888');p.dead=true
    this.events.push({kind:'explode',x:p.x,y:390,type:p.type})
   }else if(p.type==='flower'&&age>=.24)p.dead=true
  }
  this.stuck=this.stuck.filter(p=>this.time-p.at<.65)
  for(const shot of this.items.filter(p=>p.out&&!p.dead)){
   for(const other of this.incoming){
    if(Math.hypot(shot.x-other.x,shot.y-other.y)<54){
     shot.dead=true;this.reflect(other,true);break
    }
   }
  }
  this.items=this.items.filter(p=>!p.dead)
  this.effects=this.effects.filter(e=>this.time-e.at<.65)
 }
}
if(typeof module!=='undefined')module.exports=Stage
