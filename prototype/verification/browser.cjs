const { chromium } = require(process.env.ENCORE_PLAYWRIGHT || 'playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const out = __dirname;
const url = new URL('prototype/?seed=42&bench',process.env.ENCORE_BASE_URL || 'http://127.0.0.1:8765/').href;
const get = page => page.evaluate(() => ({
  status:encoreBench.status,time:encoreBench.state.time,clock:encoreBench.state.clock,
  player:{ ...encoreBench.state.player },hp:encoreBench.state.boss.hp,
  props:encoreBench.state.props.map(p=>({...p})),stats:{...encoreBench.state.stats},
}));
const wait = (page,fn) => page.waitForFunction(fn,undefined,{timeout:18000});
const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms));
function performanceReport(samples){
  const frames = [...samples.frames].sort((a,b)=>a-b);
  const update = [...samples.updates].sort((a,b)=>a-b);
  const at = (values,q)=>+(values[Math.floor((values.length-1)*q)].toFixed(2));
  return { frames:frames.length, fps:+(1000/(frames.reduce((a,b)=>a+b,0)/frames.length)).toFixed(2),
    frameMedian:at(frames,.5),frameP95:at(frames,.95), frameOver20:frames.filter(n=>n>20).length,
    updateMedian:at(update,.5),updateP95:at(update,.95), maxWork:at(update,1) };
}
async function times(page) {
  await page.waitForFunction(() => performance.getEntriesByType('paint').some(p => p.name === 'first-contentful-paint'));
  return await page.evaluate(()=>{
    const nav=performance.getEntriesByType('navigation')[0];
    const paint=performance.getEntriesByType('paint');
    const res=performance.getEntriesByType('resource');
    return { load:+nav.loadEventEnd.toFixed(1),fcp:+(paint.find(p=>p.name==='first-contentful-paint')?.startTime??0).toFixed(1),
      stageAssetsEnd:+Math.max(...res.filter(r=>r.name.endsWith('.webp')).map(r=>r.responseEnd)).toFixed(1),
      initialBytes:nav.encodedBodySize+res.filter(r=>!r.name.endsWith('.mp3')).reduce((n,r)=>n+r.encodedBodySize,0) };
  });
}
async function snap(page,file) { await page.screenshot({path:path.join(out,file),animations:'disabled'}); }
const knifeNear = () => encoreBench.state.props.some(q=>q.type==='knife'&&Math.hypot(q.x-encoreBench.state.player.x,q.y-453)<88);
const flowerNear = () => encoreBench.state.props.some(q=>q.type==='flower'&&Math.hypot(q.x-encoreBench.state.player.x,q.y-453)<72);
const perf = page => page.evaluate(()=>({frames:encoreBench.frames.slice(3),updates:encoreBench.updates.slice(3)}));
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.ENCORE_CHROME,channel:process.env.ENCORE_CHROME ? undefined : 'chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const errors=[];
  const open = async options => {
    const context=await browser.newContext(options);
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('response',r=>{ if(r.status()>=400 && !r.url().endsWith('favicon.ico')) errors.push(r.status()+' '+r.url()); });
    await page.goto(url);
    await wait(page,()=>window.encoreBench && performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.webp')).length===3);
    return [context,page];
  };
  const protocol={browser:browser.version()};
  const [desktop, keyboard]=await open({viewport:{width:1440,height:900},deviceScaleFactor:1,permissions:['clipboard-read','clipboard-write']});
  await snap(keyboard,'desktop-title.png');
  protocol.desktopLoad=await times(keyboard);
  await keyboard.locator('#start').focus();
  await keyboard.keyboard.press('Enter');
  assert.equal(await keyboard.locator('#touch').isVisible(),false);
  await keyboard.keyboard.down('ArrowRight');
  await sleep(285);
  await keyboard.keyboard.up('ArrowRight');
  assert.ok((await get(keyboard)).player.x>315);
  await keyboard.keyboard.press('Escape');
  const paused=await get(keyboard);
  await sleep(260);
  assert.equal((await get(keyboard)).clock,paused.clock);
  await keyboard.keyboard.press('Escape');
  await wait(keyboard,()=>encoreBench.state.boss.tell?.type==='knife');
  await snap(keyboard,'desktop-throw.png');
  await wait(keyboard,knifeNear);
  await keyboard.keyboard.press('z');
  await wait(keyboard,()=>encoreBench.events.some(e=>e.kind==='bossHit'));
  await wait(keyboard,flowerNear);
  await keyboard.keyboard.press('x');
  await wait(keyboard,() => encoreBench.state.player.holding);
  await keyboard.keyboard.down('ArrowLeft');
  await keyboard.keyboard.press('x');
  await keyboard.keyboard.up('ArrowLeft');
  await wait(keyboard,()=>encoreBench.events.some(e=>e.kind==='delivery'));
  await wait(keyboard,()=>encoreBench.state.lesson.index===3);
  await keyboard.keyboard.down('c');
  await wait(keyboard,()=>encoreBench.state.player.poseDone);
  await snap(keyboard,'desktop-keyboard.png');
  await keyboard.keyboard.up('c');
  await keyboard.keyboard.press('Shift');
  await wait(keyboard,()=>encoreBench.events.some(e=>e.kind==='dash'));
  await keyboard.locator('#sound').click();
  assert.equal(await keyboard.locator('#sound').getAttribute('aria-pressed'),'true');
  await keyboard.locator('#reduced').click();
  assert.equal(await keyboard.locator('#reduced').getAttribute('aria-pressed'),'true');
  await wait(keyboard,()=>encoreBench.state.clock>=17);
  protocol.keyboard={stats:(await get(keyboard)).stats,performance:performanceReport(await perf(keyboard))};
  // Shorten only this check to exercise the real end screen and clipboard affordance.
  await keyboard.evaluate(()=>{encoreBench.state.clock=90;});
  await wait(keyboard,()=>encoreBench.status==='result');
  await keyboard.locator('#copy-log').click();
  await wait(keyboard,()=>!document.getElementById('copy-status').hidden);
  const copied=await keyboard.evaluate(async()=>JSON.parse(await navigator.clipboard.readText()));
  assert.equal(copied.seed,42);
  assert.equal(copied.result,'timeout');
  assert.ok(copied.chikaRemainingPercent>0 && copied.actions.hit>0);
  assert.match(await keyboard.locator('#result-bonus').textContent(),/チカの余裕/);
  protocol.clipboard=copied;
  await snap(keyboard,'desktop-result.png');
  await desktop.close();

  const [mixed, mouse]=await open({viewport:{width:1280,height:800},deviceScaleFactor:1});
  await mouse.locator('#start').click();
  await mouse.keyboard.down('d');
  await sleep(270);
  await mouse.keyboard.up('d');
  const box=await mouse.locator('canvas').boundingBox();
  const point=(x,y)=>[box.x+x/1120*box.width,box.y+y/640*box.height];
  await mouse.mouse.move(...point(933,420));
  await wait(mouse,knifeNear);
  await mouse.mouse.click(...point(933,420));
  await wait(mouse,()=>encoreBench.events.some(e=>e.kind==='bossHit'));
  await wait(mouse,flowerNear);
  await mouse.mouse.click(...point(350,430),{button:'right'});
  await wait(mouse,()=>encoreBench.state.player.holding);
  await snap(mouse,'desktop-mouse.png');
  await mouse.mouse.click(...point(26,441),{button:'right'});
  await wait(mouse,()=>encoreBench.events.some(e=>e.kind==='delivery'));
  protocol.mouse={stats:(await get(mouse)).stats};
  await mixed.close();

  const [handset,mobile]=await open({viewport:{width:390,height:844},deviceScaleFactor:3,hasTouch:true,isMobile:true});
  protocol.mobileLoad=await times(mobile);
  await snap(mobile,'mobile-title.png');
  await mobile.locator('#start').tap();
  assert.equal(await mobile.locator('#touch').isVisible(),true);
  const cdp=await handset.newCDPSession(mobile);
  const tapAt=async(selector,duration=0)=>{
    const rect=await mobile.locator(selector).boundingBox();
    const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    if(duration)await sleep(duration);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  await tapAt('[data-hold=right]',300);
  assert.ok((await get(mobile)).player.x>310);
  assert.equal(await mobile.locator('#touch button').count(),6);
  const swipe=async dx=>{
    const rect=await mobile.locator('#touch-kick').boundingBox();
    const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx,y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  await swipe(-36);
  assert.equal(await mobile.locator('#touch-kick small').textContent(),'客席');
  await swipe(36);
  assert.equal(await mobile.locator('#touch-kick small').textContent(),'チカ');
  // A direct CDP touch keeps the same pointer path as a phone with less automation delay.
  const kickBox=await mobile.locator('[data-action=kick]').boundingBox();
  const catchBox=await mobile.locator('[data-action=catch]').boundingBox();
  const immediate=async rect=>{
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x+rect.width/2,y:rect.y+rect.height/2}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  await wait(mobile,knifeNear);
  await immediate(kickBox);
  await wait(mobile,()=>encoreBench.events.some(e=>e.kind==='bossHit'));
  await wait(mobile,flowerNear);
  await immediate(catchBox);
  await wait(mobile,()=>encoreBench.state.player.holding);
  await immediate(catchBox);
  await wait(mobile,()=>encoreBench.events.some(e=>e.kind==='throw'));
  await wait(mobile,()=>encoreBench.state.lesson.index===3);
  await tapAt('[data-hold=pose]',950);
  await wait(mobile,()=>encoreBench.events.some(e=>e.kind==='pose'));
  await snap(mobile,'mobile-touch.png');
  await wait(mobile,()=>encoreBench.state.clock>=13);
  protocol.mobile={stats:(await get(mobile)).stats,performance:performanceReport(await perf(mobile))};
  await handset.close();

  // Only this run sets the initial boss HP, so performance includes the final phase.
  const [stressContext,stress]=await open({viewport:{width:1440,height:900},deviceScaleFactor:2});
  await stress.locator('#start').click();
  await stress.evaluate(()=>{
    Object.assign(encoreBench.state,{time:38,clock:38,hype:96});
    encoreBench.state.lesson.done=true;
    encoreBench.state.anchoredAt=38;
    encoreBench.state.boss.hp=29;
  });
  let screenshot = false;
  for (let i=0;i<24;i++) {
    const arrow = i%2 ? 'ArrowLeft' : 'ArrowRight';
    await stress.keyboard.down(arrow);
    await sleep(240);
    await stress.keyboard.press('z');
    await sleep(230);
    await stress.keyboard.up(arrow);
    if (!screenshot && await stress.evaluate(()=>encoreBench.state.blade && !encoreBench.state.blade.hit)) {
      await snap(stress,'desktop-blade.png');
      screenshot = true;
    }
    if ((await get(stress)).status!=='playing') break;
  }
  const patterns = await stress.evaluate(()=>encoreBench.state.patternLog);
  assert.ok(patterns.includes('blade') || patterns.includes('rush') || patterns.includes('ricochet'));
  protocol.finalPhase={patterns,performance:performanceReport(await perf(stress))};
  await stressContext.close();
  assert.deepEqual(errors,[]);
  require('node:fs').writeFileSync(path.join(out,'browser-results.json'),JSON.stringify(protocol,null,2)+'\n');
  console.log(JSON.stringify(protocol,null,2));
  await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
