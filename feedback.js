// Short synthesized sound effects. The soundtrack is played separately.
let soundContext
function unlockEffects(){
 try{
  soundContext ||= new AudioContext()
  soundContext.resume().catch(()=>{})
 }catch{}
}
function playEffect(kind,type){
 if(!soundContext||soundContext.state!=='running'||music.muted)return
 const sounds={
  knife:[[690,190,.075,'triangle'],[1850,530,.052,'square']],
  flower:[[240,100,.095,'triangle'],[920,340,.12,'sine']],
  bomb:[[135,40,.16,'triangle'],[310,62,.09,'sawtooth']],
  fuse:[[1100,720,.036,'square']],
  catch:[[410,245,.16,'sine']],
  stab:[[370,115,.065,'triangle']],
  return:[[205,100,.09,'triangle']],
  explode:[[100,30,.25,'sawtooth']]
 }
 const now=soundContext.currentTime
 for(const [start,end,duration,wave] of (sounds[kind==='kick'?type:kind]||[])){
  const osc=soundContext.createOscillator()
  const gain=soundContext.createGain()
  osc.type=wave
  osc.frequency.setValueAtTime(start,now)
  osc.frequency.exponentialRampToValueAtTime(end,now+duration)
  gain.gain.setValueAtTime(.001,now)
  gain.gain.exponentialRampToValueAtTime(kind==='fuse'?.018:.15,now+.006)
  gain.gain.exponentialRampToValueAtTime(.001,now+duration)
  osc.connect(gain).connect(soundContext.destination)
  osc.start(now)
  osc.stop(now+duration)
 }
}
