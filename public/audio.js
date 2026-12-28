const AudioEngine = (function () {
  let ctx = null;
  let vol = Number(localStorage.getItem('ba8_vol') ?? 0.6);

  function init() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function setVolume(v) {
    vol = Math.max(0, Math.min(1, v));
    localStorage.setItem('ba8_vol', String(vol));
  }

  function getVolume() { return vol; }

  function tone(f1, f2, dur, type, gainVal) {
    if (vol <= 0.01 || !ctx) return;
    try {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(f1, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), ctx.currentTime + dur);
      g.gain.setValueAtTime((gainVal || 0.1) * vol, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + dur);
    } catch (e) {}
  }

  function noise(dur, gainVal) {
    if (vol <= 0.01 || !ctx) return;
    try {
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buf;
      g.gain.setValueAtTime((gainVal || 0.16) * vol, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      src.connect(g); g.connect(ctx.destination);
      src.start();
    } catch (e) {}
  }

  function shoot(wKey) {
    if (wKey === 'SNIPER') { tone(520, 75, 0.25, 'sawtooth', 0.18); noise(0.14, 0.18); }
    else if (wKey === 'SHOTGUN') { noise(0.18, 0.22); tone(180, 45, 0.15, 'triangle', 0.16); }
    else if (wKey === 'ROCKET') { tone(150, 40, 0.3, 'sawtooth', 0.17); noise(0.22, 0.15); }
    else if (wKey === 'SMG') { tone(620, 210, 0.06, 'square', 0.08); }
    else { tone(390, 110, 0.09, 'sawtooth', 0.1); }
  }

  function boom() { noise(0.32, 0.26); tone(110, 28, 0.34, 'sawtooth', 0.2); }
  function melee() { tone(280, 110, 0.08, 'triangle', 0.11); }
  function pickup() { tone(520, 880, 0.12, 'sine', 0.11); }
  function click() { tone(600, 400, 0.04, 'sine', 0.07); }

  return { init, setVolume, getVolume, shoot, boom, melee, pickup, click };
})();