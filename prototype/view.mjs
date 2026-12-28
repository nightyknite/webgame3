import { outageRemaining } from './vox.mjs';
import { MUMU, mournRemaining } from './mumu.mjs';
import { FIELD as F, PROPS } from './data.mjs';
import { GUARD_LIMIT, isGuarding, poseCharge, aimMode, inLight, kickCandidate, launchVector, spotlights } from './sim.mjs';

const { width: W, height: H, floor: FLOOR } = F;
const PAPER = '#fff0d8';
const ACID = '#eeff55';
const PROP_SCALE = 1.22;
const RIVA_SCALE = 1.2;
const asset = name => {
  const img = new Image();
  img.src = new URL('./assets/' + name + '.webp', import.meta.url);
  return img;
};
const polygon = (g, points, fill, stroke, width = 2) => {
  g.beginPath();
  g.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) g.lineTo(x, y);
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(); }
};
function ellipse(g, x, y, rx, ry, fill, stroke) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.stroke(); }
}
function text(g, value, x, y, size, color = PAPER, align = 'center', italic = false) {
  g.fillStyle = color;
  g.font = (italic ? 'italic ' : '') + '900 ' + size + 'px system-ui, sans-serif';
  g.textAlign = align;
  g.fillText(value, x, y);
}
const star = (g, x, y, size, color) => polygon(g, [[x, y-size], [x+size*.18,y-size*.19],
  [x+size,y], [x+size*.18,y+size*.19], [x,y+size], [x-size*.18,y+size*.19], [x-size,y], [x-size*.18,y-size*.19]], color);

function backdrop() {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  const wall = g.createRadialGradient(570, 242, 35, 565, 250, 650);
  wall.addColorStop(0, '#784052');
  wall.addColorStop(.53, '#472639');
  wall.addColorStop(1, '#1e1428');
  g.fillStyle = wall;
  g.fillRect(0, 0, W, H);
  for (let y = 21; y < 422; y += 9) {
    for (let x = 4; x < W; x += 10) {
      ellipse(g, x + (y % 2) * 4, y, 1 + ((x * 3 + y) % 4) * .27, 1.2, '#210f2650');
    }
  }
  g.strokeStyle = '#d3927e32';
  g.lineWidth = 2;
  for (const x of [163, 344, 592, 820, 999]) {
    g.beginPath(); g.moveTo(x, 411); g.lineTo(x, 247);
    g.bezierCurveTo(x, 70, x - 187, 75, x - 187, 254);
    g.lineTo(x - 187, 411); g.stroke();
  }
  for (let row = 0; row < 3; row++) {
    g.fillStyle = ['#ac57512b', '#e4a18130', '#4f132f8a'][row];
    g.fillRect(0, 359 + row * 24, W, row === 2 ? 16 : 4);
  }
  for (let i = 0; i < 17; i++) {
    const x = i * 71 + 6;
    g.fillStyle = '#261426';
    g.fillRect(x, 361, 5, 33);
    ellipse(g, x + 2, 360, 5, 4, '#a15d62');
  }

  // Proscenium curtains and fringe.
  for (const side of [1, -1]) {
    g.save();
    g.translate(side > 0 ? 0 : W, 0);
    g.scale(side, 1);
    polygon(g, [[0,0],[145,0],[129,117],[94,204],[73,319],[88,421],[0,464]], '#701e39', '#190d1e', 6);
    for (let i = 0; i < 7; i++) {
      const x = i * 20;
      const fold = g.createLinearGradient(x, 0, x + 24, 0);
      fold.addColorStop(0, '#d44256'); fold.addColorStop(1, '#4f142f');
      polygon(g, [[x,0],[x+22,0],[x*.47+25,284],[x*.53+21,414],[x*.46,426],[x*.47+4,281]], fold);
    }
    polygon(g, [[0,237],[91,209],[89,220],[0,258]], '#d59269');
    star(g, 39, 233, 11, PAPER);
    g.restore();
  }
  for (let i = 0; i < 9; i++) {
    const x = i * 145;
    g.beginPath(); g.moveTo(x - 66, 0); g.quadraticCurveTo(x + 55, 95, x + 169, 0); g.closePath();
    g.fillStyle = '#901f3d'; g.strokeStyle = '#54243d'; g.lineWidth = 4; g.fill(); g.stroke();
  }
  g.fillStyle = '#2d1a2d';
  g.fillRect(0, 409, W, 140);
  const floor = g.createLinearGradient(0, 414, 0, 565);
  floor.addColorStop(0, '#503044'); floor.addColorStop(1, '#231725');
  polygon(g, [[0,416],[W,416],[W,565],[0,565]], floor);
  for (let i = -9; i <= 9; i++) {
    g.beginPath(); g.moveTo(560 + i * 61, 416); g.lineTo(560 + i * 136, 564);
    g.strokeStyle = '#de8a7d28'; g.lineWidth = 2; g.stroke();
  }
  for (const y of [440, 474, 517, 555]) {
    g.fillStyle = '#d58b7929'; g.fillRect(0, y, W, 2);
  }
  polygon(g, [[0,536],[1120,536],[1120,578],[0,578]], '#a32e48', '#1b1120', 5);
  for (let i = 0; i < 28; i++) ellipse(g, 18 + i * 41, 550, 4, 4, '#ffc981b0');
  return canvas;
}

