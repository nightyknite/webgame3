const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require(process.env.ENCORE_PLAYWRIGHT || 'playwright');
const target=new URL('prototype/?seed=42&bench',process.env.ENCORE_BASE_URL || 'http://127.0.0.1:8765/');
const folder=path.join(__dirname,'mumu');
const wait=(page,f)=>page.waitForFunction(f,undefined,{timeout:25000});
const nearKnife=()=>encoreBench.state.props.some(p=>p.type==='knife' && p.vx<0 &&
  Math.hypot(p.x-encoreBench.state.player.x,p.y-453)<84);
const nearFlower=()=>encoreBench.state.props.some(p=>p.type==='flower' &&
  Math.hypot(p.x-encoreBench.state.player.x,p.y-453)<70);
const snap=(page,name)=>page.screenshot({path:path.join(folder,name+'.png'),animations:'disabled'});
async function visit(browser,options,errors) {
  const context=await browser.newContext(options);
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push(String(error)));
  page.on('response',response=>{
    if(response.status()>=400 && !response.url().endsWith('favicon.ico')) errors.push(response.status()+' '+response.url());
  });
  assert.equal((await page.goto(target.href)).status(),200);
  await wait(page,()=>window.encoreBench?.status==='intro' &&
    performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.webp')).length>=4);
  return {page,context};
}

(async()=>{
  fs.mkdirSync(folder,{recursive:true});
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    const errors=[];
    const {page,context}=await visit(browser,{viewport:{width:1440,height:900}},errors);
    await snap(page,'selection');
    await page.locator('#start-mumu').click();
    assert.equal(await page.locator('#boss-name').textContent(),'ムム');
    await page.keyboard.down('ArrowRight');
    await wait(page,()=>encoreBench.state.player.x>334);
    await page.keyboard.up('ArrowRight');
    await wait(page,nearKnife);
    await page.keyboard.press('z');
    await wait(page,()=>encoreBench.events.some(e=>e.kind==='bossHit'&&e.mumu&&e.guardScale===.35));
    await snap(page,'shield');
    await wait(page,nearFlower);
    await page.keyboard.press('x');
    await wait(page,()=>encoreBench.state.player.holding);
    await page.keyboard.down('ArrowLeft');
    await page.keyboard.press('x');
    await page.keyboard.up('ArrowLeft');
    await wait(page,()=>encoreBench.events.some(e=>e.kind==='delivery'));
    await wait(page,()=>encoreBench.events.some(e=>e.kind==='mournStart'));
    assert.match(await page.locator('#prompt-text').textContent(),/黙祷中・今だ！.*秒/);
    await snap(page,'mourning');
    await wait(page,nearKnife);
    await page.keyboard.press('z');
    await wait(page,()=>encoreBench.events.some(e=>e.kind==='bossHit'&&e.exposed));
    const tutorial=await page.evaluate(()=>({
      delivery:encoreBench.events.some(e=>e.kind==='delivery'),
      windows:encoreBench.state.mumu.windows,
      silence:encoreBench.state.mumu.silence,
      hit:encoreBench.events.filter(e=>e.kind==='bossHit').map(e=>e.guardScale),
    }));
    await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'対戦相手を選ぶ'}).click();
    await page.locator('#start').click();
    assert.equal(await page.locator('#boss-name').textContent(),'チカ');
    await wait(page,()=>encoreBench.events.some(e=>e.kind==='release'));
    await context.close();

    const mobile=await visit(browser,{viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true},errors);
    await mobile.page.locator('#start-mumu').tap();
    await wait(mobile.page,()=>encoreBench.state.mumu.windows===1);
    assert.match(await mobile.page.locator('#prompt-text').textContent(),/黙祷中・今だ！/);
    assert.equal(await mobile.page.locator('#touch button').count(),6);
    assert.equal(await mobile.page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await snap(mobile.page,'mobile');
    await wait(mobile.page,()=>encoreBench.state.lesson.done && encoreBench.state.patternLog.length>0);
    const skip=await mobile.page.evaluate(()=>({
      seconds:encoreBench.state.lesson.totalSeconds, hp:encoreBench.state.boss.hp,
      firstPattern:encoreBench.state.patternLog[0],
    }));
    await mobile.context.close();
    assert.deepEqual(errors,[]);
    const report={browser:browser.version(),tutorial,noInput:skip,mobileWidth:390,chikaStarted:true,errors};
    fs.writeFileSync(path.join(folder,'browser.json'),JSON.stringify(report,null,2)+'\n');
    console.log(report);
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
