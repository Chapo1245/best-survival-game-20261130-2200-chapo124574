// All sound is synthesized with WebAudio: no audio files, no network.
// Short blips for pickups, a thock for the axe, a low growl for wolves,
// a crackle loop for the campfire. M toggles mute.
export function createAudio() {
  const audio = { ctx: null, muted: false, master: null, fireNodes: null };
  return audio;
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctx = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctx) return null;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(audio.ctx.destination);
  } catch {
    return null;
  }
  return audio.ctx;
}

function tone(audio, freq, dur, type, vol, slideTo) {
  const ctx = ensure(audio);
  if (!ctx || audio.muted) return;
  if (ctx.state === 'suspended') void ctx.resume();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + dur);
  gain.gain.setValueAtTime(vol, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start();
  osc.stop(ctx.currentTime + dur + 0.02);
}

export function playChop(audio) {
  tone(audio, 180, 0.09, 'triangle', 0.25, 90);
  tone(audio, 90, 0.07, 'square', 0.12, 60);
}

export function playPickup(audio) {
  tone(audio, 660, 0.09, 'sine', 0.2, 990);
}

export function playHurt(audio) {
  tone(audio, 140, 0.22, 'sawtooth', 0.22, 60);
}

export function playGrowl(audio) {
  tone(audio, 70, 0.5, 'sawtooth', 0.16, 45);
  tone(audio, 55, 0.5, 'square', 0.08, 40);
}

export function playCraft(audio) {
  tone(audio, 520, 0.1, 'triangle', 0.18, 780);
  setTimeout(() => tone(audio, 780, 0.12, 'triangle', 0.18, 1040), 90);
}

export function playEat(audio) {
  tone(audio, 440, 0.08, 'sine', 0.18, 330);
  setTimeout(() => tone(audio, 330, 0.1, 'sine', 0.18, 520), 110);
}

export function playWin(audio) {
  [523, 659, 784, 1047].forEach((f, i) => {
    setTimeout(() => tone(audio, f, 0.35, 'triangle', 0.2), i * 140);
  });
}

export function playWisp(audio) {
  tone(audio, 880, 0.4, 'sine', 0.1, 220);
}

/** Start/stop a soft brown-noise crackle while a campfire is on screen. */
export function setFireSound(audio, on) {
  const ctx = ensure(audio);
  if (!ctx) return;
  if (on && !audio.fireNodes) {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.05;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    source.start();
    audio.fireNodes = { source, gain };
  } else if (!on && audio.fireNodes) {
    try { audio.fireNodes.source.stop(); } catch { /* already stopped */ }
    audio.fireNodes = null;
  }
  if (audio.fireNodes) audio.fireNodes.gain.gain.value = audio.muted ? 0 : 0.05;
}