function propShape(g, type, x, y, angle = 0, scale = 1, hot = false) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.scale(scale, scale);
  if (type === 'mic') {
    polygon(g,[[-22,-7],[-5,-8],[12,-6],[16,4],[-19,8]],'#4d3c54','#fff1b9',2.5);
    ellipse(g,14,-1,14,12,'#d3bd94','#352639');
    for(const y of [-7,-2,3,8]) {
      g.fillStyle='#63536d';g.fillRect(6,y,17,2);
    }
    ellipse(g,-13,0,2.3,2.3,'#fff276');
  } else if (type === 'wreath') {
    ellipse(g,0,0,24,24,null,'#242322');
    g.lineWidth=13; ellipse(g,0,0,19,19,null,'#344b35');
    for (let i=0;i<12;i++) {
      const a=i*Math.PI/6;
      const cx=20*Math.cos(a), cy=20*Math.sin(a);
      ellipse(g,cx,cy,7,5,i%2 ? '#b2df7a' : '#48694c');
      if (i%3===0) ellipse(g,cx,cy,4,4,'#f3c3e9','#5e4663');
    }
    polygon(g,[[-5,-18],[-17,-30],[0,-25],[12,-29],[6,-17],[9,-9],[-4,-13]],'#f3d884','#593752',2);
  } else if (type === 'knife') {
    polygon(g, [[-28,-7],[-12,-7],[-10,-12],[-5,-11],[-2,-7],[29,-7],[23,2],[11,8],[-5,8],[-8,13],[-13,11],[-14,7],[-28,7]],
      '#24141e', '#fff1c2', 2.8);
    polygon(g, [[-8,-6],[28,-6],[22,1],[9,7],[-8,6]], '#fff5e0');
    polygon(g, [[-8,-3],[24,-3],[16,1],[-8,2]], '#fff6df');
    g.fillStyle = '#d64759'; g.fillRect(-27,-4,14,8);
    g.fillStyle = '#f9c683'; g.fillRect(-12,-10,4,20);
  } else if (type === 'flower') {
    polygon(g, [[-24,-13],[-8,-24],[11,-22],[24,-10],[7,14],[3,27],[-5,24],[-7,13]], '#b67a9b', '#241226', 3);
    polygon(g, [[-24,-13],[-10,-14],[4,14],[-5,24]], '#f6c6a1');
    polygon(g, [[12,-19],[24,-10],[6,16],[-6,14]], '#ffdec0');
    for (const [cx, cy, c] of [[-13,-12,'#f34f89'],[2,-16,'#fb81b1'],[12,-8,'#e34173'],[-3,-5,'#ffb0c8']]) {
      for (let i = 0; i < 5; i++) ellipse(g, cx + Math.cos(i * 1.257) * 4, cy + Math.sin(i * 1.257) * 4, 5, 5, c);
      ellipse(g,cx,cy,2.5,2.5,'#ffea66');
    }
    polygon(g, [[-10,12],[8,17],[7,22],[-10,17]], '#bd2957');
  } else if (type === 'bomb') {
    ellipse(g, 0, 2, 17, 17, '#272032', '#100c14');
    ellipse(g, -6, -3, 8, 8, '#584459');
    polygon(g, [[-7,-12],[-3,-21],[8,-20],[12,-13]], '#bc7b58', '#211223');
    g.beginPath(); g.moveTo(2,-20); g.quadraticCurveTo(7,-35,17,-26);
    g.strokeStyle='#e3ac72'; g.lineWidth=3; g.stroke();
    star(g,18,-26,hot ? 10 : 6, hot ? '#ffff8a' : '#f87558');
  }
  g.restore();
}

