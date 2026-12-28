const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.ENCORE_PLAYWRIGHT || 'playwright');

const out = path.join(__dirname,'usability');
const url = new URL('prototype/?seed=42&bench',process.env.ENCORE_BASE_URL || 'http://127.0.0.1:8765/');
const wait = (page, fn, arg) => page.waitForFunction(fn,arg,{timeout:38000});
const shot = (page,name) => page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
const shown = (page,selector) => page.locator(selector).isVisible();
const prompt = page => page.locator('#prompt').textContent();

async function visit(context,errors) {
  const page = await context.newPage();
  page.on('pageerror',error=>errors.push(String(error)));
  page.on('response',response=>{
    if (response.status()>=400 && !response.url().endsWith('favicon.ico')) errors.push(response.url());
  });
  assert.equal((await page.goto(url.href)).status(),200);
  await wait(page,()=>window.encoreBench && document.querySelector('.intro-riva').complete);
  await page.evaluate(()=>Promise.all([...document.images].map(image=>image.decode())));
  return page;
}

async function shootAtChika(page, count) {
  await wait(page,()=>encoreBench.state.player.kick===0 && encoreBench.state.player.kickQueue===0);
  await page.evaluate(async()=>{
    const {addProp}=await import(new URL('sim.mjs',location.href));
    const s=encoreBench.state;
    addProp(s,'knife',{x:s.player.x+42,y:452,vx:-90,owner:'loose'});
  });
  await page.keyboard.press('z');
  try {
    await page.waitForFunction(n=>encoreBench.state.stats.hit===n,count,{timeout:5000});
  } catch (error) {
    const state = await page.evaluate(()=>({
      status:encoreBench.status, stats:encoreBench.state.stats, props:encoreBench.state.props,
      recent:encoreBench.events.slice(-8), at:encoreBench.state.clock,
    }));
    throw new Error('Kick ' + count + ': ' + JSON.stringify(state),{cause:error});
  }
}

async function openPoseLesson(page) {
  // Isolate the pose display after the clean run has already exercised the complete opening.
  await page.evaluate(()=>{
    const s=encoreBench.state;
    Object.assign(s.lesson,{index:3,since:s.time,startedAt:s.clock});
    s.player.x=355;
  });
  await wait(page,()=>!document.getElementById('pose-hold').hidden);
}

