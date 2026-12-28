export const MUMU = Object.freeze({
  name: 'ムム', silence: 5, shield: .35, exposed: 1.5, decay: 1.12,
  mourning: [6, 6, 4], encoreOpen: 12.8, encoreShield: 3, wreathBreak: 1,
  relief: { delivery: 2, pose: 2, chain: 1, request: 1 },
  offeringInterval: 1.44, sparseInterval: 3.05, regularDamage: 0.44, whiffRecovery: .46,
});
export const MUMU_LESSON = [
  { id:'shield', duration:3.8, maxSeconds:3.8, type:'knife', times:[.82,2.17], flight:.76,
    text:'Zでナイフを返す　盾に当てて確かめよう', touch:'キックでナイフを返し、盾に当てよう' },
  { id:'delivery', duration:5.1, maxSeconds:5.1, type:'flower', times:[1.45,3.13], flight:1.05,
    text:'Xで花束を受け、←＋Xで客席へ　静寂を崩せ', touch:'花束をキャッチ。キックを←にスワイプし、キャッチでもう一度投げる' },
  { id:'mourning', duration:6, maxSeconds:6,
    text:'黙祷中・今だ！　落ちてくる小道具をムムへ返せ', touch:'黙祷中・今だ！　キックを→にスワイプしてムムへ' },
];
const toss = (at,type,flight,lead=0, extra={}) => ({at,type,flight,lead,...extra});
export const MUMU_PATTERNS = [
  { id:'eulogy', phase:[0,1], name:'供花と低い刃', span:2.55, move:0, actions:[toss(.38,'flower',1.15),toss(1.23,'knife',.66,-42)] },
  { id:'vigil', phase:[0,1], name:'高い供花', span:2.52, move:0, actions:[toss(.44,'knife',.74,42),toss(.96,'flower',1.38,-37)] },
  { id:'wreath', phase:[0,1,2], name:'花輪の列', span:2.56, move:-26, actions:[toss(.49,'flower',.91,21),toss(1.17,'wreath',1)] },
  { id:'procession', phase:[1,2], name:'弔いの列', span:2.43, move:57, actions:[toss(.42,'wreath',1),toss(.91,'flower',.97,-14,{crowd:true}),toss(1.38,'bomb',.94,55)] },
  { id:'censer', phase:[1,2], name:'供花と火種', span:2.38, move:-60, actions:[toss(.45,'bomb',.96,-45),toss(.8,'flower',1.02,22,{crowd:true}),toss(1.32,'wreath',1)] },
  { id:'last-rites', phase:[2], name:'落刃と黒い棺', span:2.8, move:64, blade:{at:2.04,width:130}, actions:[toss(.46,'wreath',1),toss(.85,'flower',1,-30,{crowd:true}),toss(1.36,'knife',.54,42)] },
];
export const mournRemaining = s => s.mumu ? Math.max(0,s.mumu.until-s.clock) : 0;