function rig(g, s, reduced) {
  const x = 592;
  const shadow = g.createLinearGradient(x - 80, 0, x + 80, 0);
  shadow.addColorStop(0,'#1b10204b'); shadow.addColorStop(.5,'#27122014'); shadow.addColorStop(1,'#1b10204b');
  g.fillStyle = shadow; g.fillRect(x - 80,105,160,369);
  for (const offset of [-87, 62]) {
    polygon(g, [[x+offset,89],[x+offset+24,89],[x+offset+24,478],[x+offset,478]], '#8e514e','#271728',5);
    g.fillStyle = '#c78066'; g.fillRect(x+offset+5,101,4,356);
    for (const y of [135, 310, 441]) ellipse(g, x + offset + 13, y, 4, 4, '#e6b18a', '#3b2132');
  }
  polygon(g, [[x-107,92],[x-95,67],[x+95,67],[x+107,92],[x+97,108],[x-97,108]], '#9d584f','#30192b',5);
  polygon(g, [[x-97,477],[x+97,477],[x+109,495],[x-110,495]], '#a26955','#2d1929',4);
  const z = s.blade;
  const progress = z?.hit ? Math.min(1, (s.time-z.at)/.07 + .45) : 0;
  const top = 124 + progress * 294;
  g.strokeStyle = '#ecac83'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(x, 104); g.lineTo(x,top+8); g.stroke();
  const steel = g.createLinearGradient(x-65,top,x+55,top+83);
  steel.addColorStop(0,'#f8f6fd'); steel.addColorStop(.36,'#a8a1ba');
  steel.addColorStop(.63,'#685f7a'); steel.addColorStop(1,'#bbc8df');
  polygon(g, [[x-69,top+7],[x-30,top+7],[x-20,top],[x+20,top],[x+31,top+7],
    [x+69,top+7],[x+68,top+76],[x+55,top+91],[x-59,top+40],[x-69,top+29]],steel,'#251727',4);
  polygon(g, [[x-62,top+27],[x+65,top+79],[x+55,top+89],[x-59,top+39]], '#fff1c8','#302331',1);
  polygon(g, [[x-43,top+13],[x-22,top+13],[x+44,top+62],[x+27,top+56]],'#fff9ee66');
  for (const offset of [-48, 0, 48]) ellipse(g,x+offset,top+17,3.8,3.8,'#4d4059','#ede7ef');
  star(g,x+53,top+73,9,PAPER);
  if (z) {
    const left = z.x - z.width / 2;
    const flicker = reduced ? .69 : .60 + .21 * Math.sin(s.time * (z.hit ? 28 : 15));
    g.globalAlpha = flicker;
    ellipse(g, z.x, FLOOR + 1, z.width / 2, 18, '#f3335e', '#ff957d');
    for (let i = 8; i < z.width - 10; i += 15) {
      polygon(g, [[left+i,FLOOR-4],[left+i+7,FLOOR-4],[left+i-1,FLOOR+6],[left+i-8,FLOOR+6]], '#ffcf8a');
    }
    text(g, z.hit ? '落刃' : '落刃予告', z.x, FLOOR - 22, 20, '#ffd6aa');
    g.globalAlpha = 1;
  }
}

function targetDais(g, boss, label) {
  polygon(g, [[756,470],[796,449],[1017,449],[1050,470],[1050,503],[756,503]], '#331b2c','#1d1222',5);
  polygon(g, [[756,470],[796,449],[1017,449],[1050,470]], '#b57968','#1d1222',3);
  g.fillStyle = '#842a43'; g.fillRect(760,473,286,23);
  for (const x of [776, 793, 1011, 1028]) ellipse(g,x,485,4,5,'#ffc785');
  text(g, label, 904,492,17,'#ffe2ba','center',true);
  ellipse(g, boss.x, 464, 49, 7, '#20111d81');
}

function actor(g, img, height, x = 0, y = 0) {
  if (!img.naturalWidth) return false;
  const w = height * img.naturalWidth / img.naturalHeight;
  g.drawImage(img,x-w/2,y-height,w,height);
  return true;
}

function chika(g, s, img, aspect, reduced, playing) {
  const b = s.boss;
  const wind = b.tell?.progress ?? 0;
  const release = b.release / .23;
  const hurt = b.hurt / .37;
  g.save();
  g.translate(b.x + hurt * 19, 464 - Math.abs(Math.sin(s.time * 12)) * (b.x === b.goal ? 1.8 : 7));
  g.scale(aspect,1);
  g.rotate(wind * .10 + hurt * .24 - release * .10);
  if (!actor(g, img, 244)) polygon(g, [[-45,0],[-38,-166],[-32,-211],[32,-211],[43,-161],[53,0]], '#241625', '#e8acc9');
  if (b.tell || b.release) {
    const handX = b.release ? -78 - release * 17 : -37 - wind * 18;
    const handY = b.release ? -151 + release * 5 : -142 - wind * 56;
    // Draw a separate sleeve, cuff and glove over the cutout so the throwing arm has a clear silhouette.
    polygon(g,[[-22,-162],[-36,-147],[handX+6,handY+13],[handX-3,handY+5],
      [handX+6,handY-12],[-33,-171]],'#211420','#d46077',3);
    polygon(g,[[handX+3,handY-11],[handX+13,handY-8],[handX+6,handY+11],[handX-2,handY+8]],PAPER,'#322136');
    ellipse(g,handX-3,handY-2,13,10,'#e84ad3','#372038');
    if (b.tell && b.tell.type !== 'fake') {
      const color = PROPS[b.tell.type].color;
      ellipse(g,handX-16,handY-20,33,27,'#1d102287',color);
      propShape(g,b.tell.type,handX-16,handY-20,-.24-wind*.6,1.44);
    }
    if (b.release) {
      const tip = handX-18;
      star(g,tip,handY,reduced ? 21 : 19 + release*20,PAPER);
      for (let i = 0; i < 3; i++) {
        const y = handY - 19 + i*18;
        polygon(g,[[tip-12,y],[tip-61-release*25,y-6],[tip-23,y+3]],i === 1 ? '#fff5c0' : '#ed8a9c');
      }
    }
  }
  g.restore();
  if (isGuarding(s)) {
    polygon(g,[[b.x-68,274],[b.x-48,260],[b.x-25,263],[b.x-27,287],[b.x-45,308],[b.x-64,295]],'#d69cdb53','#ffd2fa',3);
  }
  if (playing) guardMeter(g,b.x,204,b.guard);
  if (b.tell) {
    const color = PROPS[b.tell.type]?.color ?? '#b69fae';
    const y = s.blade ? 166 : 164;
    star(g,b.x,y-5,8+wind*7,color);
    text(g,b.tell.type === 'fake' ? '…' : b.tell.high ? '頭上狙い' : '!',b.x+23,y,25,color);
  }
}

