// Chiptune-style sound effects synthesized with the Web Audio API (no audio files).

let ac: AudioContext | null = null;
let master: GainNode | null = null;

/** Browsers only allow audio after a user gesture, so call this from a key press. */
export function unlockAudio() {
  if (!ac) {
    ac = new AudioContext();
    master = ac.createGain();
    master.gain.value = 0.5;
    master.connect(ac.destination);
  }
  if (ac.state === 'suspended') void ac.resume();
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0) {
  if (!ac || !master) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur);
}

function noise(dur: number, vol: number, cutoff: number, delay = 0) {
  if (!ac || !master) return;
  const t = ac.currentTime + delay;
  const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t);
}

export const sfx = {
  move: () => tone(520, 0.05, 'square', 0.08),
  select: () => { tone(660, 0.06, 'square', 0.12); tone(990, 0.08, 'square', 0.1, undefined, 0.06); },
  back: () => tone(330, 0.08, 'square', 0.1),
  whoosh: () => noise(0.07, 0.08, 2500),
  jump: () => tone(260, 0.1, 'square', 0.07, 520),
  hit: (heavy: boolean) => {
    noise(heavy ? 0.2 : 0.1, heavy ? 0.45 : 0.3, heavy ? 900 : 1800);
    tone(heavy ? 140 : 220, 0.12, 'square', 0.18, 50);
  },
  block: () => { tone(1100, 0.05, 'square', 0.1); noise(0.05, 0.12, 5000); },
  ult: () => { tone(180, 0.6, 'sawtooth', 0.15, 1400); noise(0.6, 0.15, 3000, 0.1); },
  ko: () => { tone(400, 0.9, 'sawtooth', 0.2, 40); noise(0.5, 0.3, 700); },
  round: () => { tone(440, 0.12, 'square', 0.12); tone(660, 0.2, 'square', 0.12, undefined, 0.13); },
  fight: () => { tone(523, 0.1, 'square', 0.14); tone(659, 0.1, 'square', 0.14, undefined, 0.1); tone(784, 0.3, 'square', 0.14, undefined, 0.2); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'square', 0.12, undefined, i * 0.14)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.22, 'triangle', 0.15, undefined, i * 0.18)),
};
