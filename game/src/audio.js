// Tiny WebAudio sound effects, synthesised — no audio files, no network.
// Every call is safe before the first user gesture: it just stays silent.

export function createAudio() {
  let ctx = null;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure(); if (!ac) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    amp.gain.setValueAtTime(gain || 0.08, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(amp).connect(ac.destination);
    osc.start(); osc.stop(ac.currentTime + dur);
  }
  return {
    unlock() { ensure(); },
    chop() { tone(180, 0.09, 'square', 0.05, 90); },
    pickup() { tone(660, 0.12, 'sine', 0.07, 990); },
    build() { tone(320, 0.16, 'triangle', 0.09, 210); tone(520, 0.2, 'triangle', 0.06, 640); },
    eat() { tone(440, 0.14, 'sine', 0.07, 330); },
    hurt() { tone(140, 0.2, 'sawtooth', 0.08, 70); },
    swing() { tone(900, 0.07, 'sine', 0.03, 300); },
    beastHit() { tone(220, 0.12, 'square', 0.07, 110); },
    dawn() { tone(523, 0.25, 'sine', 0.06); setTimeout(() => tone(784, 0.35, 'sine', 0.06), 140); },
  };
}