function coffin(g,x,y,angle) {
  g.save(); g.translate(x,y); g.rotate(angle);
  const shape=[[-31,-71],[30,-71],[43,-42],[32,48],[18,70],[-22,70],[-35,46],[-43,-40]];
  polygon(g,shape,'#493053','#e8c989',5);
  polygon(g,[[-25,-62],[25,-62],[34,-36],[25,43],[15,61],[-17,61],[-29,42],[-35,-36]],
    '#644472','#24192e',3);
  polygon(g,[[-25,-59],[-12,-61],[-8,56],[-17,61],[-28,41]],'#97719b77');
  for (const y of [-47,35]) {
    g.fillStyle='#30243b'; g.fillRect(-36,y,72,11);
    for (const x of [-26,26]) ellipse(g,x,y+5,3,3,'#edda97');
  }
  polygon(g,[[0,-32],[19,-9],[0,20],[-19,-9]],'#a8798a','#e5ca90',3);
  star(g,0,-8,10,'#f1d998');
  g.restore();
}

function mumuActor(g,s,img,aspect,playing,x=s.boss.x,scale=1) {
  const remaining=mournRemaining(s);
  const moving=Math.abs(s.boss.x-s.boss.goal)>1;
  g.save(); g.translate(x,464+(remaining?8:0)-(moving?Math.abs(Math.sin(s.time*12))*5:0));
  g.scale(aspect*scale,scale);
  if (remaining) {
    g.rotate(-.19); g.scale(1,.86);
  }
  actor(g,img,249);
  g.restore();
  if (playing) {
    if (remaining) coffin(g,x-81,451,-1.43);
    else coffin(g,x-54,389,-.14+(s.boss.tell?.progress??0)*.16);
    if (!remaining && s.boss.tell) {
      const color=PROPS[s.boss.tell.type].color;
      const sx=s.boss.tell.crowd ? 92 : x+32;
      propShape(g,s.boss.tell.type,sx,246,-.16,1.10);
      star(g,sx-25,254,9,color);
    }
    if (s.boss.release && !remaining) star(g,x-103,337,16,'#ffedd0');

    const y=183;
    g.fillStyle='#21192eea';g.fillRect(x-89,y-25,178,50);
    g.strokeStyle=remaining?'#ffe297':'#b98fd0';g.lineWidth=2;g.strokeRect(x-89,y-25,178,50);
    const label=remaining ? '黙祷　'+(Math.ceil(remaining*10)/10).toFixed(1)+'秒' : '静寂　'+s.mumu.silence+' / '+MUMU.silence;
    text(g,label,x,y-4,20,remaining?'#fff0b9':'#f0d3fe');
    for(let i=0;i<MUMU.silence;i++){
      const left=x-74+i*30;
      polygon(g,[[left+3,y+5],[left+27,y+5],[left+24,y+16],[left,y+16]],
        i<s.mumu.silence?'#dfb0f5':'#493750','#b48cbd',1);
    }
  }
}

