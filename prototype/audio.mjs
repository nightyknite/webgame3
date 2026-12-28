const cue = {
  mic:[682,160,.18,'triangle'], voxMic:[274,105,.17,'triangle'],
  voxOutage:[560,44,.59,'sawtooth'], voxDecision:[410,780,.18,'triangle'],
  voxCancel:[206,113,.25,'triangle'],
  launch: [1040, 340, .13, 'triangle'],
  wreathRoll: [186, 99, .075, 'triangle'],
  wreath: [250, 96, .21, 'triangle'], silenceBreak: [640, 325, .16, 'sine'],
  shield: [355, 145, .14, 'triangle'], mourning: [614, 580, 1.12, 'sine'],
  knife: [1470, 220, .12, 'triangle'], flower: [760, 330, .18, 'sine'], bomb: [184, 45, .23, 'triangle'],
  perfect: [440, 1250, .2, 'sine'], catch: [320, 700, .16, 'sine'], toss: [530, 290, .13, 'triangle'],
  fuse: [1150, 780, .055, 'square'], bounce: [146, 61, .09, 'sine'], stick: [490, 180, .09, 'triangle'],
  explode: [103, 29, .34, 'sawtooth'], blade: [580, 100, .30, 'triangle'], dash: [240, 580, .12, 'triangle'],
  dodge: [560, 830, .16, 'sine'], hurt: [190, 66, .26, 'triangle'], bossHit: [220, 85, .16, 'triangle'],
  pose: [523, 784, .22, 'sine'], chain: [710, 1300, .20, 'triangle'], encore: [160, 480, .54, 'triangle'],
  request: [720, 1440, .20, 'sine'], end: [495, 205, .43, 'sine'],
};

export function createSound() {
  let context, master, filter, musicGain, track, crowd;
  let silent = false;
  let active = false;
  let nextChatter = 0;

  function tone([from, to, tail, type], volume, offset = 0) {
    const t = context.currentTime + offset;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from,t);
    oscillator.frequency.exponentialRampToValueAtTime(to,t+tail);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(volume,t+.009);
    gain.gain.exponentialRampToValueAtTime(.0001,t+tail);
    oscillator.connect(gain).connect(master);
    oscillator.start(t); oscillator.stop(t+tail);
  }

  function audience(isBoo, volume) {
    const at = context.currentTime;
    const noise = context.createBufferSource();
    noise.buffer = crowd;
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = isBoo ? 480 : 1450;
    band.Q.value = .9;
    const gain = context.createGain();
    gain.gain.setValueAtTime(.001,at);
    gain.gain.linearRampToValueAtTime(volume,at+.12);
    gain.gain.exponentialRampToValueAtTime(.001,at+.78);
    noise.connect(band).connect(gain).connect(master);
    noise.start(at); noise.stop(at+.8);
    for (let i = 0; i < 5; i++) {
      const freq = (isBoo ? 155 : 275) + Math.random() * (isBoo ? 45 : 480);
      tone([freq, freq * (isBoo ? .74 : 1.57), .31 + i * .045, 'triangle'], volume * .12, i * .04);
    }
  }

  function unlock() {
    if (!context) {
      const AudioEngine = window.AudioContext || window.webkitAudioContext;
      if (!AudioEngine) return;
      context = new AudioEngine();
      master = context.createGain();
      master.gain.value = silent ? 0 : .66;
      master.connect(context.destination);
      filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2400;
      musicGain = context.createGain();
      musicGain.gain.value = .48;
      track = new Audio(new URL('../show.mp3', import.meta.url));
      track.loop = true;
      context.createMediaElementSource(track).connect(filter).connect(musicGain).connect(master);
      crowd = context.createBuffer(1, Math.round(context.sampleRate * .82),context.sampleRate);
      const samples = crowd.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    context.resume().catch(() => {});
  }

  return {
    mute(value) {
      silent = value;
      if (master) master.gain.setTargetAtTime(silent ? 0 : .66,context.currentTime,.034);
    },
    play(restart = false) {
      unlock();
      active = true;
      if (!track) return;
      if (restart) track.currentTime = 0;
      track.play().catch(() => {});
    },
    pause() { active = false; track?.pause(); },
    update(hype, mourning = false) {
      if (!active || !context) return;
      const at = context.currentTime;
      filter.frequency.setTargetAtTime(1650 + 12200 * (hype / 100) ** 2,at,.19);
      musicGain.gain.setTargetAtTime((.28 + hype * .0046)*(mourning ? .55 : 1),at,.19);
      if (!silent && !mourning && hype < 26 && at > nextChatter) {
        audience(true,.19);
        nextChatter = at + 4.5;
      }
    },
    effect(event) {
      if (!context || silent || context.state !== 'running') return;
      const name = event.kind === 'kick' || event.kind === 'release' ? event.type : event.kind;
      if (event.kind === 'voxOrder') {
        if (event.truth) {
          tone([392,523,.29,'sine'],.13);
          tone([523,784,.38,'sine'],.11,.10);
          audience(false,.40);
        } else {
          tone([334,183,.12,'square'],.12);
          tone([333,155,.10,'triangle'],.14,event.rushed ? .09 : .16);
          if (event.rushed) tone([286,141,.09,'triangle'],.10,.22);
        }
      }
      if (event.kind==='voxDecision' && event.action==='reverse' && !event.truth) audience(false,.31);
      if (event.kind==='voxAudienceMic') audience(false,.36);
      if (event.kind === 'mournStart') {
        tone(cue.mourning,.20);
        tone([913,860,1.75,'sine'],.11,.04);
        tone([1230,1155,.55,'triangle'],.07);
      }
      if (event.kind === 'bossHit' && event.mumu && !event.exposed) tone(cue.shield,.15);
      if (event.kind === 'release') tone(cue.launch,.11);
      if (cue[name]) tone(cue[name],name === 'fuse' || name === 'wreathRoll' ? .043 : event.kind === 'release' ? .055 : .22);
      if (['delivery','pose','encore','chain','request'].includes(event.kind)) audience(false,event.kind === 'encore' ? .33 : .23);
      if (event.kind === 'hurt') audience(true,.19);
    },
  };
}
