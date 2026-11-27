// WebAudio synth only — no audio files. Engine hum follows throttle, chime on rings,
// bell on delivery, thunder rumble in storms. M toggles mute.
let ctx = null;
let engineOsc = null;
let engineGain = null;
let windSrc = null;
let windGain = null;
let muted = false;

export function initAudio() {
  if (ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 70;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 320;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;
    engineOsc.connect(lp); lp.connect(engineGain); engineGain.connect(ctx.destination);
    engineOsc.start();
    // Wind: looped filtered noise.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    windSrc = ctx.createBufferSource();
    windSrc.buffer = buf; windSrc.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0.0;
    windSrc.connect(bp); bp.connect(windGain); windGain.connect(ctx.destination);
    windSrc.start();
  } catch (e) { ctx = null; }
}

export function updateAudio(throttle, speed, inStorm) {
  if (!ctx) return;
  muted = !!window.__emberMute;
  const g = muted ? 0 : 0.05 + throttle * 0.06;
  engineGain.gain.setTargetAtTime(g, ctx.currentTime, 0.1);
  engineOsc.frequency.setTargetAtTime(58 + throttle * 90 + speed * 0.4, ctx.currentTime, 0.1);
  windGain.gain.setTargetAtTime(muted ? 0 : (inStorm ? 0.10 : 0.02 + speed * 0.0004), ctx.currentTime, 0.2);
}

function tone(freq, dur, type, vol, when) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (when || 0);
  const o = ctx.createOscillator();
  o.type = type || 'sine';
  o.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol || 0.18, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(ctx.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

export function chime() { tone(880, 0.5, 'sine', 0.2); tone(1318, 0.6, 'sine', 0.14, 0.08); }
export function bell() { tone(659, 0.8, 'triangle', 0.22); tone(988, 1.0, 'triangle', 0.16, 0.12); }
export function thud() { tone(70, 0.35, 'sine', 0.3); }
export function thunder() {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const len = ctx.sampleRate * 1.4;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 140;
  const g = ctx.createGain(); g.gain.value = 0.35;
  src.connect(lp); lp.connect(g); g.connect(ctx.destination);
  src.start(t0);
}