function voxActor(g,s,img,aspect,playing,x=s.boss.x,scale=1) {
  const v=s.vox;
  const c=v?.command;
  const cue=c && !c.outcome;
  const down=outageRemaining(s);
  const panic=playing && v.support<35;
  const pulse=cue ? Math.max(0,1-(s.clock-c.issued)/1.4) : 0;
  const wobble=panic ? Math.sin(s.time*17)*.035 : 0;
  g.save();
  g.translate(x,464+(down ? 9:0));
  g.scale(aspect*scale,scale);
  g.rotate((down ? .19 : v?.posing ? -.16 : cue ? -.065 : 0)+wobble);
  if (down) g.scale(1,.89);
  actor(g,img,247);
  if (playing && !down && (cue || v.posing)) {
    const handX=-47-pulse*16, handY=-146-pulse*22;
    polygon(g,[[-18,-129],[-32,-119],[handX-7,handY+11],[handX+2,handY-5]],'#d34543','#4d2236',3);
    propShape(g,'mic',handX-5,handY-10,-.75,1.15);
    for(let i=0;i<3;i++) {
      const tip=handX-21-i*7-pulse*12;
      const y=handY-21+i*14;
      polygon(g,[[tip+13,y],[tip-28-pulse*8,y-11],[tip,y+4]],cue&&!c.truth?'#ffb090':'#ffe7a1');
    }
  }
  g.restore();
  if (!playing) return;

  const y=181;
  g.fillStyle='#241825ed';g.fillRect(x-85,y-26,170,51);
  g.strokeStyle=down?'#fe873a':panic?'#ffd783':'#e5a5b3';g.lineWidth=2;g.strokeRect(x-85,y-26,170,51);
  const label=down ? '放送事故 '+(Math.ceil(down*10)/10).toFixed(1)+'秒' : '支持 '+Math.ceil(v.support)+'%';
  text(g,label,x,y-4,21,down?'#fff2b5':'#ffe1d0');
  g.fillStyle='#50364c';g.fillRect(x-70,y+6,140,10);
  g.fillStyle=panic?'#ffc978':'#ff9eaa';g.fillRect(x-70,y+6,140*v.support/100,10);
  if (panic && !down) {
    polygon(g,[[x+53,205],[x+59,220],[x+49,222]],'#ffe2ab');
    star(g,x+74,214,8,'#ffaf9f');
  }
  if (!cue && !down && s.boss.tell) {
    const from=s.boss.tell.crowd ? 109 : x-49;
    propShape(g,s.boss.tell.type,from,252,-.45,1.05);
  }
}

function guardMeter(g, x, y, guard) {
  g.fillStyle = '#201226ee';
  g.fillRect(x-73,y-24,146,48);
  const full = guard === GUARD_LIMIT;
  const remaining = GUARD_LIMIT - guard;
  const warning = remaining <= 2;
  const accent = full ? '#ffe179' : warning ? '#ffae79' : '#ffd2ee';
  g.strokeStyle = warning ? accent : '#a26d90';
  g.lineWidth = warning ? 2.5 : 1;
  g.strokeRect(x-73,y-24,146,48);
  text(g,full ? '見切り中　返球35%' : '見切りまで あと' + remaining,x,y-5,18,accent);
  for (let i = 0; i < GUARD_LIMIT; i++) {
    const left = x-61+i*25;
    polygon(g,[[left+3,y+3],[left+21,y+3],[left+18,y+14],[left,y+14]],
      i < guard ? (warning ? accent : '#ff8cce') : '#573551','#a26991',1);
  }
}

function riva(g, s, assets, aspect) {
  const p = s.player;
  const running = Math.abs(p.vx) > 30 && !p.posing;
  const stride = Math.sin(s.time * (p.dash ? 27 : 21));
  ellipse(g, p.x, FLOOR + 1, p.dash ? 56 : 37, 8, '#1b102090');
  if (p.dash) {
    for (let i = 3; i > 0; i--) {
      g.globalAlpha = .12;
      g.save(); g.translate(p.x - p.face * 27 * i,FLOOR); g.scale(-p.face*RIVA_SCALE*aspect,RIVA_SCALE);
      actor(g, assets.riva, 135); g.restore();
    }
    g.globalAlpha = 1;
  }
  g.save();
  g.translate(p.x,FLOOR - (running ? 4 + Math.abs(stride) * 4 : 0));
  g.scale(-p.face*RIVA_SCALE*aspect,RIVA_SCALE);
  if (p.hurt) {
    g.rotate(-.25);
    g.scale(1.16,.80);
    actor(g, assets.riva, 150, 3, -1);
    star(g,-27,-124,9,'#ff6c71'); star(g,29,-115,7,PAPER);
  } else if (p.kick) {
    g.rotate(.04);
    actor(g, assets.kick, 150, -18, -1);
  } else if (p.posing) {
    g.rotate(-.15 - .10 * poseCharge(s));
    g.scale(.89,1.04);
    actor(g, assets.riva, 150, 0, -5);
    star(g, -49,-103,11,ACID); star(g,44,-145,13,PAPER);
  } else if (p.holding || p.receive) {
    g.rotate(.15);
    g.scale(1,.87);
    actor(g, assets.riva, 151, 0, 0);
    if (p.holding) propShape(g,'flower',-36,-77,-.45,.98);
  } else if (running && assets.riva.naturalWidth) {
    const img = assets.riva;
    const w = 150 * img.naturalWidth / img.naturalHeight;
    const split = Math.round(img.naturalHeight * .64);
    const leg = 150 * split / img.naturalHeight;
    g.save(); g.rotate(.14 + .08 * stride);
    g.drawImage(img,0,0,img.naturalWidth,split,-w/2,-150,w,leg);
    g.restore();
    g.save(); g.translate(stride * 10,-(150-leg)); g.rotate(stride * .16);
    g.drawImage(img,0,split,img.naturalWidth,img.naturalHeight-split,-w/2,0,w,150-leg);
    g.restore();
  } else if (!actor(g,assets.riva,150)) {
    ellipse(g,0,-90,30,28,'#f64c55'); ellipse(g,0,-46,25,32,ACID);
  }
  g.restore();
  if (p.posing && inLight(s)) {
    g.fillStyle = '#1c1122'; g.fillRect(p.x-29,FLOOR-200,58,5);
    g.fillStyle = ACID; g.fillRect(p.x-29,FLOOR-200,58 * poseCharge(s),5);
  }
}

