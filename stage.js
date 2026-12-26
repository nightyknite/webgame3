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
  add(t+.35,'bomb',500-side*195,1.55,0,500+side*430)
  add(t+.9,'flower',500+side*175,1.75,95,500-side*430)
  add(t+1.48,i%2?'knife':'bomb',500-side*280,1.35,0,500+side*430)
 }
 return cues.sort((a,b)=>a.at-b.at)
}
function trajectory(p,f){
 const lateral=p.at>=40?f*(2-f):f
 return {x:p.source+(p.target-p.source)*lateral,y:400*f-4*p.arc*f*(1-f)}
}
function inReach(p,x){
 return p.y>=285&&Math.abs(p.x-x)<=108
}
class Stage{
 constructor(){
  this.time=0;this.x=500;this.face=-1;this.heat=35;this.score=0
  this.cues=script();this.items=[];this.effects=[]
  this.swing=-1;this.hurt=-1;this.flash=-1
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
  if(this.time-this.swing<.34)return
  this.swing=this.time
  const nearest=this.incoming.filter(p=>p.y>=235).sort((a,b)=>Math.abs(a.x-this.x)-Math.abs(b.x-this.x))[0]
  if(nearest)this.face=Math.sign(nearest.x-this.x)||this.face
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
  p.vx=(500-p.x)*.87
  if(chain){
   this.chains++;this.score+=350;this.pop('CHAIN +350',p.x,p.y)
   return
  }
  this.award(p.type)
  if(p.type==='flower'){this.score+=500;this.pop('+500',p.x,p.y)}
  if(p.type==='knife'){this.score+=150;this.boost(2);this.pop('+150',p.x,p.y)}
  if(p.type==='bomb'){this.boost(7);this.pop('熱狂 +7',p.x,p.y)}
 }
 step(dt,dir){
  this.time=Math.min(60,this.time+dt)
  this.x=clamp(this.x+dir*605*dt,45,955)
  if(dir&&this.time-this.swing>.2)this.face=dir
  while(this.cues.length&&this.cues[0].at<=this.time){
   const p=this.cues.shift()
   this.items.push({...p,target:p.target??this.x,x:p.source,y:0})
  }
  for(const p of this.items){
   if(p.dead)continue
   if(p.out){
    p.x+=p.vx*dt;p.y-=605*dt
    if(p.y< -15)p.dead=true
    continue
   }
   const f=clamp((this.time-p.at)/p.flight,0,1)
   Object.assign(p,trajectory(p,f))
   const dx=Math.abs(this.x-p.x)
   if(this.time-this.swing<.2&&inReach(p,this.x)){
    this.reflect(p)
   }else if(f>=1){
    if(p.type==='flower'&&dx<=72){
     this.boost(22);this.award('catch');this.pop('熱狂 +22',p.x,365);p.dead=true
    }else if(p.type==='knife'&&dx<=68){
     this.hurt=this.time;this.boost(-12);this.pop('−12',p.x,355,'#ff8888');p.dead=true
    }else if(this.time>=p.at+p.flight+.16){
     if(p.type==='bomb'){this.boost(-11);this.pop('爆発 −11',p.x,360,'#ff8888')}
     p.dead=true
    }
   }
  }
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
