export const VOX = Object.freeze({
  name:'ヴォックス', initialSupport:51, resetSupport:44,
  genuineHeat:18, genuineDamage:6, falseHeat:5, falseFollowSupport:21,
  reverseDamage:34, trustedReverse:19, unsupportedReverse:8, lessonReverse:38, reverseRealDamage:8, reversePenalty:38,
  reverseSupport:34, realReverseSupport:17, missSupport:8,
  micSupport:17, micHeat:13, blackout:4.2, exposed:1.5, instructionSeconds:8,
  interval:[12,12,10.5], normalDamage:0.043, preciseDamage:0.11, encoreDamage:4.6,
  openedAt:19.8, micFirst:42, micInterval:26, micFlight:1.23, earlyDamage:.15,
});
export const VOX_COMMANDS = [
  { id:'flower', label:'花束を客席へ' },
  { id:'pose', label:'光の中でポーズ' },
  { id:'hit', label:'小道具をヴォックスへ' },
  { id:'chain', label:'連鎖を決めろ' },
];
export const VOX_LESSON = [
  { id:'follow', duration:7.1, maxSeconds:7.1, type:'flower', flight:1.02, times:[1.45,3.95], command:'flower', truth:true,
    text:'歓声がしたら従う。花束をXで受け、←＋Xで客席へ', touch:'歓声がしたら従う。花束を受け、狙いを←にして投げる' },
  { id:'reverse', duration:7.8, maxSeconds:7.8, type:'knife', flight:.92, times:[1.6,4.2], command:'pose', truth:false,
    text:'客席が静かなら逆らう。Zで小道具をヴォックスへ', touch:'客席が静かなら逆らう。キックを→にしてヴォックスへ' },
];
const toss=(at,type,flight,lead=0,extra={})=>({at,type,flight,lead,...extra});
export const VOX_PATTERNS = [
  { id:'crossfade', name:'両袖の交差投げ', phase:[0,1,2], span:2.56, move:28,
    actions:[toss(.48,'knife',.73,-38),toss(1.04,'flower',1.12,25,{crowd:true}),toss(1.53,'knife',.75,60,{crowd:true})] },
  { id:'call-response', name:'花束と返しの刃', phase:[0,1,2], span:2.62, move:-36,
    actions:[toss(.48,'flower',1.16),toss(.95,'knife',.77,-68,{crowd:true}),toss(1.58,'knife',.76,54)] },
  { id:'stage-left', name:'左袖からの連投', phase:[0,1], span:2.48, move:48,
    actions:[toss(.45,'flower',.99,28,{crowd:true}),toss(1.03,'knife',.64,-42),toss(1.46,'knife',.71,46,{crowd:true})] },
  { id:'bomb-mix', name:'クロス・ボム', phase:[1,2], span:2.58, move:-67,
    actions:[toss(.43,'knife',.64,-46,{crowd:true}),toss(.83,'bomb',1.0,43),toss(1.47,'flower',.93,22)] },
  { id:'encore-pose', name:'独占スポットライト', phase:[2], span:3.0, move:52,
    pose:{at:1.22,length:1.55},
    actions:[toss(.43,'knife',.67,-28),toss(.88,'flower',.86,20,{crowd:true})] },
  { id:'final-cut', name:'落刃キュー', phase:[2], span:2.95, move:-60, blade:{at:1.98,width:128},
    actions:[toss(.49,'bomb',.96,50),toss(1.13,'knife',.55,22,{crowd:true})] },
];
export const outageRemaining = s => s.vox ? Math.max(0,s.vox.outageUntil-s.clock) : 0;
export const voxVulnerable = s => Boolean(outageRemaining(s) || s.vox?.posing);
