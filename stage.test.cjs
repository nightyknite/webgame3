const test=require('node:test')
const assert=require('node:assert/strict')
const Stage=require('./stage')

function setup(type,target=500){
 const game=new Stage()
 game.cues=[{at:0,type,target,source:500,flight:1,arc:0}]
 return game
}
function until(game,t,dir=0){
 while(game.time<t)game.step(.005,dir)
}
test('same bouquet: kick for score or catch for heat',()=>{
 const catchGame=setup('flower'), kickGame=setup('flower')
 until(catchGame,1.3)
 until(kickGame,.8);kickGame.kick();until(kickGame,1.3)
 assert.deepEqual([catchGame.heat,catchGame.score],[57,0])
 assert.deepEqual([kickGame.heat,kickGame.score],[35,500])
})
test('knife can hit, miss or be returned; request pays once',()=>{
 const hit=setup('knife'),dodge=setup('knife'),counter=setup('knife')
 until(hit,1.3);until(dodge,1.3,1)
 until(counter,.9);counter.kick();until(counter,1.3)
 counter.award('knife')
 assert.deepEqual([hit.heat,dodge.heat,counter.heat,counter.score],[23,35,37,550])
 until(dodge,9.1)
 assert.deepEqual([dodge.score,dodge.heat,dodge.round],[0,35,1])
})
test('bomb can be kicked or explode away from the player',()=>{
 const miss=setup('bomb',800),kick=setup('bomb')
 until(miss,2);until(kick,.8);kick.kick();until(kick,2)
 assert.deepEqual([miss.heat,kick.heat],[24,42])
})
test('chain needs a real collision, one bonus per interception',()=>{
 for(const target of [500,950]){
  const g=setup('flower')
  g.cues.push({...g.cues[0],at:.45,type:'bomb',target})
  until(g,.8);g.kick();until(g,2)
  assert.equal(g.chains,target===500?1:0)
  assert.equal(g.score,target===500?850:500)
 }
})
test('encore costs 40 only when full and under attack',()=>{
 const g=setup('flower')
 g.cues.push({...g.cues[0],type:'knife'})
 until(g,.4);g.heat=99;g.encore();assert.equal(g.encores,0)
 g.heat=100;g.encore();until(g,2)
 assert.deepEqual([g.encores,g.heat,g.score,g.items.length],[1,60,1000,0])
 g.heat=100;g.encore();assert.equal(g.heat,100)
})
test('all three acts, attacks and requests fit within 60 seconds',()=>{
 const g=new Stage()
 assert.deepEqual([...new Set(g.cues.map(p=>p.type))].sort(),['bomb','flower','knife'])
 assert.ok(g.cues.every(p=>p.at+p.flight+.16<60))
 const first=g.cues[0]
 until(g,first.at+.05,1)
 const locked=g.items[0].target
 until(g,1,-1);assert.notEqual(g.x,locked);assert.equal(g.items[0].target,locked)
 until(g,20);assert.equal(g.act,1)
 until(g,40);assert.equal(g.act,2)
 until(g,60);assert.equal(g.round,6);assert.equal(g.items.length,0)
})
test('stationary spam loses, active play can win',()=>{
 for(let x=50;x<=950;x+=25){
  const g=new Stage();g.x=x
  while(g.time<60){g.kick();g.step(.01,0)}
  assert.ok(g.heat<70,'camping at '+x)
 }
 const g=new Stage()
 while(g.time<60){
  const p=g.incoming.sort((a,b)=>b.y-a.y)[0]
  if(p&&p.y>312&&p.type!=='flower')g.kick()
  g.step(.01,p?Math.sign(p.target-g.x):0)
 }
 assert.ok(g.heat>=70)
})

test('short movement nudges, held movement accelerates, releasing stops',()=>{
 const g=new Stage()
 until(g,.05,1)
 assert.ok(g.x>500&&g.x<518)
 const afterNudge=g.x
 until(g,.15)
 assert.equal(g.x,afterNudge)
 until(g,.65,1)
 assert.ok(g.x-afterNudge>230)
})

test('kick accepts an early buffer, a late knife and a small gap',()=>{
 const early=setup('knife'),late=setup('knife'),gap=setup('knife',666)
 until(early,.345);early.kick();until(early,.62)
 assert.equal(early.impact.type,'knife')
 until(late,.925);late.kick();until(late,1.15)
 assert.equal(late.impact.type,'knife')
 until(gap,.86);gap.kick()
 assert.equal(gap.x,540)
 assert.equal(gap.impact.type,'knife')
})

test('missed knife sticks and a landed bomb bounces, rolls and remains kickable',()=>{
 const knife=setup('knife',850),bomb=setup('bomb')
 until(knife,1)
 assert.equal(knife.stuck[0].x,850)
 until(bomb,1.12)
 const p=bomb.incoming[0]
 assert.ok(p.y<400&&p.x>500)
 bomb.kick()
 assert.equal(bomb.impact.type,'bomb')
 until(bomb,2)
 assert.equal(bomb.heat,42)
})
