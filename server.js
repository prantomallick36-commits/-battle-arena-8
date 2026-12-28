const http = require('http');
const WebSocket = require('ws');

const PORT = process.env.PORT || 10000;
const rooms = new Map();

const HTML = `<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover" />
<title>Dune Protocol — Mini Arena</title>
<style>
  *{box-sizing:border-box;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
  html,body{margin:0;padding:0;width:100%;height:100vh;height:100dvh;overflow:hidden;background:#140d22;color:#f3e9ff;font-family:system-ui,sans-serif;overscroll-behavior:none}
  .app{display:flex;flex-direction:column;width:100%;height:100%}
  .top{width:100%;padding:6px 10px;background:#191029;border-bottom:1px solid #432f68;display:flex;flex-wrap:wrap;gap:6px;justify-content:space-between;align-items:center;z-index:6}
  .status{font-size:11px;color:#7df9ff}
  .bar{display:flex;gap:5px;flex-wrap:wrap;align-items:center}
  select,input,button{background:#261a3f;color:#fff;border:1px solid #5b4a8a;padding:5px 8px;border-radius:8px;font-size:13px;outline:none}
  button{cursor:pointer}
  button.primary{background:linear-gradient(#ff7b54,#d9480f);border-color:#ffb26b;font-weight:700}

  .wrap{position:relative;flex:1;width:100%;overflow:hidden;background:#140d22}
  canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:crosshair}

  /* HUD */
  .hud{position:absolute;top:8px;left:10px;right:10px;display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none;z-index:3}
  .bars{width:175px;background:rgba(10,6,18,.78);padding:6px 8px;border-radius:10px;border:1px solid rgba(255,210,130,.22)}
  .hpbox,.fuel,.shdbox{background:#241838;border-radius:99px;overflow:hidden}
  .hpbox{height:11px}
  .fuel{height:5px;margin-top:4px}
  .shdbox{height:4px;margin-top:3px}
  .hp{height:100%;width:100%;background:linear-gradient(90deg,#ffd166,#f77f00);transition:width .1s}
  .fuel i{display:block;height:100%;width:100%;background:#7df9ff}
  .shdbox i{display:block;height:100%;width:100%;background:#a78bfa}
  .wep-txt{font-size:11px;font-weight:700;color:#ffd166;margin-top:4px;display:flex;justify-content:space-between}

  .center-hud{background:rgba(10,6,18,.78);padding:4px 12px;border-radius:10px;text-align:center;border:1px solid rgba(255,210,130,.22)}
  .tm{font-weight:900;font-size:18px;color:#fff}
  .kd{font-size:11px;color:#c4b5fd}

  .killfeed{position:absolute;top:8px;right:10px;display:flex;flex-direction:column;gap:4px;align-items:flex-end;pointer-events:none;z-index:3}
  .kf-item{background:rgba(10,6,18,.75);padding:3px 8px;border-radius:6px;font-size:11px;border-left:3px solid #ff5fa2}

  /* কন্ট্রোল প্যাড (মোবাইল ডুয়াল জয়স্টিক) */
  .pad{width:100%;padding:10px 14px;background:#110a1d;border-top:1px solid #352354;display:flex;justify-content:space-between;align-items:center;gap:8px;z-index:5}
  .stick{width:118px;height:118px;flex:none;border-radius:50%;background:rgba(91,74,138,.32);border:2px solid #a78bfa;position:relative;touch-action:none}
  .knob{position:absolute;left:33px;top:33px;width:48px;height:48px;border-radius:50%;background:#a78bfa;pointer-events:none}
  .stick.aim{border-color:#5ff5dd}
  .stick.aim .knob{background:#00c2a8}
  .btns{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;max-width:190px}
  .tbtn{width:52px;height:52px;border-radius:50%;font-weight:700;font-size:11px;touch-action:none;padding:0}
  .tbtn.nade{border-color:#ff5fa2;color:#ff9ac7}
  .tbtn.melee{border-color:#ffd166;color:#ffe699}
  .tbtn.shd{border-color:#7df9ff;color:#7df9ff}

  .help-pc{position:absolute;bottom:8px;left:10px;font-size:11px;color:rgba(255,255,255,.55);background:rgba(0,0,0,.4);padding:3px 8px;border-radius:6px;pointer-events:none;z-index:3}

  /* স্কোরবোর্ড */
  .scoreboard{display:none;position:absolute;inset:0;background:rgba(8,5,16,.86);z-index:10;flex-direction:column;align-items:center;justify-content:center;padding:20px}
  .scoreboard.show{display:flex}
  .sb-box{width:100%;max-width:420px;background:#1a122b;border:2px solid #6b5299;border-radius:14px;padding:16px}
  .sb-row{display:flex;justify-content:space-between;padding:7px 8px;border-bottom:1px solid #2e214a;font-size:14px}

  /* পিসিতে টাচ প্যাড লুকিয়ে ফুলস্ক্রিন দেয় */
  @media (hover:hover) and (pointer:fine) and (min-width:769px){
    .pad{display:none}
  }
  @media (pointer:coarse){
    .help-pc{display:none}
  }
  /* মোবাইল ল্যান্ডস্কেপে ট্রান্সপারেন্ট ওভারলে কন্ট্রোল */
  @media (orientation:landscape) and (max-height:600px) and (pointer:coarse){
    .top{position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:7;width:auto;padding:3px 8px;border-radius:10px;border:1px solid #5b4a8a;opacity:.88}
    .top .info{display:none}
    .wrap{position:fixed;inset:0}
    .pad{position:fixed;left:0;right:0;bottom:0;background:transparent;border:none;padding:8px 20px;align-items:flex-end;pointer-events:none;z-index:5}
    .stick,.tbtn{pointer-events:auto;opacity:.78}
    .stick{width:108px;height:108px}
    .knob{left:28px;top:28px;width:46px;height:46px}
    .tbtn{width:46px;height:46px;font-size:10px}
    .btns{max-width:260px}
  }
</style>
</head>
<body>
<div class="app" id="appRoot">
  <div class="top">
    <div class="info"><strong>DUNE PROTOCOL • MINI ARENA</strong><div id="status" class="status">Mode: VS Bots</div></div>
    <div class="bar">
      <input id="pname" value="Sarge" maxlength="10" style="width:72px" placeholder="Name" />
      <select id="mode"><option value="bot">VS Bots</option><option value="online">Online Room</option></select>
      <input id="room" value="DUNE1" maxlength="10" style="width:74px" />
      <button id="join" class="primary">Start</button>
      <button id="muteBtn" title="Sound">🔊</button>
      <button id="fsBtn" title="Fullscreen">⛶</button>
    </div>
  </div>

  <div class="wrap" id="wrap">
    <div class="hud">
      <div class="bars">
        <div class="hpbox"><div id="hp1" class="hp"></div></div>
        <div class="fuel"><i id="f1"></i></div>
        <div class="shdbox"><i id="s1"></i></div>
        <div class="wep-txt"><span id="wepName">AK-47</span><span id="nadeCnt">Nades: 3</span></div>
      </div>

      <div class="center-hud">
        <div id="tm" class="tm">180</div>
        <div id="kd" class="kd">K: 0 | D: 0</div>
      </div>

      <div style="width:120px"></div>
    </div>

    <div id="killfeed" class="killfeed"></div>
    <div class="help-pc">PC: WASD/Arrows Move+Jet | S Crouch | Mouse Aim & Click Shoot | R-Click/G Nade | F Melee | L/Shift Shield | Q Swap | Z Zoom | Tab Score</div>

    <div id="scoreboard" class="scoreboard">
      <div class="sb-box">
        <h3 style="margin:0 0 10px;text-align:center;color:#ffd166" id="sbTitle">MATCH OVER</h3>
        <div id="sbList"></div>
        <button id="playAgainBtn" class="primary" style="width:100%;margin-top:14px;padding:10px">Play Again</button>
      </div>
    </div>

    <canvas id="c"></canvas>
  </div>

  <div class="pad">
    <div class="stick" id="moveStick"><div class="knob"></div></div>
    <div class="btns">
      <button class="tbtn nade" data-k="nade">NADE</button>
      <button class="tbtn melee" data-k="melee">HIT</button>
      <button class="tbtn shd" data-k="shield">SHD</button>
      <button class="tbtn" data-k="swap">SWAP</button>
      <button class="tbtn" data-k="zoom">ZOOM</button>
    </div>
    <div class="stick aim" id="aimStick"><div class="knob"></div></div>
  </div>
</div>

<script>
const $ = id => document.getElementById(id);
const c = $('c'), ctx = c.getContext('2d');
const modeEl = $('mode'), roomEl = $('room'), pnameEl = $('pname'), statusEl = $('status'), wrapEl = $('wrap');
const killfeedEl = $('killfeed'), scoreboardEl = $('scoreboard'), sbListEl = $('sbList'), sbTitleEl = $('sbTitle');

$('fsBtn').onclick = () => {
  const el = $('appRoot');
  if (!document.fullscreenElement) { if (el.requestFullscreen) el.requestFullscreen().catch(()=>{}); }
  else { if (document.exitFullscreen) document.exitFullscreen().catch(()=>{}); }
};

/* ---------- Web Audio সাউন্ড ---------- */
let audioCtx = null, muted = false;
$('muteBtn').onclick = () => { muted = !muted; $('muteBtn').textContent = muted ? '🔇' : '🔊'; };

function initAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(()=>{});
}

function playTone(f1, f2, dur, type, vol) {
  if (muted || !audioCtx) return;
  try {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(f1, audioCtx.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), audioCtx.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.08, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch(e) {}
}

function playNoise(dur, vol) {
  if (muted || !audioCtx) return;
  try {
    const len = Math.floor(audioCtx.sampleRate * dur);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = audioCtx.createBufferSource(), g = audioCtx.createGain();
    src.buffer = buf;
    g.gain.setValueAtTime(vol || 0.14, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    src.connect(g); g.connect(audioCtx.destination);
    src.start();
  } catch(e) {}
}

function sfxShoot(wKey) {
  if (wKey === 'SNIPER') { playTone(520, 90, 0.22, 'sawtooth', 0.12); playNoise(0.12, 0.13); }
  else if (wKey === 'SHOTGUN') { playNoise(0.16, 0.16); playTone(200, 50, 0.14, 'triangle', 0.11); }
  else if (wKey === 'ROCKET') { playTone(180, 45, 0.28, 'sawtooth', 0.13); playNoise(0.2, 0.12); }
  else if (wKey === 'DUAL') { playTone(680, 220, 0.06, 'square', 0.05); }
  else { playTone(420, 120, 0.08, 'sawtooth', 0.07); }
}

/* ---------- বড় Outpost ম্যাপ ও অস্ত্র ---------- */
const MAP_W = 2000, MAP_H = 1000;
const THEMES = [
  { body: '#ffb703', dark: '#8d5a00', visor: '#00f5d4' },
  { body: '#ff5fa2', dark: '#7a0038', visor: '#fee440' },
  { body: '#00c2a8', dark: '#005f52', visor: '#ffe699' },
  { body: '#8ac926', dark: '#41660c', visor: '#ffffff' },
  { body: '#c77dff', dark: '#5a189a', visor: '#00f5d4' },
  { body: '#ff7b54', dark: '#9d2b0d', visor: '#fff3b0' }
];

const WALLS = [
  { x: 0, y: MAP_H - 46, w: MAP_W, h: 46, ground: true },
  { x: 0, y: 0, w: MAP_W, h: 24 },
  { x: 0, y: 0, w: 24, h: MAP_H },
  { x: MAP_W - 24, y: 0, w: 24, h: MAP_H },
  // বাম বাঙ্কার
  { x: 110, y: 740, w: 250, h: 22 },
  { x: 110, y: 540, w: 210, h: 22 },
  { x: 320, y: 540, w: 24, h: 120 },
  { x: 110, y: 340, w: 190, h: 22 },
  // ডান বাঙ্কার
  { x: 1640, y: 740, w: 250, h: 22 },
  { x: 1680, y: 540, w: 210, h: 22 },
  { x: 1656, y: 540, w: 24, h: 120 },
  { x: 1700, y: 340, w: 190, h: 22 },
  // মাঝের টাওয়ার ও ব্রিজ
  { x: 520, y: 650, w: 220, h: 22 },
  { x: 1260, y: 650, w: 220, h: 22 },
  { x: 840, y: 780, w: 320, h: 24 },
  { x: 880, y: 540, w: 240, h: 22 },
  { x: 760, y: 355, w: 480, h: 22 },
  { x: 960, y: 175, w: 80, h: 180 },
  { x: 540, y: 420, w: 140, h: 20 },
  { x: 1320, y: 420, w: 140, h: 20 },
  // কভার বক্স
  { x: 580, y: 874, w: 72, h: 80 },
  { x: 1348, y: 874, w: 72, h: 80 }
];

const WEAPONS = {
  AK47:    { name: 'AK-47',    cd: 8,  spd: 19, dmg: 14, count: 1, spread: 0.04, color: '#ffe066', exp: false },
  SHOTGUN: { name: 'Shotgun',  cd: 28, spd: 17, dmg: 9,  count: 5, spread: 0.22, color: '#ff9f1c', exp: false },
  SNIPER:  { name: 'Sniper',   cd: 38, spd: 32, dmg: 65, count: 1, spread: 0.0,  color: '#00f5d4', exp: false },
  DUAL:    { name: 'Dual Uzi', cd: 5,  spd: 17, dmg: 9,  count: 1, spread: 0.1,  color: '#a0c4ff', exp: false },
  ROCKET:  { name: 'Launcher', cd: 46, spd: 13, dmg: 62, count: 1, spread: 0.02, color: '#ff595e', exp: true  }
};

const PICKUP_SPOTS = [
  { x: 215, y: 515, kind: 'SHOTGUN' }, { x: 1785, y: 515, kind: 'SHOTGUN' },
  { x: 1000, y: 330, kind: 'SNIPER' },
  { x: 610, y: 395, kind: 'DUAL' },    { x: 1390, y: 395, kind: 'DUAL' },
  { x: 1000, y: 755, kind: 'ROCKET' },
  { x: 205, y: 315, kind: 'MEDKIT' },  { x: 1795, y: 315, kind: 'MEDKIT' },
  { x: 1000, y: 515, kind: 'MEDKIT' },
  { x: 616, y: 848, kind: 'NADE' },    { x: 1384, y: 848, kind: 'NADE' }
];

const SPAWNS = [
  { x: 180, y: 920 }, { x: 1820, y: 920 },
  { x: 220, y: 720 }, { x: 1780, y: 720 },
  { x: 620, y: 630 }, { x: 1380, y: 630 }, { x: 1000, y: 520 }
];

let ws = null, myId = 'local_' + Math.floor(Math.random() * 9999);
let players = new Map(), pickups = [], bullets = [], grenades = [], sparks = [], rings = [], slashes = [];
let timeLeft = 180, matchOver = false, shake = 0, frame = 0;
let cam = { x: 400, y: 400, zoom: 1 }, bgCanvas = null;

const move = { x: 0, y: 0 }, aim = { x: 0, y: 0, on: false };
const keys = {}, btn = { nade: false, melee: false, shield: false, swap: false, zoom: false };
const mouse = { x: 0, y: 0, used: false, down: false };

const mk = (id, name, themeIdx, isBot) => {
  const sp = SPAWNS[Math.floor(Math.random() * SPAWNS.length)];
  return {
    id, name, themeIdx: themeIdx % THEMES.length, isBot: !!isBot,
    x: sp.x, y: sp.y, vx: 0, vy: 0, a: 0, facing: 1,
    hp: 100, fuel: 100, shdEnergy: 100, shield: false, crouch: false, onGround: false, jetting: false,
    nades: 3, weps: ['AK47', 'DUAL'], wepIdx: 0,
    fireCd: 0, nadeCd: 0, meleeCd: 0, meleeT: 0, flash: 0, gunFlash: 0,
    hurtTimer: 0, dead: 0, invuln: 60, kills: 0, deaths: 0
  };
};

function initPickups() { pickups = PICKUP_SPOTS.map((p, i) => ({ id: i, x: p.x, y: p.y, kind: p.kind, cd: 0 })); }
function addKillFeed(text) {
  const el = document.createElement('div');
  el.className = 'kf-item'; el.textContent = text;
  killfeedEl.prepend(el);
  if (killfeedEl.children.length > 4) killfeedEl.lastChild.remove();
  setTimeout(() => { if (el.parentNode) el.remove(); }, 4500);
}
function addSparks(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 5;
    sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 14 + Math.random() * 8, color });
  }
}

/* ---------- ম্যাচ ও অনলাইন ---------- */
function send(data) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(data)); }

function setupBots() {
  players.clear();
  players.set(myId, mk(myId, (pnameEl.value || 'Sarge').trim(), 0, false));
  const botNames = ['Nova', 'Kite', 'Viper'];
  for (let i = 0; i < 3; i++) players.set('bot_' + i, mk('bot_' + i, botNames[i], i + 1, true));
  statusEl.textContent = 'Mode: VS Bots (3 Bots)';
}

function connectOnline() {
  const sock = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  ws = sock;
  statusEl.textContent = 'Connecting...';
  sock.onopen = () => send({ type: 'join', room: (roomEl.value || 'DUNE1').trim().toUpperCase(), name: (pnameEl.value || 'Soldier').trim() });
  sock.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.type === 'init') {
      myId = m.id; timeLeft = m.timer; $('tm').textContent = timeLeft;
      players.set(myId, mk(myId, m.name, m.colorIdx, false));
      statusEl.textContent = 'Online: ' + m.room + ' • ' + m.count + ' Players';
    }
    else if (m.type === 'roster') statusEl.textContent = 'Online: ' + m.room + ' • ' + m.count + ' Players';
    else if (m.type === 'tick') { timeLeft = m.t; $('tm').textContent = timeLeft; }
    else if (m.type === 'end') { matchOver = true; renderScoreboard('TIME UP — FINAL SCORE'); scoreboardEl.classList.add('show'); }
    else if (m.type === 'restart') resetLocalMatch();
    else if (m.type === 'state' && m.id !== myId) {
      let p = players.get(m.id);
      if (!p) { p = mk(m.id, m.s.name, m.s.themeIdx, false); players.set(m.id, p); }
      Object.assign(p, m.s);
    }
    else if (m.type === 'leave') players.delete(m.id);
    else if (m.type === 'shot' && m.id !== myId) {
      for (const b of m.bullets) bullets.push(b);
      sfxShoot(m.wKey);
    }
    else if (m.type === 'nade' && m.id !== myId) grenades.push(m.g);
    else if (m.type === 'melee' && m.id !== myId) { slashes.push({ x: m.x, y: m.y, ang: m.ang, life: 8 }); playTone(300, 120, 0.08, 'triangle', 0.07); }
    else if (m.type === 'pickup' && m.id !== myId) { if (pickups[m.idx]) pickups[m.idx].cd = m.cd; }
    else if (m.type === 'dmg') {
      const target = players.get(m.targetId);
      if (target && target.id === myId) applyDamage(target, m.dmg, m.kx, m.byId, m.byName);
    }
    else if (m.type === 'kill') {
      const killer = players.get(m.byId);
      if (killer) killer.kills++;
      addKillFeed(m.byName + ' eliminated ' + m.victimName);
    }
  };
  sock.onclose = () => { if (ws === sock && modeEl.value === 'online') statusEl.textContent = 'Disconnected'; };
}

function resetLocalMatch() {
  bullets = []; grenades = []; sparks = []; rings = []; slashes = [];
  timeLeft = 180; matchOver = false; $('tm').textContent = timeLeft;
  scoreboardEl.classList.remove('show');
  initPickups();
  for (const p of players.values()) {
    const sp = SPAWNS[Math.floor(Math.random() * SPAWNS.length)];
    p.x = sp.x; p.y = sp.y; p.vx = 0; p.vy = 0;
    p.hp = 100; p.fuel = 100; p.shdEnergy = 100; p.nades = 3;
    p.dead = 0; p.invuln = 60; p.kills = 0; p.deaths = 0;
  }
}

function restartAll() {
  initAudio();
  if (modeEl.value === 'online') {
    if (ws && ws.readyState === 1 && matchOver) send({ type: 'restart' });
    else {
      if (ws) { const old = ws; ws = null; old.close(); }
      players.clear(); resetLocalMatch(); connectOnline();
    }
  } else {
    if (ws) { const old = ws; ws = null; old.close(); }
    resetLocalMatch(); setupBots();
  }
}
$('join').onclick = restartAll;
$('playAgainBtn').onclick = restartAll;
modeEl.onchange = restartAll;

/* ---------- ফিজিক্স ও লজিক ---------- */
function overlapsWall(x, y, hw, ph) {
  for (const w of WALLS) {
    if (x + hw > w.x && x - hw < w.x + w.w && y > w.y && y - ph < w.y + w.h) return w;
  }
  return null;
}

function hasLOS(x1, y1, x2, y2) {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(1, Math.floor(dist / 22));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (overlapsWall(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 2, 2)) return false;
  }
  return true;
}

const chestY = s => s.y - (s.crouch ? 18 : 28);

function movePlayer(s, k) {
  if (s.dead > 0) {
    s.dead--;
    if (s.dead === 0) {
      const sp = SPAWNS[Math.floor(Math.random() * SPAWNS.length)];
      s.x = sp.x; s.y = sp.y; s.vx = 0; s.vy = 0;
      s.hp = 100; s.fuel = 100; s.shdEnergy = 100; s.nades = 3; s.invuln = 60;
    }
    return;
  }

  if (k.down) s.crouch = true;
  else if (s.crouch && !overlapsWall(s.x, s.y, 13, 46)) s.crouch = false;

  s.shield = !!k.shield && s.shdEnergy > 2;
  if (s.shield) s.shdEnergy = Math.max(0, s.shdEnergy - 1.3);
  else s.shdEnergy = Math.min(100, s.shdEnergy + 0.45);

  const ph = s.crouch ? 30 : 46, hw = 14;
  s.a = k.angle; s.facing = Math.cos(s.a) >= 0 ? 1 : -1;
  s.vx += (k.mx || 0) * (s.crouch ? 0.65 : 1.15);
  s.vx = Math.max(-6.4, Math.min(6.4, s.vx * 0.84));

  s.jetting = !!k.jet && s.fuel > 1;
  if (s.jetting) {
    s.vy -= 1.08; s.fuel = Math.max(0, s.fuel - 1.05);
    if (Math.random() < 0.7) sparks.push({ x: s.x - s.facing * 8, y: s.y - 12, vx: (Math.random() - 0.5) * 2, vy: 3 + Math.random() * 2, life: 10, color: '#7df9ff' });
  } else {
    s.fuel = Math.min(100, s.fuel + (s.onGround ? 1.1 : 0.45));
  }
  s.vy = Math.min(13, s.vy + 0.48);

  s.x += s.vx;
  for (const w of WALLS) {
    if (s.y > w.y + 2 && s.y - ph < w.y + w.h - 2 && s.x + hw > w.x && s.x - hw < w.x + w.w) {
      if (s.vx > 0) s.x = w.x - hw; else if (s.vx < 0) s.x = w.x + w.w + hw;
      s.vx = 0;
    }
  }
  s.y += s.vy; s.onGround = false;
  for (const w of WALLS) {
    if (s.x + hw > w.x + 2 && s.x - hw < w.x + w.w - 2 && s.y > w.y && s.y - ph < w.y + w.h) {
      if (s.vy > 0) { s.y = w.y; s.vy = 0; s.onGround = true; }
      else if (s.vy < 0) { s.y = w.y + w.h + ph; s.vy = 0; }
    }
  }

  for (const t of ['fireCd', 'nadeCd', 'meleeCd', 'meleeT', 'flash', 'gunFlash', 'invuln']) if (s[t] > 0) s[t]--;
  s.hurtTimer++;
  if (s.hurtTimer > 200 && s.hp < 100 && frame % 4 === 0) s.hp++;

  if (k.swap) s.wepIdx = (s.wepIdx + 1) % s.weps.length;
  if (k.fire) shootWeapon(s);
  if (k.nade) throwNade(s);
  if (k.melee) doMelee(s);
}

function shootWeapon(s) {
  if (s.fireCd > 0 || s.dead > 0) return;
  const wKey = s.weps[s.wepIdx], w = WEAPONS[wKey];
  s.fireCd = w.cd; s.gunFlash = 3;
  const cy = chestY(s), mx = s.x + Math.cos(s.a) * 26, my = cy + Math.sin(s.a) * 26;
  const out = [];
  for (let i = 0; i < w.count; i++) {
    const spread = s.crouch ? w.spread * 0.4 : w.spread;
    const a = s.a + (Math.random() - 0.5) * spread;
    const b = { x: mx, y: my, vx: Math.cos(a) * w.spd, vy: Math.sin(a) * w.spd, dmg: w.dmg, color: w.color, exp: w.exp, owner: s.id, ownerName: s.name, life: 60 };
    bullets.push(b); out.push(b);
  }
  addSparks(mx, my, w.color, 4);
  if (s.id === myId || Math.hypot(s.x - cam.x - 400, s.y - cam.y - 250) < 900) sfxShoot(wKey);
  if (s.id === myId) send({ type: 'shot', wKey, bullets: out });
}

function throwNade(s) {
  if (s.nadeCd > 0 || s.nades <= 0 || s.dead > 0) return;
  s.nadeCd = 45; s.nades--;
  const g = { x: s.x + Math.cos(s.a) * 16, y: chestY(s) + Math.sin(s.a) * 16, vx: Math.cos(s.a) * 11, vy: Math.sin(s.a) * 11 - 2, owner: s.id, ownerName: s.name, fuse: 75 };
  grenades.push(g);
  playTone(320, 480, 0.08, 'sine', 0.06);
  if (s.id === myId) send({ type: 'nade', g });
}

function doMelee(s) {
  if (s.meleeCd > 0 || s.dead > 0) return;
  s.meleeCd = 28; s.meleeT = 10;
  const hx = s.x + Math.cos(s.a) * 32, hy = chestY(s) + Math.sin(s.a) * 32;
  slashes.push({ x: hx, y: hy, ang: s.a, life: 8 });
  playTone(300, 120, 0.08, 'triangle', 0.08);
  if (s.id === myId) send({ type: 'melee', x: hx, y: hy, ang: s.a });

  for (const t of players.values()) {
    if (t.id === s.id || t.dead > 0 || t.invuln > 0) continue;
    if (Math.hypot(t.x - hx, (t.y - 22) - hy) < 44) hitTarget(t, 45, Math.cos(s.a) * 8, s.id, s.name);
  }
}

function hitTarget(target, dmg, kx, byId, byName) {
  if (modeEl.value === 'online' && target.id !== myId) send({ type: 'dmg', targetId: target.id, dmg, kx, byId, byName });
  else applyDamage(target, dmg, kx, byId, byName);
}

function applyDamage(t, dmg, kx, byId, byName) {
  if (t.hp <= 0 || t.dead > 0 || t.invuln > 0) return;
  const realDmg = t.shield ? Math.ceil(dmg * 0.25) : dmg;
  t.hp = Math.max(0, t.hp - realDmg);
  t.vx += kx * (t.shield ? 0.3 : 1);
  t.flash = 6; t.hurtTimer = 0;
  if (t.id === myId) shake = Math.max(shake, t.shield ? 3 : 8);
  addSparks(t.x, chestY(t), t.shield ? '#7df9ff' : '#ff595e', 9);

  if (t.hp === 0) {
    t.dead = 160; t.deaths++;
    addSparks(t.x, chestY(t), THEMES[t.themeIdx].body, 22);
    if (modeEl.value === 'online') send({ type: 'kill', byId: byId || 'unknown', byName: byName || 'Someone', victimName: t.name });
    else {
      const killer = players.get(byId);
      if (killer) killer.kills++;
      addKillFeed((byName || 'Someone') + ' eliminated ' + t.name);
    }
  }
}

function explode(x, y, radius, maxDmg, ownerId, ownerName) {
  rings.push({ x, y, r: 8, maxR: radius, life: 16 });
  addSparks(x, y, '#ffd166', 24); addSparks(x, y, '#ff595e', 16);
  playNoise(0.3, 0.2); playTone(110, 30, 0.32, 'sawtooth', 0.14);
  const me = players.get(myId);
  if (me && Math.hypot(me.x - x, me.y - y) < 480) shake = Math.max(shake, 12);
  for (const t of players.values()) {
    if (t.dead > 0 || t.invuln > 0) continue;
    const d = Math.hypot(t.x - x, (t.y - 22) - y);
    if (d < radius && (ownerId === myId || t.isBot)) {
      hitTarget(t, Math.round(maxDmg * (1 - d / radius)), (t.x >= x ? 1 : -1) * 7, ownerId, ownerName);
    }
  }
}

function myInput(me) {
  let mx = move.x, jet = move.y < -0.45, down = move.y > 0.55;
  if (Math.abs(mx) < 0.2) mx = 0;
  if (keys.KeyA || keys.ArrowLeft) mx = -1;
  if (keys.KeyD || keys.ArrowRight) mx = 1;
  if (keys.KeyW || keys.ArrowUp || keys.Space) jet = true;
  if (keys.KeyS || keys.ArrowDown) down = true;

  let angle = me.a, fire = !!keys.KeyJ;
  if (aim.on) {
    if (Math.hypot(aim.x, aim.y) > 0.25) angle = Math.atan2(aim.y, aim.x);
    if (Math.hypot(aim.x, aim.y) > 0.72) fire = true;
  } else if (mouse.used) {
    const worldMX = cam.x + mouse.x / cam.zoom, worldMY = cam.y + mouse.y / cam.zoom;
    angle = Math.atan2(worldMY - chestY(me), worldMX - me.x);
    if (mouse.down) fire = true;
  } else if (mx) angle = mx > 0 ? 0 : Math.PI;

  const res = {
    mx, jet, down, angle, fire,
    shield: btn.shield || !!keys.KeyL || !!keys.ShiftLeft,
    nade: btn.nade || !!keys.KeyG,
    melee: btn.melee || !!keys.KeyF,
    swap: btn.swap
  };
  btn.nade = false; btn.melee = false; btn.swap = false;
  return res;
}

function botInput(b) {
  let target = null, bestD = 9999;
  for (const p of players.values()) {
    if (p.id === b.id || p.dead > 0) continue;
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (d < bestD) { bestD = d; target = p; }
  }
  if (!target) return { mx: 0, jet: false, down: false, angle: b.a, fire: false, nade: false, melee: false, shield: false, swap: false };
  const dx = target.x - b.x, dy = (target.y - 22) - (b.y - 24);
  const aheadX = b.x + (dx > 0 ? 28 : -28);
  const ceil = overlapsWall(b.x, b.y - 54, 10, 10);
  const los = hasLOS(b.x, b.y - 24, target.x, target.y - 22);
  return {
    mx: Math.abs(dx) > 200 ? Math.sign(dx) : (Math.abs(dx) < 80 ? -Math.sign(dx) : 0),
    jet: !ceil && (dy < -55 || !!overlapsWall(aheadX, b.y - 10, 8, 24)) && b.fuel > 15,
    down: false,
    angle: Math.atan2(dy, dx),
    fire: los && bestD < 540 && Math.random() < 0.14,
    nade: los && bestD < 340 && bestD > 120 && Math.random() < 0.01,
    melee: bestD < 46 && Math.random() < 0.2,
    shield: b.hp < 40 && b.shdEnergy > 30 && Math.random() < 0.05,
    swap: false
  };
}

function update() {
  if (matchOver) return;
  frame++;
  const me = players.get(myId);
  if (me) {
    movePlayer(me, myInput(me));
    for (const pk of pickups) {
      if (pk.cd > 0) { pk.cd--; continue; }
      if (me.dead === 0 && Math.hypot(me.x - pk.x, (me.y - 22) - pk.y) < 32) {
        let taken = false;
        if (pk.kind === 'MEDKIT' && me.hp < 100) { me.hp = Math.min(100, me.hp + 50); pk.cd = 450; taken = true; }
        else if (pk.kind === 'NADE' && me.nades < 5) { me.nades = Math.min(5, me.nades + 2); pk.cd = 400; taken = true; }
        else if (WEAPONS[pk.kind]) { me.weps[me.wepIdx] = pk.kind; pk.cd = 420; taken = true; }
        if (taken) {
          playTone(520, 880, 0.12, 'sine', 0.08);
          send({ type: 'pickup', idx: pk.id, cd: pk.cd });
        }
      }
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const viewW = c.width / dpr, viewH = c.height / dpr;
    const wantZoom = (keys.KeyZ || btn.zoom || me.weps[me.wepIdx] === 'SNIPER') ? 0.78 : 1.0;
    cam.zoom += (wantZoom - cam.zoom) * 0.08;
    const lx = wantZoom < 0.9 ? Math.cos(me.a) * 140 : Math.cos(me.a) * 45;
    const ly = wantZoom < 0.9 ? Math.sin(me.a) * 80 : Math.sin(me.a) * 25;
    cam.x += ((me.x + lx - (viewW / cam.zoom) / 2) - cam.x) * 0.15;
    cam.y += ((me.y - 28 + ly - (viewH / cam.zoom) / 2) - cam.y) * 0.15;
    cam.x = Math.max(0, Math.min(Math.max(0, MAP_W - viewW / cam.zoom), cam.x));
    cam.y = Math.max(0, Math.min(Math.max(0, MAP_H - viewH / cam.zoom), cam.y));

    $('hp1').style.width = me.hp + '%';
    $('f1').style.width = me.fuel + '%';
    $('s1').style.width = me.shdEnergy + '%';
    $('wepName').textContent = WEAPONS[me.weps[me.wepIdx]].name;
    $('nadeCnt').textContent = 'Nades: ' + me.nades;
    $('kd').textContent = 'K: ' + me.kills + ' | D: ' + me.deaths;

    if (modeEl.value === 'online' && frame % 2 === 0) {
      const { name, themeIdx, x, y, vx, vy, a, facing, hp, fuel, shdEnergy, shield, crouch, jetting, meleeT, flash, gunFlash, weps, wepIdx, dead, invuln, kills, deaths } = me;
      send({ type: 'state', s: { name, themeIdx, x: Math.round(x), y: Math.round(y), vx: +vx.toFixed(2), vy: +vy.toFixed(2), a: +a.toFixed(2), facing, hp, fuel, shdEnergy, shield, crouch, jetting, meleeT, flash, gunFlash, weps, wepIdx, dead, invuln, kills, deaths } });
    }
  }

  for (const p of players.values()) if (p.isBot) movePlayer(p, botInput(p));

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i]; b.life--;
    let remove = b.life <= 0;
    for (let step = 0; step < 2 && !remove; step++) {
      b.x += b.vx * 0.5; b.y += b.vy * 0.5;
      if (overlapsWall(b.x, b.y, 2, 2)) {
        if (b.exp) explode(b.x, b.y, 105, b.dmg, b.owner, b.ownerName);
        else addSparks(b.x, b.y, b.color, 5);
        remove = true; break;
      }
      for (const t of players.values()) {
        if (t.id === b.owner || t.dead > 0 || t.invuln > 0) continue;
        const ph = t.crouch ? 30 : 46;
        if (b.x >= t.x - 14 && b.x <= t.x + 14 && b.y >= t.y - ph && b.y <= t.y) {
          if (b.exp) explode(b.x, b.y, 105, b.dmg, b.owner, b.ownerName);
          else if (b.owner === myId || t.isBot) hitTarget(t, b.dmg, b.vx > 0 ? 3.5 : -3.5, b.owner, b.ownerName);
          remove = true; break;
        }
      }
    }
    if (remove) bullets.splice(i, 1);
  }

  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i]; g.vy += 0.36; g.x += g.vx;
    if (overlapsWall(g.x, g.y, 5, 5)) { g.x -= g.vx; g.vx *= -0.55; }
    g.y += g.vy;
    if (overlapsWall(g.x, g.y, 5, 5)) { g.y -= g.vy; g.vy *= -0.5; g.vx *= 0.78; }
    if (--g.fuse <= 0) { explode(g.x, g.y, 130, 85, g.owner, g.ownerName); grenades.splice(i, 1); }
  }

  for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.x += p.vx; p.y += p.vy; p.vy += 0.15; if (--p.life <= 0) sparks.splice(i, 1); }
  for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.r += (r.maxR - r.r) * 0.25; if (--r.life <= 0) rings.splice(i, 1); }
  for (let i = slashes.length - 1; i >= 0; i--) { if (--slashes[i].life <= 0) slashes.splice(i, 1); }
  if (shake > 0) shake *= 0.85;
}

/* ---------- আঁকা (Dune Art + Soldier) ---------- */
function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }

function buildBg() {
  const b = document.createElement('canvas'); b.width = 1600; b.height = 900;
  const g = b.getContext('2d'), grdY = 780;
  const sky = g.createLinearGradient(0, 0, 0, grdY);
  sky.addColorStop(0, '#2b1a4a'); sky.addColorStop(0.5, '#7a2e6b'); sky.addColorStop(1, '#ffad6b');
  g.fillStyle = sky; g.fillRect(0, 0, 1600, 900);
  g.fillStyle = '#ffe9b0'; circle(g, 1220, 310, 62);
  g.fillStyle = '#6b3a5b';
  for (const [x, w, h] of [[100, 260, 230], [720, 220, 180], [1240, 240, 200]]) {
    g.beginPath(); g.moveTo(x, grdY); g.lineTo(x + 28, grdY - h); g.lineTo(x + w - 28, grdY - h); g.lineTo(x + w, grdY); g.fill();
  }
  for (const [base, color, f] of [[550, '#b5583a', 0.008], [640, '#d07a45', 0.015]]) {
    g.fillStyle = color; g.beginPath(); g.moveTo(0, grdY);
    for (let x = 0; x <= 1600; x += 24) g.lineTo(x, base + Math.sin(x * f + base) * 28);
    g.lineTo(1600, grdY); g.fill();
  }
  g.fillStyle = '#4f7040';
  for (const [x, s] of [[80, 1], [210, 0.7], [460, 0.9], [660, 0.6], [890, 1.1], [1160, 0.75], [1420, 0.95]]) {
    g.fillRect(x - 5 * s, grdY - 60 * s, 10 * s, 60 * s);
    g.fillRect(x - 20 * s, grdY - 40 * s, 18 * s, 7 * s); g.fillRect(x - 20 * s, grdY - 54 * s, 7 * s, 16 * s);
    g.fillRect(x + 5 * s, grdY - 28 * s, 16 * s, 7 * s); g.fillRect(x + 14 * s, grdY - 44 * s, 7 * s, 18 * s);
  }
  g.fillStyle = '#a85d34'; g.fillRect(0, grdY, 1600, 120);
  return b;
}

function drawSoldier(s) {
  if (s.dead > 0) return;
  if (s.invuln > 0 && Math.floor(frame / 4) % 2 === 0) ctx.globalAlpha = 0.45;
  const th = THEMES[s.themeIdx], body = s.flash ? '#fff' : th.body;
  const drop = s.crouch ? 12 : 0, cy = chestY(s);
  const step = Math.abs(s.vx) > 0.6 && !s.jetting ? Math.sin(frame * 0.45) * 3 : 0;

  if (s.jetting) {
    ctx.fillStyle = '#7df9ff';
    ctx.beginPath(); ctx.moveTo(s.x - s.facing * 14, s.y - 20);
    ctx.lineTo(s.x - s.facing * 14 - 5, s.y + 6 + Math.random() * 10);
    ctx.lineTo(s.x - s.facing * 14 + 5, s.y + 4); ctx.fill();
  }
  ctx.fillStyle = th.dark;
  ctx.fillRect(s.x - 9, s.y - 17 + drop - Math.max(0, step), 7, 17 - drop);
  ctx.fillRect(s.x + 2, s.y - 17 + drop - Math.max(0, -step), 7, 17 - drop);
  ctx.fillStyle = '#2a2a3a'; ctx.fillRect(s.x - s.facing * 14 - 4, s.y - 38 + drop, 8, 18);
  ctx.fillStyle = body; ctx.fillRect(s.x - 11, s.y - 39 + drop, 22, 24);
  ctx.fillStyle = th.visor; circle(ctx, s.x, s.y - 24 + drop, 2.5);
  ctx.fillStyle = '#cfd8e3'; circle(ctx, s.x, s.y - 46 + drop, 10);
  ctx.fillStyle = '#10141f'; ctx.fillRect(s.x - 6 + s.facing * 3, s.y - 49 + drop, 12, 6);
  ctx.fillStyle = th.visor; ctx.fillRect(s.x - 4 + s.facing * 3, s.y - 47 + drop, 8, 2);

  ctx.save();
  ctx.translate(s.x, cy); ctx.rotate(s.a);
  if (s.facing < 0) ctx.scale(1, -1);
  const wKey = s.weps[s.wepIdx], len = wKey === 'SNIPER' ? 32 : (wKey === 'DUAL' ? 20 : 26);
  ctx.fillStyle = wKey === 'SNIPER' ? '#00f5d4' : (wKey === 'ROCKET' ? '#ff595e' : '#3a3f55');
  ctx.fillRect(2, -4, len, 7); ctx.fillRect(9, 2, 6, 8);
  ctx.fillStyle = th.visor; ctx.fillRect(len - 3, -2, 4, 3);
  ctx.fillStyle = body; ctx.fillRect(0, -3, 13, 6);
  if (s.gunFlash) { ctx.fillStyle = '#e0fffa'; circle(ctx, len + 7, 0, 6); }
  ctx.restore();

  if (s.shield) {
    ctx.strokeStyle = '#7df9ff'; ctx.fillStyle = 'rgba(125,249,255,0.16)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(s.x, s.y - 26 + drop / 2, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(s.name, s.x, s.y - 62 + drop);
  if (s.id !== myId) {
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(s.x - 16, s.y - 58 + drop, 32, 4);
    ctx.fillStyle = '#ff595e'; ctx.fillRect(s.x - 16, s.y - 58 + drop, 32 * (s.hp / 100), 4);
  }
}

function render() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const viewW = c.width / dpr, viewH = c.height / dpr;
  if (bgCanvas) ctx.drawImage(bgCanvas, -(cam.x * 0.25) % 400, 0, viewW + 400, viewH);

  ctx.save();
  ctx.scale(cam.zoom, cam.zoom);
  const jx = (Math.random() - 0.5) * shake, jy = (Math.random() - 0.5) * shake;
  ctx.translate(-cam.x + jx, -cam.y + jy);

  for (const w of WALLS) {
    if (w.ground) { ctx.fillStyle = '#c4824a'; ctx.fillRect(w.x, w.y, w.w, w.h); }
    else {
      ctx.fillStyle = '#465368'; ctx.fillRect(w.x, w.y, w.w, w.h);
      if (w.w > 40) {
        ctx.fillStyle = '#ffd166';
        for (let x = w.x; x < w.x + w.w; x += 20) ctx.fillRect(x, w.y, 10, 4);
      }
    }
  }

  for (const pk of pickups) {
    if (pk.cd > 0) continue;
    const bob = Math.sin(frame * 0.08 + pk.id) * 3;
    ctx.fillStyle = pk.kind === 'MEDKIT' ? '#2ec4b6' : (pk.kind === 'NADE' ? '#ff5fa2' : '#ffd166');
    circle(ctx, pk.x, pk.y + bob, 12);
    ctx.fillStyle = '#140d22'; ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(pk.kind === 'MEDKIT' ? '+HP' : pk.kind.slice(0, 4), pk.x, pk.y + bob + 3);
  }

  for (const p of players.values()) drawSoldier(p);
  for (const b of bullets) { ctx.fillStyle = b.color; circle(ctx, b.x, b.y, b.exp ? 5 : 3.5); }
  for (const g of grenades) { ctx.fillStyle = g.fuse < 20 && Math.floor(frame / 3) % 2 ? '#fff' : '#ff5fa2'; circle(ctx, g.x, g.y, 6); }
  for (const sl of slashes) { ctx.strokeStyle = 'rgba(255,255,255,' + (sl.life / 8) + ')'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(sl.x, sl.y, 18, sl.ang - 0.8, sl.ang + 0.8); ctx.stroke(); }
  for (const p of sparks) { ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, 4, 4); }
  for (const r of rings) { ctx.strokeStyle = 'rgba(255,190,90,' + (r.life / 16) + ')'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();

  if (mouse.used) {
    ctx.strokeStyle = 'rgba(0,245,212,0.85)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mouse.x - 14, mouse.y); ctx.lineTo(mouse.x + 14, mouse.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mouse.x, mouse.y - 14); ctx.lineTo(mouse.x, mouse.y + 14); ctx.stroke();
  }
}

function renderScoreboard(title) {
  sbTitleEl.textContent = title;
  const list = Array.from(players.values()).sort((a, b) => b.kills - a.kills);
  sbListEl.innerHTML = list.map((p, i) => '<div class="sb-row"><span style="color:' + THEMES[p.themeIdx].body + ';font-weight:700">' + (i + 1) + '. ' + p.name + '</span><span>K: ' + p.kills + ' / D: ' + p.deaths + '</span></div>').join('');
}

/* ---------- ইনপুট ও জয়স্টিক ---------- */
function fit() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = Math.round(wrapEl.clientWidth * dpr);
  c.height = Math.round(wrapEl.clientHeight * dpr);
}
addEventListener('resize', fit);

function joystick(el, out) {
  const knob = el.firstElementChild; let id = null;
  const set = (x, y) => { out.x = x; out.y = y; knob.style.transform = 'translate(' + x * 36 + 'px,' + y * 36 + 'px)'; };
  const drag = e => {
    if (e.pointerId !== id) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left - r.width / 2) / (r.width / 2.6), y = (e.clientY - r.top - r.height / 2) / (r.height / 2.6);
    const len = Math.max(1, Math.hypot(x, y)); set(x / len, y / len);
  };
  const end = e => { if (e.pointerId === id) { id = null; out.on = false; set(0, 0); } };
  el.addEventListener('pointerdown', e => { e.preventDefault(); initAudio(); id = e.pointerId; el.setPointerCapture(id); out.on = true; mouse.used = false; drag(e); });
  el.addEventListener('pointermove', drag); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
joystick($('moveStick'), move);
joystick($('aimStick'), aim);

document.querySelectorAll('.tbtn').forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => {
    e.preventDefault(); initAudio();
    if (k === 'zoom') btn.zoom = !btn.zoom;
    else btn[k] = true;
  });
  const up = () => { if (k === 'shield') btn.shield = false; };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
});

addEventListener('keydown', e => {
  if (e.target === roomEl || e.target === pnameEl) return;
  initAudio(); keys[e.code] = true;
  if (e.code === 'KeyQ') btn.swap = true;
  if (e.code === 'KeyG') btn.nade = true;
  if (e.code === 'KeyF' || e.code === 'KeyE') btn.melee = true;
  if (e.code === 'Tab') { e.preventDefault(); scoreboardEl.classList.add('show'); renderScoreboard('SCOREBOARD'); }
});
addEventListener('keyup', e => {
  keys[e.code] = false;
  if (e.code === 'Tab' && !matchOver) scoreboardEl.classList.remove('show');
});

function point(e) {
  if (e.pointerType !== 'mouse') return;
  const r = c.getBoundingClientRect();
  mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.used = true;
}
c.addEventListener('pointermove', point);
c.addEventListener('pointerdown', e => { initAudio(); point(e); if (e.pointerType === 'mouse') { if (e.button === 0) mouse.down = true; if (e.button === 2) btn.nade = true; } });
addEventListener('pointerup', e => { if (e.pointerType === 'mouse' && e.button === 0) mouse.down = false; });
c.addEventListener('contextmenu', e => e.preventDefault());

setInterval(() => {
  if (modeEl.value === 'bot' && !matchOver && timeLeft > 0) {
    timeLeft--; $('tm').textContent = timeLeft;
    if (timeLeft === 0) { matchOver = true; renderScoreboard('TIME UP — FINAL SCORE'); scoreboardEl.classList.add('show'); }
  }
}, 1000);

function loop() { update(); render(); requestAnimationFrame(loop); }
bgCanvas = buildBg(); fit(); resetLocalMatch(); setupBots(); loop();
</script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(HTML);
});

const wss = new WebSocket.Server({ server });

function broadcastRoom(room, obj, excludeId) {
  const payload = JSON.stringify(obj);
  for (const [cid, client] of room.clients.entries()) {
    if (cid !== excludeId && client.readyState === WebSocket.OPEN) client.send(payload);
  }
}

wss.on('connection', (ws) => {
  let myRoomName = null;
  const myId = 'p_' + Math.random().toString(36).slice(2, 8);

  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.type === 'join') {
      const rName = (m.room || 'DUNE1').toUpperCase();
      if (!rooms.has(rName)) {
        const nr = { clients: new Map(), timer: 180, over: false, interval: null };
        nr.interval = setInterval(() => {
          if (!nr.over && nr.timer > 0) {
            nr.timer--;
            broadcastRoom(nr, { type: 'tick', t: nr.timer }, null);
            if (nr.timer === 0) { nr.over = true; broadcastRoom(nr, { type: 'end' }, null); }
          }
        }, 1000);
        rooms.set(rName, nr);
      }
      const room = rooms.get(rName);
      if (room.clients.size >= 8) { ws.close(); return; }
      myRoomName = rName;
      const colorIdx = room.clients.size;
      room.clients.set(myId, ws);
      ws.send(JSON.stringify({ type: 'init', id: myId, name: m.name || 'Soldier', colorIdx, room: rName, count: room.clients.size, timer: room.timer }));
      broadcastRoom(room, { type: 'roster', room: rName, count: room.clients.size }, myId);
    } else if (myRoomName && rooms.has(myRoomName)) {
      const room = rooms.get(myRoomName);
      if (m.type === 'restart') { room.timer = 180; room.over = false; broadcastRoom(room, { type: 'restart' }, null); }
      else if (m.type === 'kill') broadcastRoom(room, m, null);
      else broadcastRoom(room, { ...m, id: myId }, myId);
    }
  });

  ws.on('close', () => {
    if (myRoomName && rooms.has(myRoomName)) {
      const room = rooms.get(myRoomName);
      room.clients.delete(myId);
      broadcastRoom(room, { type: 'leave', id: myId }, myId);
      broadcastRoom(room, { type: 'roster', room: myRoomName, count: room.clients.size }, myId);
      if (room.clients.size === 0) { clearInterval(room.interval); rooms.delete(myRoomName); }
    }
  });
});

server.listen(PORT, () => console.log('Dune Protocol running on port ' + PORT));