(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser = await chromium.launch({executablePath:process.env.ENCORE_CHROME,channel:process.env.ENCORE_CHROME ? undefined : 'chrome',headless:true});
  try {
    const errors=[];
    const desktop=await browser.newContext({viewport:{width:1440,height:900},permissions:['clipboard-read','clipboard-write']});
    const page=await visit(desktop,errors);
    assert.equal(await shown(page,'#hud'),false);
    await shot(page,'desktop-title');
    await page.locator('#start').click();

    await wait(page,()=>encoreBench.state.lesson.index===3);
    assert.equal(await shown(page,'#request'),false);
    assert.equal(await shown(page,'#attack'),false);
    assert.match(await prompt(page),/押しっぱなし/);
    await wait(page,()=>encoreBench.state.lesson.retry);
    const retryHeat=await page.evaluate(()=>encoreBench.state.hype);
    await wait(page,()=>encoreBench.state.lesson.done);
    assert.match(await prompt(page),/あとで光の中/);
    assert.equal(await shown(page,'#guide'),false);
    await wait(page,()=>encoreBench.state.patternLog.length>0);
    const noPose=await page.evaluate(()=>({
      pose:encoreBench.state.lesson.records[3], totalSeconds:encoreBench.state.lesson.totalSeconds,
      attempts:encoreBench.state.stats.poseAttempts??0, after:encoreBench.state.patternLog[0],
    }));
    assert.equal(noPose.attempts,0);
    assert.equal(noPose.pose.outcome,'skipped');
    assert.ok(noPose.pose.seconds<=6.01);

    // Controlled setup lets six consecutive keyboard kicks isolate the guard UI.
    await page.evaluate(()=>{
      const s=encoreBench.state;
      Object.assign(s,{ time:36, clock:36, nextPattern:150, nextRequest:Infinity, pattern:null, props:[], stats:{}, hype:94 });
      Object.assign(s.player,{ x:590, vx:0, kick:0, kickQueue:0, hurt:0, invincible:0 });
    });
    for (let i=1;i<=6;i++) {
      await shootAtChika(page,i);
      if (i===3) {
        assert.match(await prompt(page),/あと2回で見切られる/);
        await shot(page,'desktop-guard-warning');
      }
      if (i===5) assert.match(await prompt(page),/見切られた！ ポーズ・投げ・配達で崩せ/);
    }
    const guard=await page.evaluate(()=>({
      count:encoreBench.state.stats.guardActivations,
      guardScale:encoreBench.events.filter(e=>e.kind==='bossHit').at(-1).guardScale,
    }));
    assert.deepEqual(guard,{count:1,guardScale:.35});
    await shot(page,'desktop-guard-full');
    await page.keyboard.press('Escape');
    await page.locator('#guide').waitFor({state:'visible'});
    await page.keyboard.press('Escape');
    await wait(page,()=>encoreBench.status==='playing');

    await page.evaluate(async()=>{
      const {reward}=await import(new URL('sim.mjs',location.href));
      const s=encoreBench.state;
      s.nextRequest=s.time;
      s.requestIndex=-1;
      window.rewardDelivery=()=>reward(s,'delivery','flower');
    });
    await wait(page,()=>encoreBench.state.request?.id==='flower');
    await page.evaluate(()=>window.rewardDelivery());
    await wait(page,()=>document.getElementById('request').dataset.outcome==='done');
    assert.match(await page.locator('#request').textContent(),/✓ 達成/);
    await page.evaluate(()=>{encoreBench.state.nextRequest=encoreBench.state.time;});
    await wait(page,()=>encoreBench.state.request?.id==='pose');
    await page.evaluate(()=>{encoreBench.state.nextRequest=encoreBench.state.time;});
    await wait(page,()=>document.getElementById('request').dataset.outcome==='missed');
    assert.match(await page.locator('#request').textContent(),/✕ 未達成/);

    await page.evaluate(()=>{encoreBench.state.clock=90;});
    await page.locator('#copy-log').click();
    await wait(page,()=>document.getElementById('copy-status').textContent.includes('コピーしました'));
    const log=await page.evaluate(async()=>JSON.parse(await navigator.clipboard.readText()));
    assert.equal(log.tutorial.steps.length,4);
    assert.deepEqual(log.poses,{attempts:0,successes:0});
    assert.equal(log.guardActivations,1);

    await page.locator('#same').click();
    await openPoseLesson(page);
    await page.keyboard.down('c');
    await wait(page,()=>encoreBench.state.player.pose > .28 && encoreBench.state.player.pose < .76);
    const charge=await page.locator('#pose-key').evaluate(key=>parseFloat(key.style.getPropertyValue('--charge')));
    assert.ok(charge>25 && charge<100);
    await shot(page,'desktop-pose-charge');
    await wait(page,()=>encoreBench.state.stats.pose===1);
    await page.keyboard.up('c');
    await desktop.close();

    const phone=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    const mobile=await visit(phone,errors);
    assert.equal(await shown(mobile,'#hud'),false);
    await shot(mobile,'mobile-title');
    await mobile.locator('#start').tap();
    const cdp=await phone.newCDPSession(mobile);
    await openPoseLesson(mobile);
    assert.match(await prompt(mobile),/ポーズ.*押しっぱなし/s);
    const rect=await mobile.locator('[data-hold=pose]').boundingBox();
    const point={x:rect.x+rect.width/2,y:rect.y+rect.height/2};
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await wait(mobile,()=>encoreBench.state.player.pose > .28 && encoreBench.state.player.pose < .76);
    await shot(mobile,'mobile-pose');
    await wait(mobile,()=>encoreBench.state.stats.pose===1);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await phone.close();
    assert.deepEqual(errors,[]);
    const results={browser:browser.version(),noPose,retryHeat,guard,chargePercent:charge,
      requestOutcomes:['done','missed'],pauseHasGuide:true,clipboard:log,mobilePose:true};
    fs.writeFileSync(path.join(out,'browser-results.json'),JSON.stringify(results,null,2)+'\n');
    console.log(JSON.stringify(results,null,2));
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
