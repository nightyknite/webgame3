const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require(process.env.ENCORE_PLAYWRIGHT || 'playwright');
const url=new URL('prototype/?seed=42&bench&version=vox',process.env.ENCORE_BASE_URL || 'http://127.0.0.1:8765/');
const out=path.join(__dirname,'vox');
const wait=(page,fn)=>page.waitForFunction(fn,undefined,{timeout:29000});
const shot=(page,name)=>page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});

async function open(browser,options,errors) {
  const context=await browser.newContext(options);
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push(String(error)));
  page.on('response',response=>{
    if(response.status()>=400 && !response.url().endsWith('favicon.ico')) errors.push(response.url());
  });
  assert.equal((await page.goto(url.href)).status(),200);
  await wait(page,()=>window.encoreBench?.status==='intro'&&
    performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.webp')).length>=5);
  return {page,context};
}
async function footerFits(page) {
  const layout=await page.locator('#guide').evaluate(element=>{
    const rect=element.getBoundingClientRect();
    return {width:document.documentElement.scrollWidth,viewport:innerWidth,bottom:rect.bottom,height:innerHeight,visible:!element.hidden};
  });
  assert.ok(layout.visible&&layout.width<=layout.viewport&&layout.bottom<=layout.height+1,JSON.stringify(layout));
}
async function waitProp(page,type,range) {
  await page.waitForFunction(({type,range})=>encoreBench.state.props.some(prop=>
    prop.type===type && prop.owner!=='riva' && Math.hypot(prop.x-encoreBench.state.player.x,prop.y-453)<range),
    {type,range},{timeout:12000});
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    const errors=[];
    const {page,context}=await open(browser,{viewport:{width:1440,height:900}},errors);
    await shot(page,'selection');
    assert.match(await page.locator('.preview-note').textContent(),/チカ戦・ムム戦は本番/);
    await page.locator('#start-vox').click();
    await wait(page,()=>document.getElementById('vox-order').dataset.signal==='audience');
    assert.match(await page.locator('#vox-result').textContent(),/お客様と一緒に/);
    await footerFits(page);
    await shot(page,'genuine');
    await waitProp(page,'flower',69);
    await page.keyboard.press('x');
    await wait(page,()=>encoreBench.state.player.holding);
    await page.keyboard.down('ArrowLeft');
    await page.keyboard.press('x');
    await page.keyboard.up('ArrowLeft');
    await wait(page,()=>document.getElementById('vox-result').textContent.includes('本物に従った'));
    await wait(page,()=>document.getElementById('vox-order').dataset.signal==='solo');
    assert.match(await page.locator('#vox-result').textContent(),/今すぐ/);
    await shot(page,'trap');
    await waitProp(page,'knife',83);
    await page.keyboard.press('z');
    await wait(page,()=>document.getElementById('vox-result').textContent.includes('逆転！'));
    await shot(page,'reversal');
    const tutorial=await page.evaluate(()=>encoreBench.state.vox.decisions.slice());
    assert.deepEqual(tutorial.map(d=>[d.truth,d.action]),[[true,'follow'],[false,'reverse']]);

    // Isolate a microphone hit from the seeded barrage to check the outage card and timer.
    await page.evaluate(async()=>{
      const {addProp}=await import(new URL('sim.mjs',location.href));
      const s=encoreBench.state;
      Object.assign(s,{props:[],pattern:null,nextPattern:Infinity});
      Object.assign(s.vox,{support:11,next:Infinity,posing:false});
      Object.assign(s.player,{x:510,vx:0,kick:0,kickQueue:0});
      addProp(s,'mic',{x:558,y:455,vx:-23,owner:'loose'});
    });
    await page.keyboard.press('z');
    await wait(page,()=>document.getElementById('prompt-text').textContent.includes('放送事故'));
    assert.match(await page.locator('#prompt-text').textContent(),/秒.*150%/);
    await shot(page,'outage');
    assert.ok(await page.evaluate(()=>encoreBench.state.vox.cancelNext));
    await context.close();

    const short=await open(browser,{viewport:{width:1024,height:500}},errors);
    await footerFits(short.page);
    await short.page.locator('#start-vox').click();
    await wait(short.page,()=>document.getElementById('vox-order').dataset.signal==='audience');
    await footerFits(short.page);
    await short.context.close();
    const phone=await open(browser,{viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2},errors);
    await footerFits(phone.page);
    await phone.page.locator('#start-vox').tap();
    await wait(phone.page,()=>document.getElementById('vox-order').dataset.signal==='solo');
    assert.ok(await phone.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.equal(await phone.page.locator('#touch button').count(),6);
    await shot(phone.page,'mobile');
    await wait(phone.page,()=>encoreBench.state.lesson.done && encoreBench.state.patternLog.length>0);
    const noInput=await phone.page.evaluate(()=>({seconds:encoreBench.state.lesson.totalSeconds,pattern:encoreBench.state.patternLog[0]}));
    await phone.context.close();
    assert.deepEqual(errors,[]);
    const report={browser:browser.version(),tutorial,outage:true,micCancelsNext:true,mobileWidth:390,shortDesktop:[1024,500],noInput,errors};
    fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(report,null,2)+'\n');
    console.log(report);
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
