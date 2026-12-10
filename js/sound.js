// Every sound is synthesized with Web Audio, so there are no audio files to ship.
const Sound = (() => {
  let ctx, noiseBuf, on = true;
  try { on = localStorage.getItem('whosit.sound') !== 'off'; } catch (e) {}

  function ac() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function env(g, t, peak, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function noise(dur, { f = 1000, q = 1, type = 'bandpass', gain = 0.4, to } = {}) {
    if (!on) return;
    const c = ac(), t = c.currentTime;
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseBuf; fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f, t);
    if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
    env(g, t, gain, dur);
    s.connect(fl).connect(g).connect(c.destination);
    s.start(t); s.stop(t + dur + 0.05);
  }
  function tone(f, dur, { type = 'sine', gain = 0.2, to, delay = 0 } = {}) {
    if (!on) return;
    const c = ac(), t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    env(g, t, gain, dur);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }

  return {
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('whosit.sound', on ? 'on' : 'off'); } catch (e) {} return on; },
    tick() { noise(0.025, { f: 3200, q: 3, gain: 0.5 }); },
    flip() { noise(0.06, { f: 2200, q: 0.8, gain: 0.25, to: 900 }); },
    click() { noise(0.03, { f: 1500, q: 2, gain: 0.8 }); tone(260, 0.05, { type: 'square', gain: 0.08 }); },
    bang() { noise(0.9, { f: 1800, type: 'lowpass', gain: 1.4, to: 120 }); tone(90, 0.45, { gain: 0.6, to: 35 }); },
    thunk() { noise(0.12, { f: 500, type: 'lowpass', gain: 0.9, to: 150 }); tone(160, 0.12, { gain: 0.4, to: 70 }); },
    clang() { tone(1760, 0.5, { type: 'triangle', gain: 0.15 }); tone(2637, 0.4, { type: 'triangle', gain: 0.1 }); noise(0.05, { f: 4000, gain: 0.3 }); },
    whoosh() { noise(0.22, { f: 600, q: 1.5, gain: 0.35, to: 2400 }); },
    ding() { tone(1046, 0.6, { gain: 0.18 }); tone(1568, 0.5, { gain: 0.12, delay: 0.12 }); },
    buzz() { tone(110, 0.4, { type: 'sawtooth', gain: 0.1 }); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, { type: 'triangle', gain: 0.12, delay: i * 0.09 })); },
  };
})();
