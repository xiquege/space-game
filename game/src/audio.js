// Farlight Survey — synthesised sound.
// One file, one job: every beep, thrum and chime is a WebAudio oscillator.
// No audio files, no network, and silence until the player first interacts.

let ctx = null;
let muted = false;
let thrustNode = null;

export function setMuted(m) {
  muted = m;
  if (muted) stopThrust();
}

export function isMuted() {
  return muted;
}

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function blip(freq, dur, type = "sine", vol = 0.12, slideTo = null) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  scanTick() {
    blip(880, 0.06, "sine", 0.05);
  },
  scanDone() {
    blip(523, 0.12, "sine", 0.12);
    setTimeout(() => blip(784, 0.18, "sine", 0.12), 90);
  },
  discovery() {
    blip(392, 0.15, "triangle", 0.14);
    setTimeout(() => blip(523, 0.15, "triangle", 0.14), 110);
    setTimeout(() => blip(659, 0.3, "triangle", 0.14), 220);
  },
  dock() {
    blip(330, 0.1, "sine", 0.1);
    setTimeout(() => blip(440, 0.2, "sine", 0.1), 100);
  },
  buy() {
    blip(1200, 0.07, "square", 0.05);
    setTimeout(() => blip(1600, 0.1, "square", 0.05), 70);
  },
  deny() {
    blip(180, 0.18, "square", 0.08, 120);
  },
  hit() {
    blip(140, 0.25, "sawtooth", 0.16, 60);
  },
  beacon() {
    blip(660, 0.1, "sine", 0.1);
    setTimeout(() => blip(660, 0.1, "sine", 0.1), 180);
    setTimeout(() => blip(880, 0.25, "sine", 0.1), 360);
  },
  win() {
    [523, 659, 784, 1047].forEach((f, i) =>
      setTimeout(() => blip(f, 0.35, "triangle", 0.14), i * 140),
    );
  },
  lose() {
    [392, 330, 262, 196].forEach((f, i) =>
      setTimeout(() => blip(f, 0.35, "triangle", 0.12), i * 160),
    );
  },
  click() {
    blip(700, 0.05, "sine", 0.06);
  },
};

// A low engine thrum while the main drive burns. Called every frame.
export function setThrust(on) {
  if (muted || !on) {
    stopThrust();
    return;
  }
  const c = ac();
  if (!c) return;
  if (!thrustNode) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "sawtooth";
    osc.frequency.value = 55;
    gain.gain.value = 0.045;
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    thrustNode = { osc, gain };
  }
}

function stopThrust() {
  if (thrustNode) {
    try {
      thrustNode.osc.stop();
    } catch {
      // Already stopped.
    }
    thrustNode = null;
  }
}
