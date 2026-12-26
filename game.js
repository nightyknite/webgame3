const $=s=>document.querySelector(s), canvas=$('canvas'), g=canvas.getContext('2d')
const home=$('#home'),panel=$('#panel'),pause=$('#pause'),pad=$('footer'),music=$('audio')
const cast=new Image()
cast.src='encore-cast-v5.png'
const ink='#100d16',white='#fff0d7',lime='#eaff39',red='#ff263c'
let W,H,u,state='home',time,notes,score,combo,maxCombo,heat,face,kicked,msg,since,fx,act
let record=0
try{record=Number(localStorage.encoreBest)||0}catch{}
function size(){
 W=canvas.clientWidth;H=canvas.clientHeight;u=Math.min(W/660,H/600)
 const d=Math.min(devicePixelRatio,2)
 canvas.width=W*d;canvas.height=H*d;g.setTransform(d,0,0,d,0,0)
}
new ResizeObserver(size).observe(canvas)
size()
function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
function circle(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
function poly(c,...p){g.fillStyle=c;g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.fill()}
function label(s,x,y,h,c=white){
 g.font='italic 1000 '+h+'px Arial,sans-serif';g.textAlign='center';g.textBaseline='middle'
 g.lineWidth=h*.2;g.strokeStyle=ink;g.strokeText(s,x,y);g.fillStyle=c;g.fillText(s,x,y)
}
function backdrop(t,menu){
 const color=menu?'#e21f38':['#8e204d','#532569','#bd2734'][act]
 box(0,0,W,H,color)
 g.save();g.translate(W*(menu?.71:.5),H*.55);g.rotate(.06*Math.sin(t))
 const r=W+H
 for(let j=0;j<19;j++){g.rotate(Math.PI*2/19);poly('#23082944',0,0,r,0,r,r*.17)}
 g.restore()
 for(let j=0;j<35;j++){
  let x=W*((j*.618)%1),y=H*((j*.271)%1),s=(4+3*Math.sin(j+t*3))*u
  poly('#ffdd97',x-s,y,x-s*.2,y-s*.2,x,y-s*2,x+s*.2,y-s*.2,x+s,y,x,y+s*2)
 }
 const floor=H*(menu?.9:.77)
 for(let j=0;j<W+60;j+=32){
  const y=floor+10+Math.sin(j+t*5)*9
  circle(j,y,24,ink);poly(ink,j-14,y,j-24,y-33,j,y-18,j+19,y-35,j+16,y)
  box(j-8,y,4,3,red);box(j+3,y,4,3,red)
 }
 box(0,floor+19,W,H,ink)
 if(menu){
  poly(ink,0,0,W,0,W,H*.035,0,H*.135)
  poly(ink,0,H*.72,W,H*.99,0,H)
  for(let j=0;j<W;j+=24)circle(j,H*.74+j/W*H*.27,3,'#ffcc68')
 }
}
function modal(html,buttons){
 panel.hidden=false
 const a=$('article');a.innerHTML=html
 for(const [i,[name,fn]] of buttons.entries()){
  const b=document.createElement('button');b.textContent=name;b.onclick=fn
  if(!i)b.className='primary'
  a.append(b)
 }
 a.scrollTop=0
}
function title(){
 state='home';music.pause();home.hidden=false;panel.hidden=pause.hidden=pad.hidden=true
 $('#best').textContent='★ BEST  '+String(record).padStart(6,'0')
}
$('#cast').onclick=()=>modal('<img src="encore-cast-v5.png" alt="リヴァ、チカ、ムム、ヴォックス"><p>囚人リヴァの最後の舞台。<br>処刑人チカ、葬儀屋ムム、司会のヴォックス。<br>この3人を沸かせれば、今夜は生き延びられる。</p>',[['戻る',title]])
$('#start').onclick=()=>modal('<h2>60秒で劇場を沸かせ！</h2><p>飛んでくる小道具が<b> 黄色い輪 </b>に重なったら<br>その側のボタンか <b>← →</b> で蹴り返そう。</p><p>真ん中で蹴ると PERFECT！<br>終演時に<b> 熱狂度70%以上 </b>で脱出成功。<br>空振りや見逃しで熱狂度が下がるよ。</p>',[['スタート',begin],['戻る',title]])
$('#sound').onclick=()=>{music.muted=!music.muted;$('#sound').textContent=music.muted?'音 OFF':'音 ON'}
function begin(){
 time=score=combo=maxCombo=heat=act=0;face=-1;kicked=since=-10;notes=[];fx=[]
 for(let a=0;a<3;a++){
  let side=a===1?1:-1
  for(let i=0;i<[16,22,28][a];i++){
   if(i&&!(a&&i%5===3))side*=-1
   notes.push({a,side,t:20*a+2+i*[1.1,.8,.64][a],travel:[1.25,1,.86][a]})
  }
 }
 music.currentTime=0;resume()
}
function resume(){
 state='play';home.hidden=panel.hidden=true;pause.hidden=pad.hidden=false
 music.play().catch(()=>{})
}
function stop(){
 if(state!=='play')return
 state='pause';music.pause();modal('<h2>幕間</h2><p>黄色い輪に合わせて左右にキック！</p>',[['再開',resume],['タイトルへ',title]])
}
pause.onclick=stop
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
function finish(){
 state='end';music.pause();pause.hidden=pad.hidden=true
 record=Math.max(record,score)
 try{localStorage.encoreBest=record}catch{}
 modal('<h2>'+(heat>=70?'脱出成功！ ENCORE！':'ブーイングで閉幕…')+'</h2><p>VOX「'+(heat>=70?'処刑は延期！ 次の公演もよろしくね！':'まだ帰る気？ もう一回いってみよう！')+'」</p><p><b>SCORE　'+score+'</b><br>熱狂度 '+heat+'%　／　最大 '+maxCombo+' COMBO<br>BEST　'+record+'</p>',[['もう一度',begin],['タイトルへ',title]])
}
function judge(n,points){
 if(n)n.done=true
 combo=points?combo+1:0;maxCombo=Math.max(combo,maxCombo)
 score+=points?points+combo*10:0
 heat=Math.min(100,Math.max(0,heat+(points===300?3:points?2:-2)))
 since=time;msg=points===300?'PERFECT!':points?'GOOD!':'MISS'
 if(points)fx.push({...n,start:time})
}
function kick(side){
 if(state!=='play'||time-kicked<.19)return
 face=side;kicked=time
 const n=notes.find(x=>!x.done&&x.side===side&&Math.abs(x.t-time)<=.23)
 judge(n,n?Math.abs(n.t-time)<.105?300:100:0)
}
for(const b of pad.children){
 b.onpointerdown=e=>{e.preventDefault();kick(+b.dataset.side)}
 b.onclick=e=>{if(!e.detail)kick(+b.dataset.side)}
}
onkeydown=e=>{
 if(e.repeat)return
 if(e.key==='Escape'){if(state==='pause')resume();else stop()}
 if(['ArrowLeft','a','A'].includes(e.key))kick(-1)
 if(['ArrowRight','d','D'].includes(e.key))kick(1)
}
title()
function prop(a,x,y,s,angle){
 g.save();g.translate(x,y);g.rotate(angle);g.scale(s,s)
 circle(0,0,24,ink);circle(0,0,21,[white,'#f059da',red][a])
 if(a===0){poly(ink,-13,6,5,-12,12,-5,-6,13,-14,14);poly(red,0,-13,13,0,16,-3,3,-16)}
 if(a===1){
  for(let i=0;i<6;i++){g.rotate(Math.PI/3);circle(11,0,6,white)}
  circle(0,0,9,ink);circle(-3,-1,2,lime);circle(3,-1,2,lime)
 }
 if(a===2)label('♫',0,0,29,white)
 g.restore()
}
function game(){
 const c=W/2,y=H*.645,unit=Math.min(W/660,H/600),s=Math.min(W/480,H/620)
 const target=120*unit,track=c-target+25*unit
 const font=Math.min(26*s,W/19)
 const fy=H*.16
 label('SCORE '+score,W*.22,fy,font)
 label(Math.ceil(60-time)+'s',c,fy,font*1.35,lime)
 label('熱狂 '+heat+'%',W*.78,fy,font,heat>=70?lime:white)
 box(.1*W,.21*H,.8*W,10,ink);box(.1*W,.21*H,.008*W*heat,10,lime);box(.66*W,.21*H-3,3,16,white)
 const size=Math.min(H*.15,W*.23)
 const x=c-Math.min(W*.32,205*s),cy=H*.34
 if(cast.naturalWidth){
  g.save();g.beginPath();g.arc(x,cy,size*.5,0,7);g.clip()
  g.drawImage(cast,[415,745,1140][act], [110,184,200][act],350,350,x-size/2,cy-size/2,size,size)
  g.restore()
 }
 label(['01  CHIKA','02  MUMU','03  VOX'][act],c+size*.26,cy-font*.75,font,lime)
 label(['その足、鈍ってません？','お花、受け取って…','ラスト！ 騒げーッ！'][act],c+size*.26,cy+font*.75,font*.84)
 box(0,y-32*unit,W,64*unit,'#170e22bb')
 box(0,y-1,W,2,'#ffeedc66')
 const power=Math.max(0,1-(time-kicked)/.2)
 for(const [i,b] of [...pad.children].entries()){
  const side=i*2-1,xx=c+target*side
  const ready=notes.some(n=>!n.done&&n.side===side&&Math.abs(n.t-time)<.23)
  b.classList.toggle('hit',ready)
  circle(xx,y,37*unit,ink);circle(xx,y,34*unit,lime);circle(xx,y,29*unit,ready?'#919620':ink)
  label(i?'▶':'◀',xx,y,21*unit,lime)
 }
 g.save();g.translate(c+face*power*32*unit,y-(W<H?37:14)*unit+Math.sin(time*15)*4*unit)
 g.scale(-face,1);g.rotate(-power*.32)
 const h=unit*((W<H?210:146)+power*20)
 if($('#hero').naturalWidth)g.drawImage($('#hero'),-h/2,-h/2,h,h)
 g.restore()
 for(const n of notes){
  const dt=n.t-time
  if(n.done||dt>n.travel)continue
  if(dt<-.23){judge(n,0);continue}
  const d=target+(dt>0?track*(dt/n.travel)**1.45:dt*135*unit)
  prop(n.a,c+n.side*d,y,unit,dt*5)
 }
 fx=fx.filter(n=>time-n.start<.45)
 for(const n of fx){
  const p=(time-n.start)/.45
  prop(n.a,c+n.side*(target+track*p),y-H*.42*p,unit*(1+p),p*15)
 }
 if(time-since<.48)label(msg,c,H*.46,font*1.35,msg==='MISS'?red:lime)
 if(combo)label(combo+' COMBO',c,H*.803,font)
}
let last=performance.now()
function frame(now){
 const dt=Math.min(.1,(now-last)/1000);last=now
 if(state==='play'){
  time+=dt;act=Math.min(2,Math.floor(time/20))
  backdrop(time,false);game()
  if(time>=60)finish()
 }else if(state==='home')backdrop(now/1000,true)
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