function audience(g, s, reduced) {
  const charge = poseCharge(s);
  const voxOrder=s.vox?.command;
  const signal=voxOrder && !voxOrder.outcome && s.clock-voxOrder.issued<2.1;
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < (row ? 18 : 24); i++) {
      const x = i * (row ? 68 : 49) + (row ? 4 : -18);
      const near = Math.abs(x-s.player.x);
      const excitement = near < 290 ? charge * (1-near/290) : 0;
      const idle = s.hype > 72 ? 21 : s.hype > 30 ? 5 : 2;
      const response=signal ? (voxOrder.truth ? 28 : -idle*.78) : 0;
      const amplitude = reduced ? 2 : idle*(s.mumu && !mournRemaining(s) ? .58 : 1) + excitement*25 + response;
      const lift = Math.max(0, Math.sin(s.time * (s.hype > 72 ? 9 : 3) + i * 1.813 + row)) * amplitude;
      const size = ((i * 37) % 12) + (row ? 16 : 11);
      const y = (row ? 600 : 573) - lift - ((i * 11) % 13);
      const tint = row ? '#130f1b' : '#251527';
      ellipse(g,x,y,size,size*1.03,tint,row ? '#361c36' : '#54283d');
      ellipse(g,x,y+49,size*1.92,52,tint);
      if ((i + row) % 3 === 0 || s.hype > 72 || excitement > .35 || signal && voxOrder.truth) {
        g.strokeStyle = tint;
        g.lineWidth = row ? 10 : 8;
        g.lineCap = 'round';
        g.beginPath(); g.moveTo(x+size*.7,y+30);
        g.lineTo(x+size*1.4,y+13);
        g.lineTo(x+size*(s.hype < 30 ? 1.9 : 1.45),y-(s.hype > 72 ? 25 : 8));
        g.stroke();
        if (signal && voxOrder.truth && !row && i%4===1) star(g,x+size,y-36,7,'#fff28c');
        if (excitement > .35 && !row) star(g,x+size*1.55,y-16,5+excitement*5,'#ffd766');
      }
    }
  }
}

const LABELS = { hit: 'チカに命中', delivery: '観客へ配達', chain: '連鎖', catch: 'キャッチ', throw: 'キャッチ投げ',
  pose: '決めポーズ', dodge: 'ギリギリ回避', perfect: 'PERFECT', rig: '落刃コンボ', encore: 'ENCORE!', bored: '観客が飽きてきた', hurt: '被弾' };
const bursts = new Set(['voxOrder','voxDecision','voxOutage','voxMic','silenceBreak','offering','mournStart','kick','bossHit','sweep','explode','blade','perfect','delivery','chain','pose','encore','hurt','dodge','catch','fuse']);

