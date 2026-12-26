const $=s=>document.querySelector(s), canvas=$('canvas'), g=canvas.getContext('2d')
const home=$('#home'),panel=$('#panel'),pause=$('#pause'),pad=$('footer'),music=$('audio')
const cast=new Image()
cast.src='encore-cast-v5.png'
const ink='#100d16',white='#fff0d7',lime='#eaff39',red='#ff263c'
let W,H,u,state="home",act=0,stage,last=0
let record=0
try{record=Number(localStorage.counterStageBest)||0}catch{}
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
 const floor=H*(menu?.9:.805)
 for(let j=0;j<W+60;j+=32){
  const y=floor+10+Math.sin(j+t*5)*(menu?9:stage.heat*.12)
  circle(j,y,24,ink);poly(ink,j-14,y,j-24,y-33,j,y-18,j+19,y-35,j+16,y)
  const eyes=!menu&&stage.heat>=70?lime:red;box(j-8,y,4,3,eyes);box(j+3,y,4,3,eyes)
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
 clearInput();state="home";music.pause();home.hidden=false;panel.hidden=pause.hidden=pad.hidden=true
 $('#best').textContent='★ BEST  '+String(record).padStart(6,'0')
}
$('#cast').onclick=()=>modal('<img src="encore-cast-v5.png" alt="リヴァ、チカ、ムム、ヴォックス"><p>囚人リヴァの最後の舞台。<br>処刑人チカ、葬儀屋ムム、司会のヴォックス。<br>この3人を沸かせれば、今夜は生き延びられる。</p>',[['戻る',title]])
const special=$('#encore'),boot=$('#kick')
const keys=new Set(),touches=new Map()
function clearInput(){
 keys.clear();touches.clear()
 for(const b of pad.children)b.classList.remove('hit')
}
function move(){
 return Number(keys.has('ArrowRight')||keys.has('KeyD')||[...touches.values()].includes(1))-
 Number(keys.has('ArrowLeft')||keys.has('KeyA')||[...touches.values()].includes(-1))
}
$('#start').onclick=()=>modal(`<h2>終演までに熱狂度を70%以上に！</h2>
<div class="rules"><div><span>🔪</span>蹴る・避ける</div><div><span>💐</span>受けて <b>＋22%</b><br>蹴って <b>500点</b></div><div><span>💣</span>蹴って <b>＋7%</b></div></div>
<p>◀ ▶ で落下地点へ。足元でキック！<br>花束はそのまま触れると受け取れます。</p>
<small>← → / A D　移動　・　Space　キック</small>`,[['開演！',begin],['戻る',title]])
$('#sound').onclick=()=>{music.muted=!music.muted;$('#sound').textContent=music.muted?'音 OFF':'音 ON'}
function begin(){
 stage=new Stage();act=0;music.currentTime=0;resume()
}
function resume(){
 clearInput();state='play';home.hidden=panel.hidden=true;pause.hidden=pad.hidden=false
 last=performance.now();music.play().catch(()=>{})
}
function stop(){
 if(state!=='play')return
 clearInput();state='pause';music.pause()
 modal('<h2>幕間</h2><p>移動　← → ／ A D　　キック　Space<br>熱狂100%で Shift または ENCORE<br>熱狂を40消費して全弾を一掃！</p>',[['再開',resume],['タイトルへ',title]])
}
pause.onclick=stop
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
window.addEventListener('blur',stop)
function finish(){
 clearInput();state='end';music.pause();pause.hidden=pad.hidden=true
 const {score,heat,chains,requests,encores}=stage
 record=Math.max(record,score)
 try{localStorage.counterStageBest=record}catch{}
 modal('<h2>'+(heat>=70?'脱出成功！ ENCORE！':'ブーイングで閉幕…')+'</h2><p>VOX「'+(heat>=70?'処刑は延期！ 次の公演もよろしくね！':'まだ帰る気？ もう一回いってみよう！')+'」</p><p><b>SCORE　'+score+'</b>　 BEST　'+record+'<br>熱狂 '+heat+'%　連鎖 '+chains+'回<br>リクエスト '+requests+'/7　アンコール '+encores+'回</p>',[['もう一度',begin],['タイトルへ',title]])
}
function press(b){
 if(b===boot)stage.kick()
 if(b===special)stage.encore()
}
for(const b of pad.children){
 b.onpointerdown=e=>{
  if(state!=='play')return
  e.preventDefault();b.setPointerCapture(e.pointerId)
  if(b.dataset.dir)touches.set(e.pointerId,Number(b.dataset.dir))
  press(b)
 }
 b.onpointermove=e=>{
  if(!touches.has(e.pointerId))return
  const over=document.elementFromPoint(e.clientX,e.clientY)
  touches.set(e.pointerId,Number(over?.dataset?.dir)||0)
 }
 b.onlostpointercapture=b.onpointerup=b.onpointercancel=e=>touches.delete(e.pointerId)
 b.onclick=e=>{if(!e.detail&&state==='play')press(b)}
}
onkeydown=e=>{
 if(e.code==='Escape'&&!e.repeat){if(state==='pause')resume();else stop();return}
 if(state!=='play'||!['Space','KeyA','KeyD','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'].includes(e.code))return
 e.preventDefault();if(e.repeat)return
 keys.add(e.code)
 if(e.code==='Space')stage.kick()
 if(e.code.startsWith('Shift'))stage.encore()
}
onkeyup=e=>keys.delete(e.code)
title()
const colors={knife:white,bomb:'#ff943c',flower:'#ff86e5'}
function prop(type,x,y,r,angle,out){
 g.save();g.translate(x,y);g.scale(r/25,r/25)
 circle(0,0,26,ink);circle(0,0,23,out?lime:colors[type])
 if(type==='knife'){
  g.rotate(angle)
  poly(ink,-19,17,-14,4,9,-14,14,-9,-6,13)
  poly(red,0,-13,13,0,16,-3,3,-16)
  poly(ink,7,-12,14,-19,19,-14,12,-7)
 }else if(type==='flower'){
  poly('#17663c',-15,1,0,19,15,1,0,6)
  for(const [a,b] of [[-9,-3],[9,-3],[0,-11]]){
   circle(a,b,8,'#a00d53');circle(a,b,5,white);circle(a,b,2,'#e43636')
  }
  box(-6,10,12,4,lime)
 }else{
  circle(-2,4,14,ink);box(-5,-12,8,6,ink);circle(-7,0,3,white)
  label('✦',7,-12,16,lime)
 }
 g.restore()
}
function game(){
 const {time,x,heat,score,face,task,round,done}=stage
 const f=Math.min(25,W/22,H/27),r=Math.min(W*.044,H*.043)
 const X=n=>n*W/1000,Y=n=>H*(.34+.405*n/400)
 const ground=Y(400),heroH=Math.min(W*.29,H*.204)
 const kicking=time-stage.swing<.2,dir=move()
 const cx=X(x),font=f*.9
 for(const b of pad.querySelectorAll('[data-dir]'))b.classList.toggle('hit',dir===+b.dataset.dir)
 boot.classList.toggle('hit',kicking)
 special.disabled=heat<100||!stage.incoming.length
 const text=heat<100?'熱狂 '+heat+'%':special.disabled?'待機 100%':'ENCORE'
 if(special.textContent!==text)special.textContent=text
 label('SCORE '+score,W*.205,H*.146,font)
 label(Math.ceil(60-time)+'s',W*.5,H*.146,f*1.18,lime)
 label('熱狂 '+heat+'%',W*.795,H*.146,font,heat>=70?lime:white)
 const bar=H*.185
 box(W*.07,bar,W*.86,10,ink);box(W*.07,bar,W*.0086*heat,10,lime)
 box(W*.672,bar-3,3,16,white)
 label('70',W*.672,bar+6,f*.61)
 const size=Math.min(H*.095,W*.16)
 const avatar=W*.055+size*.5
 if(cast.naturalWidth){
  g.save();g.beginPath();g.arc(avatar,H*.265,size*.5,0,7);g.clip()
  g.drawImage(cast,[415,745,1140][act],[110,184,200][act],350,350,avatar-size/2,H*.265-size/2,size,size)
  g.restore()
 }
 const nameX=avatar+size*.5+f*2.12
 label(['CHIKA','MUMU','VOX'][act],nameX,H*.25,font,lime)
 label(['狙い撃ち','二段投げ','交差連投'][act],nameX,H*.29,f*.68)
 const asking=done!==round
 label(asking?'観客　＋400　残り'+Math.ceil(Math.min(60,(round+1)*9)-time)+'秒':'観客　大歓声！',W*.735,H*.245,f*.71)
 label(asking?task[1]:'達成 ＋400',W*.735,H*.285,font,asking?white:lime)
 box(0,ground+4,W,H*.044,ink);box(0,ground+4,W,3,white)
 for(const p of stage.incoming){
  const end=X(p.target),color=colors[p.type]
  g.save();g.strokeStyle=color;g.globalAlpha=.48;g.lineWidth=2;g.setLineDash([5,7])
  g.beginPath()
  const start=clamp((time-p.at)/p.flight,0,1)
  for(let i=0;i<=12;i++){
   const k=start+(1-start)*i/12
   const pos=trajectory(p,k)
   g.lineTo(X(pos.x),Y(pos.y))
  }
  g.stroke();g.restore()
  poly(color,end-r*.5,ground+18,end,ground+6,end+r*.5,ground+18)
 }
 const reach=X(108)
 box(cx-reach,ground+4,reach*2,6,kicking?white:lime)
 g.save();g.translate(cx,ground+4)
 g.scale(-face,1)
 if(time-stage.hurt<.23)g.globalAlpha=.45
 if(kicking){
  g.strokeStyle=lime;g.lineWidth=7;g.beginPath()
  g.arc(0,0,reach*.94,Math.PI,Math.PI*1.45);g.stroke()
  g.translate(-reach*.42,0);g.rotate(-.24)
 }else if(dir)g.rotate(Math.sin(time*23)*.09)
 if($('#hero').naturalWidth)g.drawImage($('#hero'),-heroH/2,-heroH,heroH,heroH)
 g.restore()
 for(const p of stage.items){
  const px=X(p.x),py=Y(p.y)
  if(!p.out&&inReach(p,x))circle(px,py,r*1.28,lime)
  prop(p.type,px,py,r,time*5,p.out)
 }
 for(const e of stage.effects)label(e.text,clamp(X(e.x),W*.16,W*.84),Math.max(H*.36,Y(e.y)-r*2-(time-e.at)*85),font,e.color)
 if(time-stage.flash<.65)label('ENCORE!',W*.5,H*.49,f*2,lime)
 else if(heat===100)label('ENCORE  /  Shift  −40',W*.5,H*.818,font,lime)
 else if(time<6)label('◀ ▶ で移動　　黄緑の範囲で蹴る',W*.5,H*.818,font)
 else if(stage.incoming.some(p=>p.type==='flower'))label('花束　受ける ＋22%　／　蹴る 500点',W*.5,H*.818,font*.88)
}
function frame(now){
 let dt=clamp((now-last)/1000,0,.25);last=now
 if(state==='play'){
  const dir=move()
  while(dt>0){const step=Math.min(dt,1/120);stage.step(step,dir);dt-=step}
  act=stage.act
  backdrop(stage.time,false);game()
  if(stage.time>=60)finish()
 }else if(state==='home')backdrop(now/1000,true)
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
