/** All sound is synthesised here; the site ships no audio files. */
let ctx: AudioContext | null = null;
let master: GainNode;
let noise: AudioBuffer;

function init() {
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const d = noise.getChannelData(0);
  let seed = 1;
  let brown = 0;
  for (let i = 0; i < d.length; i++) {
    seed = (seed * 16807) % 2147483647;
    brown = (brown + 0.02 * ((seed / 2147483647) * 2 - 1)) / 1.02;
    d[i] = brown * 3.2;
  }
  // Ambient hum: two detuned low tones and slow filtered noise.
  const hum = ctx.createGain();
  hum.gain.value = 0.16;
  hum.connect(master);
  for (const f of [48, 48.35, 72.2]) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = f > 60 ? 0.22 : 0.5;
    o.connect(g).connect(hum);
    o.start();
  }
  const wind = ctx.createBufferSource();
  wind.buffer = noise;
  wind.loop = true;
  const low = ctx.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 210;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.05;
  const depth = ctx.createGain();
  depth.gain.value = 110;
  lfo.connect(depth).connect(low.frequency);
  lfo.start();
  wind.connect(low).connect(hum);
  wind.start();
}

export function start() {
  if (!ctx) init();
  void ctx!.resume();
  master.gain.setTargetAtTime(0.8, ctx!.currentTime, 0.6);
}

export function stop() {
  if (!ctx) return;
  master.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
  setTimeout(() => master.gain.value < 0.02 && void ctx?.suspend(), 900);
}

export function click() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.setValueAtTime(1500, t);
  o.frequency.exponentialRampToValueAtTime(520, t + 0.05);
  g.gain.setValueAtTime(0.05, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + 0.1);
}

export function boom() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.setValueAtTime(92, t);
  o.frequency.exponentialRampToValueAtTime(24, t + 1.6);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.7, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + 2.7);
  const n = ctx.createBufferSource();
  n.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(1500, t);
  f.frequency.exponentialRampToValueAtTime(70, t + 2.2);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.6, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
  n.connect(f).connect(ng).connect(master);
  n.start(t);
  n.stop(t + 3);
}