export function createView(canvas) {
  const g = canvas.getContext('2d', { alpha: false });
  const background = backdrop();
  const assets = { riva: asset('riva'), kick: asset('riva-kick'), chika: asset('chika'), mumu:asset('mumu'), vox:asset('vox') };
  const particles = [];
  const captions = [];
  let shake = 0;
  let banner = 0;
  let elapsed = 0;

  function notify(e, reduced) {
    const reducedHit = e.kind === 'bossHit' && e.guardScale < 1;
    const label = e.kind==='voxDecision' && e.action==='reverse' ? (e.truth ? '逆転・熱狂↓' : '逆転！')
      : e.kind==='bossHit' && e.vox && e.guardScale>1 ? '好機・返球150%  −'+e.amount.toFixed(1)+'pt'
      : e.kind==='hit' && e.vox ? (e.guardScale>1 ? null : 'ヴォックスに命中')
      : e.kind==='voxMicHit' ? 'マイク直撃・次の指示中止'
      : e.kind==='voxAudienceMic' ? '観客が実況を奪った！'
      : e.kind === 'silenceBreak' ? '静寂 −'+e.amount
      : e.kind==='bossHit' && e.mumu && e.exposed ? '好機・返球150%  −'+e.amount.toFixed(1)+'pt'
      : reducedHit ? (e.mumu ? '盾・返球' : '見切り・返球') + Math.round(e.guardScale*100) + '%  −' + e.amount.toFixed(1) + 'pt'
      : e.kind === 'hit' && e.guardScale < 1 ? null : LABELS[e.kind];
    if (label) {
      const bossCaption = reducedHit || e.kind==='bossHit' && e.vox || e.exposed || e.kind === 'hit' || e.kind === 'throw';
      if (bossCaption) {
        const previous = captions.findIndex(caption=>caption.bossCaption);
        if (previous!==-1) captions.splice(previous,1);
      }
      const x = Math.max(105, Math.min(995,e.x ?? 560));
      captions.push({ text: label, bossCaption, x, y: (e.y ?? 290) - (e.kind === 'perfect' ? 89 : 39),
        color: reducedHit ? '#ffd870' : e.kind === 'hurt' || e.kind === 'bored' ? '#ff8d9f' : ACID, age: 0, large: ['perfect','encore','chain'].includes(e.kind) });
      if (captions.length > 10) captions.shift();
    }
    if (e.kind === 'encore') banner = .85;
    if (e.kind === 'kick') shake = Math.max(shake, PROPS[e.type].shake + (e.perfect ? 4 : 0));
    if (e.kind === 'explode' || e.kind === 'blade' || e.kind === 'hurt') shake = 10;
    if (!bursts.has(e.kind)) return;
    const count = e.kind === 'fuse' ? 3 : reduced ? 9 : ['explode','encore','perfect'].includes(e.kind) ? 30 : 15;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * (e.kind === 'explode' ? 430 : 220);
      particles.push({ x:e.x ?? 560,y:e.y ?? 330,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-18,
        life:.17+Math.random()*.42, angle, color:PROPS[e.type]?.color ?? ACID, type:e.type });
    }
    if (particles.length > 280) particles.splice(0,particles.length-280);
  }

  function frame(s, input, dt, reduced) {
    elapsed += dt;
    shake = Math.max(0,shake-dt*52);
    banner = Math.max(0,banner-dt);
    const rect = canvas.getBoundingClientRect();
    const density = Math.min(2,devicePixelRatio || 1);
    const w = Math.max(1,Math.round(rect.width*density));
    const h = Math.max(1,Math.round(rect.height*density));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    g.setTransform(w/W,0,0,h/H,0,0);
    g.drawImage(background,0,0);
    if (s.vox) {
      const down=outageRemaining(s);
      g.fillStyle=down?'#4f26404b':'#58363928';g.fillRect(0,0,W,H);
      if (down || s.vox.posing) {
        const x=s.boss.x, light=g.createLinearGradient(x,50,x,460);
        light.addColorStop(0,'#ffe78f10');light.addColorStop(1,down?'#ff986884':'#ffed9873');
        polygon(g,[[x-25,50],[x+19,50],[x+135,470],[x-130,470]],light);
        ellipse(g,x,464,128,17,'#ffec8a33',down?'#ffb175':'#ffdd79');
      }
    }
    if (s.mumu) {
      g.fillStyle='#322f6043';g.fillRect(0,0,W,H);
      if (mournRemaining(s)>0) {
        const x=s.boss.x;
        const glow=g.createLinearGradient(x,70,x,465);
        glow.addColorStop(0,'#fff0bd08');glow.addColorStop(1,'#ffe3a964');
        polygon(g,[[x-75,69],[x-148,469],[x+123,469],[x-25,69]],glow);
        ellipse(g,x-12,466,123,19,'#ffe7ac39','#ffe1a3');
      }
    }
    g.save();
    if (!reduced && shake) g.translate(Math.sin(elapsed*119)*shake,Math.cos(elapsed*106)*shake*.54);
    const pose = poseCharge(s);
    for (const light of spotlights(s)) {
      const charge = Math.abs(light.x-s.player.x) < light.radius ? pose : 0;
      const ray = g.createLinearGradient(light.x,65,light.x,FLOOR);
      ray.addColorStop(0,'#ffe9a900');
      ray.addColorStop(1,'rgba(255,221,139,' + (.13+charge*.37) + ')');
      polygon(g,[[light.x*.35+248,48],[light.x-lightRadius(light),FLOOR],[light.x+lightRadius(light),FLOOR]],ray);
      ellipse(g,light.x,FLOOR,light.radius,19,'#ffcf8529','#e3b17b66');
      ellipse(g,light.x,FLOOR,light.radius*.81,12,'#ffcf8527');
      if (charge > 0) {
        g.beginPath();
        g.ellipse(light.x,FLOOR,light.radius,19,0,Math.PI,Math.PI+charge*Math.PI*2);
        g.strokeStyle = '#fff2a7'; g.lineWidth = 5; g.stroke();
      }
    }
    if (s.boss.tell?.high && s.pattern.target !== null) {
      const x = s.pattern.target;
      ellipse(g,x,FLOOR,29,11,'#ed446c66','#ff91a8');
      star(g,x,FLOOR-21,8,'#ff8da8');
    }
    rig(g,s,reduced);
    targetDais(g,s.boss,input.intro ? (input.hasVox?'CHIKA / MUMU / VOX':'CHIKA / MUMU') : s.vox ? 'VOX' : s.mumu ? 'MUMU' : 'CHIKA');
    for (const prop of s.props) {
      const altitude = Math.max(0,FLOOR-prop.y);
      const rx = PROPS[prop.type].radius*(1.1+altitude/850);
      g.lineWidth = 1.5;
      ellipse(g,prop.x,FLOOR+3,rx,6,'#120d1bc9','#efd4ab77');
    }
    polygon(g,[[18,476],[70,476],[95,518],[7,524]],'#6b2b4b','#27162d',4);
    text(g,'◀ 客席',51,503,18,'#ffd9a1');
    const aspect = Math.max(1,Math.min(1.52,(h/H)/(w/W)));
    if (input.intro) {
      if (input.hasVox) {
        g.save();g.translate(-77,0);chika(g,s,assets.chika,aspect*.68,reduced,false);g.restore();
        mumuActor(g,s,assets.mumu,aspect*.69,false,944,.82);
        voxActor(g,s,assets.vox,aspect*.69,false,1030,.86);
      } else {
        g.save(); g.translate(-62,0); chika(g,s,assets.chika,aspect*.76,reduced,false);g.restore();
        mumuActor(g,s,assets.mumu,aspect*.76,false,998,.92);
      }
    } else if(s.vox) voxActor(g,s,assets.vox,aspect,true);
    else if(s.mumu) mumuActor(g,s,assets.mumu,aspect,true);
    else chika(g,s,assets.chika,aspect,reduced,true);
    if (!input.intro) riva(g,s,assets,aspect);
    for (const p of s.props) {
      if (p.type === 'knife' && !p.grounded && Math.abs(p.vx) > 180) {
        const tipX = p.x-p.vx*.045, tipY = p.y-p.vy*.045;
        const glow = g.createLinearGradient(tipX,tipY,p.x,p.y);
        glow.addColorStop(0,'#fff4b000'); glow.addColorStop(1,'#fff0adcc');
        polygon(g,[[tipX,tipY],[p.x,p.y-6],[p.x,p.y+6]],glow);
      }
      propShape(g,p.type,p.x,p.y,p.angle,PROP_SCALE,p.fuse < 1.35 && (reduced || p.fuseTick > .075 + p.fuse*.16));
    }
    const candidate = input.active ? kickCandidate(s) : null;
    if (input.active && !s.player.holding) {
      const flower = s.props.find(p => p.type === 'flower' && p.owner !== 'riva'
        && Math.hypot(p.x - s.player.x, p.y - FLOOR + 53) < F.catchRange);
      if (flower) text(g,'✦',flower.x + 25,flower.y + 12,19,'#ffd0ec');
    }
    if (candidate) {
      const vector = launchVector(s,candidate,input);
      const angle = Math.atan2(vector.vy,vector.vx);
      g.save();
      g.translate(candidate.x,candidate.y-28);
      g.rotate(angle);
      polygon(g,[[0,-4],[34,-4],[34,-10],[52,0],[34,10],[34,4],[0,4]],ACID,'#231727',3);
      g.restore();
      const labels = { boss:s.vox?'ヴォックス':s.mumu?'ムム':'チカ', lob:'山なり', roll:'転がす', crowd:'客席', pointer:'照準' };
      text(g,labels[aimMode(s,input)],candidate.x,candidate.y-48,15,ACID);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i,1); continue; }
      p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=380*dt;
      g.globalAlpha = Math.min(1,p.life*4);
      if (p.type === 'flower') ellipse(g,p.x,p.y,5,2.5,p.color);
      else star(g,p.x,p.y,p.type === 'bomb' ? 6 : 4,p.color);
    }
    g.globalAlpha=1;
    audience(g,s,reduced);
    for (let i = captions.length - 1; i >= 0; i--) {
      const c = captions[i];
      c.age += dt;
      if (c.age > 1.12) { captions.splice(i,1); continue; }
      g.globalAlpha = Math.min(1,(1.12-c.age)*4);
      const y = c.y-c.age*28;
      text(g,c.text,c.x+2,y+3,c.large?31:18,'#190e20','center',c.large);
      text(g,c.text,c.x,y,c.large?31:18,c.color,'center',c.large);
    }
    g.globalAlpha=1;
    if (banner) {
      if (!reduced) { g.fillStyle = '#efff6233'; g.fillRect(0,0,W,H); }
      polygon(g,[[300,231],[829,211],[797,309],[278,329]],ACID,'#29182a',7);
      text(g,'ENCORE!',551,286,70,'#28142a','center',true);
    }
    g.restore();
  }
  return { frame, notify, reset() { particles.length = 0; captions.length = 0; shake = 0; banner = 0; } };
}

const lightRadius = light => light.radius + 10;
