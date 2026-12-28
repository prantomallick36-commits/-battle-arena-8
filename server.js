const http = require('http');
const WebSocket = require('ws');

const PORT = process.env.PORT || 10000;
const rooms = new Map();

const HTML = `<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover" />
<title>Mini Militia Web — Outpost</title>
<style>
  *{box-sizing:border-box;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
  html,body{margin:0;padding:0;width:100%;height:100vh;height:100dvh;overflow:hidden;background:#161d17;color:#eef5ed;font-family:system-ui,sans-serif;overscroll-behavior:none}
  .app{display:flex;flex-direction:column;width:100%;height:100%}
  .top{width:100%;padding:6px 10px;background:#1e261f;border-bottom:1px solid #3c4d3e;display:flex;flex-wrap:wrap;gap:6px;justify-content:space-between;align-items:center;z-index:6}
  .status{font-size:11px;color:#a3e635}
  .bar{display:flex;gap:5px;flex-wrap:wrap;align-items:center}
  select,input,button{background:#2a362b;color:#fff;border:1px solid #4d614f;padding:5px 8px;border-radius:7px;font-size:13px;outline:none}
  button{cursor:pointer}
  button.primary{background:linear-gradient(#65a30d,#3f6212);border-color:#a3e635;font-weight:700}

  .wrap{position:relative;flex:1;width:100%;overflow:hidden;background:#1c241d}
  canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:crosshair}

  /* HUD */
  .hud{position:absolute;top:8px;left:10px;right:10px;display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none;z-index:3}
  .bars{width:185px;background:rgba(15,20,16,.82);padding:6px 8px;border-radius:9px;border:1px solid rgba(163,230,53,.3)}
  .hpbox,.fuel,.shdbox{background:#263027;border-radius:99px;overflow:hidden}
  .hpbox{height:11px}
  .fuel{height:5px;margin-top:4px}
  .shdbox{height:4px;margin-top:3px}
  .hp{height:100%;width:100%;background:linear-gradient(90deg,#84cc16,#22c55e);transition:width .1s}
  .fuel i{display:block;height:100%;width:100%;background:#38bdf8}
  .shdbox i{display:block;height:100%;width:100%;background:#facc15}
  .wep-txt{font-size:11px;font-weight:700;color:#fde047;margin-top:4px;display:flex;justify-content:space-between}

  .center-hud{background:rgba(15,20,16,.82);padding:4px 12px;border-radius:9px;text-align:center;border:1px solid rgba(163,230,53,.3)}
  .tm{font-weight:900;font-size:18px;color:#fff}
  .kd{font-size:11px;color:#bef264}

  .killfeed{position:absolute;top:8px;right:10px;display:flex;flex-direction:column;gap:4px;align-items:flex-end;pointer-events:none;z-index:3}
  .kf-item{background:rgba(12,16,13,.8);padding:3px 8px;border-radius:6px;font-size:11px;border-left:3px solid #ef4444}

  /* মোবাইল কন্ট্রোল */
  .pad{width:100%;padding:10px 14px;background:#141a15;border-top:1px solid #2e3b30;display:flex;justify-content:space-between;align-items:center;gap:8px;z-index:5}
  .stick{width:116px;height:116px;flex:none;border-radius:50%;background:rgba(132,204,22,.16);border:2px solid #84cc16;position:relative;touch-action:none}
  .knob{position:absolute;left:32px;top:32px;width:48px;height:48px;border-radius:50%;background:#84cc16;pointer-events:none}
  .stick.aim{border-color:#ef4444;background:rgba(239,68,68,.14)}
  .stick.aim .knob{background:#ef4444}
  .btns{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;max-width:200px}
  .tbtn{width:48px;height:48px;border-radius:50%;font-weight:700;font-size:10px;touch-action:none;padding:0;background:#242e25;border:1px solid #526654}
  .tbtn.nade{border-color:#f97316;color:#fdba74}
  .tbtn.melee{border-color:#eab308;color:#fde047}
  .tbtn.shd{border-color:#38bdf8;color:#7dd3fc}

  .help-pc{position:absolute;bottom:8px;left:10px;font-size:11px;color:rgba(255,255,255,.65);background:rgba(0,0,0,.45);padding:3px 9px;border-radius:6px;pointer-events:none;z-index:3}

  /* স্কোরবোর্ড */
  .scoreboard{display:none;position:absolute;inset:0;background:rgba(10,14,11,.88);z-index:10;flex-direction:column;align-items:center;justify-content:center;padding:20px}
  .scoreboard.show{display:flex}
  .sb-box{width:100%;max-width:420px;background:#1d261e;border:2px solid #65a30d;border-radius:14px;padding:16px}
  .sb-row{display:flex;justify-content:space-between;padding:7px 8px;border-bottom:1px solid #2e3b30;font-size:14px}

  @media (hover:hover) and (pointer:fine) and (min-width:769px){
    .pad{display:none}
  }
  @media (pointer:coarse){
    .help-pc{display:none}
  }
  @media (orientation:landscape) and (max-height:600px) and (pointer:coarse){
    .top{position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:7;width:auto;padding:3px 8px;border-radius:10px;border:1px solid #4d614f;opacity:.88}
    .top .info{display:none}
    .wrap{position:fixed;inset:0}
    .pad{position:fixed;left:0;right:0;bottom:0;background:transparent;border:none;padding:8px 18px;align-items:flex-end;pointer-events:none;z-index:5}
    .stick,.tbtn{pointer-events:auto;opacity:.78}
    .stick{width:106px;height:106px}
    .knob{left:28px;top:28px;width:44px;height:44px}
    .tbtn{width:44px;height:44px;font-size:9px}
    .btns{max-width:270px}
  }
</style>
</head>
<body>
<div class="app" id="appRoot">
  <div class="top">
    <div class="info"><strong>DOODLE ARENA • OUTPOST</strong><div id="status" class="status">Mode: VS Bots</div></div>
    <div class="bar">
      <input id="pname" value="Sarge" maxlength="10" style="width:72px" placeholder="Name" />
      <select id="mode"><option value="bot">VS Bots</option><option value="online">Online Room</option></select>
      <input id="room" value="OUTPOST" maxlength="10" style="width:78px" />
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
        <div class="wep-txt"><span id="wepName">AK-47 (25)</span><span id="nadeCnt">Nades: 3</span></div>
      </div>

      <div class="center-hud">
        <div id="tm" class="tm">180</div>
        <div id="kd" class="kd">K: 0 | D: 0</div>
      </div>

      <div style="width:120px"></div>
    </div>

    <div id="killfeed" class="killfeed"></div>
    <div class="help-pc">PC: WASD Move+Jet | S Crouch | Mouse Aim & Click Shoot | R Reload | R-Click/G Nade | F Melee | Shift/L Shield | Q Swap | Z Zoom | Tab Score</div>

    <div id="scoreboard" class="scoreboard">
      <div class="sb-box">
        <h3 style="margin:0 0 10px;text-align:center;color:#a3e635" id="sbTitle">MATCH OVER</h3>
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
      <button class="tbtn" data-k="reload">RLD</button>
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
  if (wKey === 'SNIPER') { playTone(500, 75, 0.25, 'sawtooth', 0.14); playNoise(0.14, 0.15); }
  else if (wKey === 'SHOTGUN') { playNoise(0.18, 0.18); playTone(180, 45, 0.15, 'triangle', 0.12); }
  else if (wKey === 'ROCKET') { playTone(150, 40, 0.3, 'sawtooth', 0.13); playNoise(0.22, 0.12); }
  else if (wKey === 'DUAL') { playTone(620, 210, 0.06, 'square', 0.05); }
  else { playTone(380, 110, 0.09, 'sawtooth', 0.07); }
}

/* ---------- Mini Militia Outpost ম্যাপ ও অস্ত্র ---------- */
const MAP_W = 2200, MAP_H = 1100;
const THEMES = [
  { suit: '#556b2f', dark: '#36451e', helm: '#6b8e23', band: '#ef4444' },
  { suit: '#3f5161', dark: '#232e38', helm: '#526a80', band: '#38bdf8' },
  { suit: '#6e473b', dark: '#452b23', helm: '#8c5a4a', band: '#facc15' },
  { suit: '#4a4e69', dark: '#2b2d42', helm: '#6c7194', band: '#a855f7' },
  { suit: '#3d5a45', dark: '#243629', helm: '#537a5e', band: '#f97316' },
  { suit: '#5c4d3c', dark: '#382e24', helm: '#7a6650', band: '#22c55e' }
];

// Outpost অনুপ্রাণিত বাঙ্কার, টাওয়ার এবং নিচের সুড়ঙ্গ (Tunnel)
const WALLS = [
  // সীমানা ও মেঝে
  { x: 0, y: MAP_H - 44, w: MAP_W, h: 44, dirt: true },
  { x: 0, y: 0, w: MAP_W, h: 28, dirt: true },
  { x: 0, y: 0, w: 28, h: MAP_H, dirt: true },
  { x: MAP_W - 28, y: 0, w: 28, h: MAP_H, dirt: true },

  // ভূগর্ভস্থ সুড়ঙ্গের ছাদ (বাম, মাঝ ও ডানে ওঠার ফাঁকা পথ)
  { x: 28, y: 860, w: 320, h: 26, stone: true },
  { x: 500, y: 860, w: 480, h: 26, stone: true },
  { x: 1220, y: 860, w: 480, h: 26, stone: true },
  { x: 1852, y: 860, w: 320, h: 26, stone: true },

  // বাম বেস বাঙ্কার
  { x: 120, y: 660, w: 260, h: 22 },
  { x: 120, y: 470, w: 210, h: 22 },
  { x: 330, y: 470, w: 24, h: 120 },
  { x: 140, y: 290, w: 180, h: 20 },

  // ডান বেস বাঙ্কার
  { x: 1820, y: 660, w: 260, h: 22 },
  { x: 1870, y: 470, w: 210, h: 22 },
  { x: 1846, y: 470, w: 24, h: 120 },
  { x: 1880, y: 290, w: 180, h: 20 },

  // মাঝখানের বড় টাওয়ার ও সেতু
  { x: 560, y: 620, w: 220, h: 22 },
  { x: 1420, y: 620, w: 220, h: 22 },
  { x: 930, y: 540, w: 340, h: 24 },
  { x: 830, y: 340, w: 540, h: 24 },
  { x: 1060, y: 170, w: 80, h: 170, stone: true },
  { x: 560, y: 390, w: 160, h: 20 },
  { x: 1480, y: 390, w: 160, h: 20 },

  // মিলিটারি ক্রেট (কভার বক্স)
  { x: 700, y: 986, w: 66, h: 70, crate: true },
  { x: 1434, y: 986, w: 66, h: 70, crate: true },
  { x: 1070, y: 790, w: 60, h: 70, crate: true }
];

// মিনি মিলিশিয়া পেসিং (ধীর ও কৌশলগত)
const WEAPONS = {
  AK47:    { name: 'AK-47',    cd: 11, spd: 14.5, dmg: 14, count: 1, spread: 0.04, clip: 24, rld: 65, color: '#fde047', exp: false },
  DUAL:    { name: 'Dual Uzi', cd: 7,  spd: 13.5, dmg: 9,  count: 1, spread: 0.11, clip: 36, rld: 60, color: '#fb923c', exp: false },
  SHOTGUN: { name: 'Shotgun',  cd: 34, spd: 13.0, dmg: 10, count: 5, spread: 0.24, clip: 6,  rld: 75, color: '#facc15', exp: false },
  SNIPER:  { name: 'M93BA',    cd: 48, spd: 23.0, dmg: 68, count: 1, spread: 0.0,  clip: 5,  rld: 85, color: '#4ade80', exp: false },
  ROCKET:  { name: 'SMAW',     cd: 55, spd: 9.5,  dmg: 65, count: 1, spread: 0.02, clip: 3,  rld: 95, color: '#ef4444', exp: true  }
};

const PICKUP_SPOTS = [
  { x: 230, y: 635, kind: 'SHOTGUN' }, { x: 1970, y: 635, kind: 'SHOTGUN' },
  { x: 1100, y: 315, kind: 'SNIPER' },
  { x: 640, y: 365, kind: 'DUAL' },    { x: 1560, y: 365, kind: 'DUAL' },
  { x: 1100, y: 1030, kind: 'ROCKET' },
  { x: 220, y: 445, kind: 'MEDKIT' },  { x: 1980, y: 445, kind: 'MEDKIT' },
  { x: 1100, y: 515, kind: 'MEDKIT' },
  { x: 733, y: 960, kind: 'NADE' },    { x: 1467, y: 960, kind: 'NADE' }
];

const SPAWNS = [
  { x: 180, y: 1040 }, { x: 2020, y: 1040 },
  { x: 230, y: 650 },  { x: 1970, y: 650 },
  { x: 650, y: 610 },  { x: 1550, y: 610 },
  { x: 1100, y: 530 }
];

let ws = null, myId = 'local_' + Math.floor(Math.random() * 9999);
let players = new Map(), pickups = [], bullets = [], grenades = [], sparks = [], rings = [], slashes = [];
let timeLeft = 180, matchOver = false, shake = 0, frame = 0;
let cam = { x: 500, y: 450, zoom: 1 }, bgCanvas = null, worldScale = 1;

const move = { x: 0, y: 0 }, aim = { x: 0, y: 0, on: false };
const keys = {}, btn = { nade: false, melee: false, shield: false, swap: false, zoom: false, reload: false };
const mouse = { x: 0, y: 0, used: false, down: false };

const mk = (id, name, themeIdx, isBot) => {
  const sp = SPAWNS[Math.floor(Math.random() * SPAWNS.length)];
  return {
    id, name, themeIdx: themeIdx % THEMES.length, isBot: !!isBot,
    x: sp.x, y: sp.y, vx: 0, vy: 0, a: 0, facing: 1,
    hp: 100, fuel: 100, shdEnergy: 100, shield: false, crouch: false, onGround: false, jetting: false,
    nades: 3, weps: ['AK47', 'DUAL'], ammo: [24, 36], wepIdx: 0, reloadT: 0,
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
    const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 3.5;
    sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 14 + Math.random() * 10, color });
  }
}

/* ---------- ম্যাচ ও অনলাইন ---------- */
function send(data) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(data)); }

function setupBots() {
  players.clear();
  players.set(myId, mk(myId, (pnameEl.value || 'Sarge').trim(), 0, false));
  const botNames = ['Ghost', 'Ranger', 'Viper'];
  for (let i = 0; i < 3; i++) players.set('bot_' + i, mk('bot_' + i, botNames[i], i + 1, true));
  statusEl.textContent = 'Mode: VS Bots (3 Bots)';
}

function connectOnline() {
  const sock = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  ws = sock;
  statusEl.textContent = 'Connecting...';
  sock.onopen = () => send({ type: 'join', room: (roomEl.value || 'OUTPOST').trim().toUpperCase(), name: (pnameEl.value || 'Soldier').trim() });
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
    else if (m.type === 'shot' && m.id !== myId) { for (const b of m.bullets) bullets.push(b); sfxShoot(m.wKey); }
    else if (m.type === 'nade' && m.id !== myId) grenades.push(m.g);
    else if (m.type === 'melee' && m.id !== myId) { slashes.push({ x: m.x, y: m.y, ang: m.ang, life: 8 }); playTone(280, 110, 0.08, 'triangle', 0.07); }
    else if (m.type === 'pickup' && m.id !== myId) { if (pickups[m.idx]) pickups[m.idx].cd = m.cd; }
    else if (m.type === 'dmg') {
      const target = players.get(m.targetId);
      if (target && target.id === myId) applyDamage(target, m.dmg, m.kx, m.byId, m.byName);
    }
    else if (m.type === 'kill') {
      const killer = players.get(m.byId);
      if (killer) killer.kills++;
      addKillFeed(m.byName + ' killed ' + m.victimName);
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
    p.weps = ['AK47', 'DUAL']; p.ammo = [24, 36]; p.wepIdx = 0; p.reloadT = 0;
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

/* ---------- ফিজিক্স ও লজিক (Mini Militia গতি) ---------- */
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
      s.ammo[s.wepIdx] = WEAPONS[s.weps[s.wepIdx]].clip; s.reloadT = 0;
    }
    return;
  }

  if (k.down) s.crouch = true;
  else if (s.crouch && !overlapsWall(s.x, s.y, 13, 46)) s.crouch = false;

  s.shield = !!k.shield && s.shdEnergy > 2;
  if (s.shield) s.shdEnergy = Math.max(0, s.shdEnergy - 1.1);
  else s.shdEnergy = Math.min(100, s.shdEnergy + 0.4);

  const ph = s.crouch ? 30 : 46, hw = 14;
  s.a = k.angle; s.facing = Math.cos(s.a) >= 0 ? 1 : -1;

  // মিনি মিলিশিয়ার মতো নিয়ন্ত্রিত হাঁটার গতি
  const accel = s.crouch ? 0.34 : 0.62;
  const maxVx = s.crouch ? 2.1 : 3.7;
  s.vx += (k.mx || 0) * accel;
  s.vx = Math.max(-maxVx, Math.min(maxVx, s.vx * 0.82));

  // মিনি মিলিশিয়ার মতো ভাসমান জেটপ্যাক
  s.jetting = !!k.jet && s.fuel > 1;
  if (s.jetting) {
    s.vy -= 0.56;
    s.fuel = Math.max(0, s.fuel - 0.72);
    if (Math.random() < 0.6) sparks.push({ x: s.x - s.facing * 9, y: s.y - 12, vx: (Math.random() - 0.5) * 1.4, vy: 2 + Math.random() * 1.8, life: 12, color: '#e2e8f0' });
  } else {
    s.fuel = Math.min(100, s.fuel + (s.onGround ? 0.85 : 0.38));
  }
  s.vy = Math.max(-5.5, Math.min(7.2, s.vy + 0.27));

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
  if (s.hurtTimer > 210 && s.hp < 100 && frame % 5 === 0) s.hp++;

  // রিলোড লজিক
  if (s.reloadT > 0) {
    s.reloadT--;
    if (s.reloadT === 0) s.ammo[s.wepIdx] = WEAPONS[s.weps[s.wepIdx]].clip;
  }
  if (k.reload && s.reloadT === 0 && s.ammo[s.wepIdx] < WEAPONS[s.weps[s.wepIdx]].clip) {
    s.reloadT = WEAPONS[s.weps[s.wepIdx]].rld;
    playTone(220, 340, 0.1, 'triangle', 0.05);
  }
  if (k.swap) { s.wepIdx = (s.wepIdx + 1) % s.weps.length; s.reloadT = 0; }
  if (k.fire) shootWeapon(s);
  if (k.nade) throwNade(s);
  if (k.melee) doMelee(s);
}

function shootWeapon(s) {
  if (s.fireCd > 0 || s.reloadT > 0 || s.dead > 0) return;
  const wKey = s.weps[s.wepIdx], w = WEAPONS[wKey];
  if (s.ammo[s.wepIdx] <= 0) { s.reloadT = w.rld; return; }

  s.ammo[s.wepIdx]--;
  if (s.ammo[s.wepIdx] === 0) s.reloadT = w.rld;
  s.fireCd = w.cd; s.gunFlash = 3;

  const cy = chestY(s), mx = s.x + Math.cos(s.a) * 26, my = cy + Math.sin(s.a) * 26;
  const out = [];
  for (let i = 0; i < w.count; i++) {
    const spread = s.crouch ? w.spread * 0.35 : w.spread;
    const a = s.a + (Math.random() - 0.5) * spread;
    const b = { x: mx, y: my, vx: Math.cos(a) * w.spd, vy: Math.sin(a) * w.spd, dmg: w.dmg, color: w.color, exp: w.exp, owner: s.id, ownerName: s.name, life: 70 };
    bullets.push(b); out.push(b);
  }
  addSparks(mx, my, '#fde047', 3);
  if (s.id === myId || Math.hypot(s.x - cam.x - 450, s.y - cam.y - 250) < 900) sfxShoot(wKey);
  if (s.id === myId) send({ type: 'shot', wKey, bullets: out });
}

function throwNade(s) {
  if (s.nadeCd > 0 || s.nades <= 0 || s.dead > 0) return;
  s.nadeCd = 50; s.nades--;
  const g = { x: s.x + Math.cos(s.a) * 16, y: chestY(s) + Math.sin(s.a) * 16, vx: Math.cos(s.a) * 8.2, vy: Math.sin(s.a) * 8.2 - 1.5, owner: s.id, ownerName: s.name, fuse: 90 };
  grenades.push(g);
  playTone(320, 480, 0.08, 'sine', 0.06);
  if (s.id === myId) send({ type: 'nade', g });
}

function doMelee(s) {
  if (s.meleeCd > 0 || s.dead > 0) return;
  s.meleeCd = 30; s.meleeT = 10;
  const hx = s.x + Math.cos(s.a) * 30, hy = chestY(s) + Math.sin(s.a) * 30;
  slashes.push({ x: hx, y: hy, ang: s.a, life: 8 });
  playTone(280, 110, 0.08, 'triangle', 0.08);
  if (s.id === myId) send({ type: 'melee', x: hx, y: hy, ang: s.a });

  for (const t of players.values()) {
    if (t.id === s.id || t.dead > 0 || t.invuln > 0) continue;
    if (Math.hypot(t.x - hx, (t.y - 22) - hy) < 42) hitTarget(t, 45, Math.cos(s.a) * 6, s.id, s.name);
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
  addSparks(t.x, chestY(t), t.shield ? '#38bdf8' : '#ef4444', 8);

  if (t.hp === 0) {
    t.dead = 160; t.deaths++;
    addSparks(t.x, chestY(t), '#ef4444', 20);
    if (modeEl.value === 'online') send({ type: 'kill', byId: byId || 'unknown', byName: byName || 'Someone', victimName: t.name });
    else {
      const killer = players.get(byId);
      if (killer) killer.kills++;
      addKillFeed((byName || 'Someone') + ' killed ' + t.name);
    }
  }
}

function explode(x, y, radius, maxDmg, ownerId, ownerName) {
  rings.push({ x, y, r: 8, maxR: radius, life: 16 });
  addSparks(x, y, '#fde047', 22); addSparks(x, y, '#f97316', 16);
  playNoise(0.3, 0.2); playTone(110, 30, 0.32, 'sawtooth', 0.14);
  const me = players.get(myId);
  if (me && Math.hypot(me.x - x, me.y - y) < 480) shake = Math.max(shake, 11);
  for (const t of players.values()) {
    if (t.dead > 0 || t.invuln > 0) continue;
    const d = Math.hypot(t.x - x, (t.y - 22) - y);
    if (d < radius && (ownerId === myId || t.isBot)) {
      hitTarget(t, Math.round(maxDmg * (1 - d / radius)), (t.x >= x ? 1 : -1) * 5.5, ownerId, ownerName);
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
    if (Math.hypot(aim.x, aim.y) > 0.22) angle = Math.atan2(aim.y, aim.x);
    if (Math.hypot(aim.x, aim.y) > 0.72) fire = true;
  } else if (mouse.used) {
    const worldMX = cam.x + mouse.x / worldScale, worldMY = cam.y + mouse.y / worldScale;
    angle = Math.atan2(worldMY - chestY(me), worldMX - me.x);
    if (mouse.down) fire = true;
  } else if (mx) angle = mx > 0 ? 0 : Math.PI;

  const res = {
    mx, jet, down, angle, fire,
    shield: btn.shield || !!keys.KeyL || !!keys.ShiftLeft,
    nade: btn.nade || !!keys.KeyG,
    melee: btn.melee || !!keys.KeyF || !!keys.KeyE,
    swap: btn.swap, reload: btn.reload || !!keys.KeyR
  };
  btn.nade = false; btn.melee = false; btn.swap = false; btn.reload = false;
  return res;
}

function botInput(b) {
  let target = null, bestD = 9999;
  for (const p of players.values()) {
    if (p.id === b.id || p.dead > 0) continue;
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (d < bestD) { bestD = d; target = p; }
  }
  if (!target) return { mx: 0, jet: false, down: false, angle: b.a, fire: false, nade: false, melee: false, shield: false, swap: false, reload: false };
  const dx = target.x - b.x, dy = (target.y - 22) - (b.y - 24);
  const aheadX = b.x + (dx > 0 ? 28 : -28);
  const ceil = overlapsWall(b.x, b.y - 54, 10, 10);
  const los = hasLOS(b.x, b.y - 24, target.x, target.y - 22);
  return {
    mx: Math.abs(dx) > 210 ? Math.sign(dx) : (Math.abs(dx) < 80 ? -Math.sign(dx) : 0),
    jet: !ceil && (dy < -55 || !!overlapsWall(aheadX, b.y - 10, 8, 24)) && b.fuel > 15,
    down: false,
    angle: Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.14,
    fire: los && bestD < 520 && Math.random() < 0.08,
    nade: los && bestD < 320 && bestD > 120 && Math.random() < 0.005,
    melee: bestD < 44 && Math.random() < 0.12,
    shield: b.hp < 40 && b.shdEnergy > 30 && Math.random() < 0.04,
    swap: false, reload: false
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
        else if (WEAPONS[pk.kind]) {
          me.weps[me.wepIdx] = pk.kind;
          me.ammo[me.wepIdx] = WEAPONS[pk.kind].clip;
          me.reloadT = 0; pk.cd = 420; taken = true;
        }
        if (taken) { playTone(520, 880, 0.12, 'sine', 0.08); send({ type: 'pickup', idx: pk.id, cd: pk.cd }); }
      }
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const viewW = c.width / dpr, viewH = c.height / dpr;
    const baseScale = Math.max(viewW / 940, viewH / 530);
    const isSniper = me.weps[me.wepIdx] === 'SNIPER';
    const wantZoom = (keys.KeyZ || btn.zoom || isSniper) ? 0.72 : 1.0;
    cam.zoom += (wantZoom - cam.zoom) * 0.08;
    worldScale = baseScale * cam.zoom;

    const lx = wantZoom < 0.9 ? Math.cos(me.a) * 140 : Math.cos(me.a) * 45;
    const ly = wantZoom < 0.9 ? Math.sin(me.a) * 80 : Math.sin(me.a) * 25;
    cam.x += ((me.x + lx - (viewW / worldScale) / 2) - cam.x) * 0.12;
    cam.y += ((me.y - 28 + ly - (viewH / worldScale) / 2) - cam.y) * 0.12;
    cam.x = Math.max(0, Math.min(Math.max(0, MAP_W - viewW / worldScale), cam.x));
    cam.y = Math.max(0, Math.min(Math.max(0, MAP_H - viewH / worldScale), cam.y));

    $('hp1').style.width = me.hp + '%';
    $('f1').style.width = me.fuel + '%';
    $('s1').style.width = me.shdEnergy + '%';
    const wName = WEAPONS[me.weps[me.wepIdx]].name;
    $('wepName').textContent = me.reloadT > 0 ? wName + ' (Reload...)' : wName + ' (' + me.ammo[me.wepIdx] + ')';
    $('nadeCnt').textContent = 'Nades: ' + me.nades;
    $('kd').textContent = 'K: ' + me.kills + ' | D: ' + me.deaths;

    if (modeEl.value === 'online' && frame % 2 === 0) {
      const { name, themeIdx, x, y, vx, vy, a, facing, hp, fuel, shdEnergy, shield, crouch, jetting, meleeT, flash, gunFlash, weps, ammo, wepIdx, reloadT, dead, invuln, kills, deaths } = me;
      send({ type: 'state', s: { name, themeIdx, x: Math.round(x), y: Math.round(y), vx: +vx.toFixed(2), vy: +vy.toFixed(2), a: +a.toFixed(2), facing, hp, fuel, shdEnergy, shield, crouch, jetting, meleeT, flash, gunFlash, weps, ammo, wepIdx, reloadT, dead, invuln, kills, deaths } });
    }
  }

  for (const p of players.values()) if (p.isBot) movePlayer(p, botInput(p));

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i]; b.life--;
    let remove = b.life <= 0;
    for (let step = 0; step < 2 && !remove; step++) {
      b.x += b.vx * 0.5; b.y += b.vy * 0.5;
      if (overlapsWall(b.x, b.y, 2, 2)) {
        if (b.exp) explode(b.x, b.y, 110, b.dmg, b.owner, b.ownerName);
        else addSparks(b.x, b.y, b.color, 4);
        remove = true; break;
      }
      for (const t of players.values()) {
        if (t.id === b.owner || t.dead > 0 || t.invuln > 0) continue;
        const ph = t.crouch ? 30 : 46;
        if (b.x >= t.x - 14 && b.x <= t.x + 14 && b.y >= t.y - ph && b.y <= t.y) {
          if (b.exp) explode(b.x, b.y, 110, b.dmg, b.owner, b.ownerName);
          else if (b.owner === myId || t.isBot) hitTarget(t, b.dmg, b.vx > 0 ? 2.5 : -2.5, b.owner, b.ownerName);
          remove = true; break;
        }
      }
    }
    if (remove) bullets.splice(i, 1);
  }

  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i]; g.vy += 0.25; g.x += g.vx;
    if (overlapsWall(g.x, g.y, 5, 5)) { g.x -= g.vx; g.vx *= -0.55; }
    g.y += g.vy;
    if (overlapsWall(g.x, g.y, 5, 5)) { g.y -= g.vy; g.vy *= -0.45; g.vx *= 0.78; }
    if (--g.fuse <= 0) { explode(g.x, g.y, 130, 85, g.owner, g.ownerName); grenades.splice(i, 1); }
  }

  for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.x += p.vx; p.y += p.vy; p.vy += 0.1; if (--p.life <= 0) sparks.splice(i, 1); }
  for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.r += (r.maxR - r.r) * 0.25; if (--r.life <= 0) rings.splice(i, 1); }
  for (let i = slashes.length - 1; i >= 0; i--) { if (--slashes[i].life <= 0) slashes.splice(i, 1); }
  if (shake > 0) shake *= 0.85;
}

/* ---------- Outpost মিলিটারি আর্ট ও ডুডল সোলজার ---------- */
function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }

function buildBg() {
  const b = document.createElement('canvas'); b.width = 1600; b.height = 900;
  const g = b.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 800);
  sky.addColorStop(0, '#1e2b24'); sky.addColorStop(0.55, '#3b5241'); sky.addColorStop(1, '#6f856d');
  g.fillStyle = sky; g.fillRect(0, 0, 1600, 900);

  // দূরের পাহাড়
  g.fillStyle = '#2c3d31';
  g.beginPath(); g.moveTo(0, 800);
  for (let x = 0; x <= 1600; x += 60) g.lineTo(x, 420 + Math.sin(x * 0.006) * 90 + Math.cos(x * 0.015) * 40);
  g.lineTo(1600, 800); g.fill();

  // সামনের পাহাড় ও পাইন গাছের সিলুয়েট
  g.fillStyle = '#223026';
  g.beginPath(); g.moveTo(0, 800);
  for (let x = 0; x <= 1600; x += 40) g.lineTo(x, 540 + Math.sin(x * 0.01 + 2) * 55);
  g.lineTo(1600, 800); g.fill();

  g.fillStyle = '#19241c';
  for (let x = 20; x < 1600; x += 48) {
    const h = 45 + (x * 17) % 35;
    g.beginPath(); g.moveTo(x, 680); g.lineTo(x + 14, 680 - h); g.lineTo(x + 28, 680); g.fill();
  }
  g.fillStyle = '#18211a'; g.fillRect(0, 680, 1600, 220);
  return b;
}

function drawWall(w) {
  if (w.dirt) {
    ctx.fillStyle = '#3b2f26'; ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.fillStyle = '#4f5d38'; ctx.fillRect(w.x, w.y, w.w, 6);
  } else if (w.crate) {
    ctx.fillStyle = '#78552b'; ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeStyle = '#3e2912'; ctx.lineWidth = 3; ctx.strokeRect(w.x, w.y, w.w, w.h);
    ctx.beginPath(); ctx.moveTo(w.x, w.y); ctx.lineTo(w.x + w.w, w.y + w.h); ctx.stroke();
  } else if (w.stone) {
    ctx.fillStyle = '#474f48'; ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeStyle = '#2b302c'; ctx.lineWidth = 2; ctx.strokeRect(w.x, w.y, w.w, w.h);
  } else {
    ctx.fillStyle = '#434c45'; ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.fillStyle = '#68756a'; ctx.fillRect(w.x, w.y, w.w, 4);
    ctx.strokeStyle = '#222823'; ctx.lineWidth = 1.5; ctx.strokeRect(w.x, w.y, w.w, w.h);
  }
}

function drawSoldier(s) {
  if (s.dead > 0) return;
  if (s.invuln > 0 && Math.floor(frame / 4) % 2 === 0) ctx.globalAlpha = 0.45;
  const th = THEMES[s.themeIdx], suit = s.flash ? '#fff' : th.suit;
  const drop = s.crouch ? 12 : 0, cy = chestY(s);
  const step = Math.abs(s.vx) > 0.5 && !s.jetting ? Math.sin(frame * 0.35) * 3 : 0;

  // জেট ফ্লেম (সাদা/কমলা বুস্ট)
  if (s.jetting) {
    ctx.fillStyle = '#fb923c';
    ctx.beginPath(); ctx.moveTo(s.x - s.facing * 13, s.y - 18);
    ctx.lineTo(s.x - s.facing * 13 - 5, s.y + 4 + Math.random() * 8);
    ctx.lineTo(s.x - s.facing * 13 + 5, s.y + 2); ctx.fill();
  }

  // বুট ও পা
  ctx.fillStyle = th.dark;
  ctx.fillRect(s.x - 8, s.y - 16 + drop - Math.max(0, step), 6, 16 - drop);
  ctx.fillRect(s.x + 2, s.y - 16 + drop - Math.max(0, -step), 6, 16 - drop);
  ctx.fillStyle = '#1f241f';
  ctx.fillRect(s.x - 9, s.y - 4, 8, 4); ctx.fillRect(s.x + 1, s.y - 4, 8, 4);

  // জেটপ্যাক
  ctx.fillStyle = '#363b36'; ctx.fillRect(s.x - s.facing * 14 - 3, s.y - 38 + drop, 7, 18);

  // শরীর (ক্যামো ভেস্ট)
  ctx.fillStyle = suit; ctx.fillRect(s.x - 10, s.y - 38 + drop, 20, 23);

  // ডুডল কার্টুন মাথা ও আর্মি হেলমেট
  ctx.fillStyle = s.flash ? '#fff' : '#f1c27d';
  circle(ctx, s.x, s.y - 46 + drop, 10.5);
  // চোখ
  ctx.fillStyle = '#111';
  circle(ctx, s.x + s.facing * 4, s.y - 45 + drop, 1.8);
  // হেলমেট ও টিম ব্যান্ড
  ctx.fillStyle = th.helm;
  ctx.beginPath(); ctx.arc(s.x, s.y - 47 + drop, 11.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = th.band;
  ctx.fillRect(s.x - 11, s.y - 49 + drop, 22, 3);

  // লাল লেজার সাইট (নিজের প্লেয়ার বা স্নাইপারের জন্য)
  const wKey = s.weps[s.wepIdx];
  if (s.id === myId || wKey === 'SNIPER') {
    ctx.strokeStyle = wKey === 'SNIPER' ? 'rgba(239,68,68,0.55)' : 'rgba(239,68,68,0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(s.x, cy);
    ctx.lineTo(s.x + Math.cos(s.a) * (wKey === 'SNIPER' ? 380 : 160), cy + Math.sin(s.a) * (wKey === 'SNIPER' ? 380 : 160));
    ctx.stroke();
  }

  // ৩৬০° বন্দুক (Dual Uzi হলে দুটি বন্দুক দেখাবে!)
  ctx.save();
  ctx.translate(s.x, cy); ctx.rotate(s.a);
  if (s.facing < 0) ctx.scale(1, -1);
  const len = wKey === 'SNIPER' ? 34 : (wKey === 'DUAL' ? 18 : 26);
  if (wKey === 'DUAL') {
    ctx.fillStyle = '#27272a'; ctx.fillRect(4, -7, 16, 5); ctx.fillRect(6, 2, 16, 5);
  } else {
    ctx.fillStyle = wKey === 'ROCKET' ? '#3f6212' : '#27272a';
    ctx.fillRect(2, -4, len, 6); ctx.fillRect(9, 2, 5, 7);
  }
  ctx.fillStyle = '#f1c27d'; ctx.fillRect(0, -3, 10, 5);
  if (s.gunFlash) { ctx.fillStyle = '#fef08a'; circle(ctx, len + 7, 0, 5.5); }
  ctx.restore();

  if (s.shield) {
    ctx.strokeStyle = '#38bdf8'; ctx.fillStyle = 'rgba(56,189,248,0.16)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(s.x, s.y - 26 + drop / 2, 32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(s.name, s.x, s.y - 63 + drop);
  if (s.id !== myId) {
    ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(s.x - 16, s.y - 59 + drop, 32, 4);
    ctx.fillStyle = '#ef4444'; ctx.fillRect(s.x - 16, s.y - 59 + drop, 32 * (s.hp / 100), 4);
  }
}

function render() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const viewW = c.width / dpr, viewH = c.height / dpr;
  if (bgCanvas) ctx.drawImage(bgCanvas, -(cam.x * 0.2) % 400, 0, viewW + 400, viewH);

  ctx.save();
  ctx.scale(worldScale, worldScale);
  const jx = (Math.random() - 0.5) * shake, jy = (Math.random() - 0.5) * shake;
  ctx.translate(-cam.x + jx, -cam.y + jy);

  for (const w of WALLS) drawWall(w);

  for (const pk of pickups) {
    if (pk.cd > 0) continue;
    const bob = Math.sin(frame * 0.08 + pk.id) * 3;
    ctx.fillStyle = pk.kind === 'MEDKIT' ? '#22c55e' : (pk.kind === 'NADE' ? '#f97316' : '#eab308');
    circle(ctx, pk.x, pk.y + bob, 12);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#111'; ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(pk.kind === 'MEDKIT' ? '+HP' : pk.kind.slice(0, 4), pk.x, pk.y + bob + 3);
  }

  for (const p of players.values()) drawSoldier(p);

  // বুলেট ট্রেসার (Mini Militia স্টাইল)
  for (const b of bullets) {
    ctx.strokeStyle = b.color; ctx.lineWidth = b.exp ? 5 : 2.5;
    ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 1.4, b.y - b.vy * 1.4); ctx.stroke();
  }

  for (const g of grenades) {
    ctx.fillStyle = '#3f6212'; circle(ctx, g.x, g.y, 6);
    ctx.fillStyle = g.fuse < 25 && Math.floor(frame / 3) % 2 ? '#fff' : '#ef4444';
    circle(ctx, g.x, g.y - 2, 2);
  }
  for (const sl of slashes) { ctx.strokeStyle = 'rgba(255,255,255,' + (sl.life / 8) + ')'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(sl.x, sl.y, 18, sl.ang - 0.8, sl.ang + 0.8); ctx.stroke(); }
  for (const p of sparks) { ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, 4, 4); }
  for (const r of rings) { ctx.strokeStyle = 'rgba(251,146,60,' + (r.life / 16) + ')'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();

  if (mouse.used) {
    ctx.strokeStyle = 'rgba(239,68,68,0.85)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mouse.x - 14, mouse.y); ctx.lineTo(mouse.x + 14, mouse.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mouse.x, mouse.y - 14); ctx.lineTo(mouse.x, mouse.y + 14); ctx.stroke();
  }
}

function renderScoreboard(title) {
  sbTitleEl.textContent = title;
  const list = Array.from(players.values()).sort((a, b) => b.kills - a.kills);
  sbListEl.innerHTML = list.map((p, i) => '<div class="sb-row"><span style="color:' + THEMES[p.themeIdx].band + ';font-weight:700">' + (i + 1) + '. ' + p.name + '</span><span>K: ' + p.kills + ' / D: ' + p.deaths + '</span></div>').join('');
}

/* ---------- ইনপুট ও ৬০ FPS ফিক্সড লুপ ---------- */
function fit() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = Math.round(wrapEl.clientWidth * dpr);
  c.height = Math.round(wrapEl.clientHeight * dpr);
}
addEventListener('resize', fit);

function joystick(el, out) {
  const knob = el.firstElementChild; let id = null;
  const set = (x, y) => { out.x = x; out.y = y; knob.style.transform = 'translate(' + x * 34 + 'px,' + y * 34 + 'px)'; };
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
  if (e.code === 'KeyR') btn.reload = true;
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

// ফিক্সড 60 FPS লুপ (120Hz/144Hz স্ক্রিনেও আর ফাস্ট হবে না!)
let lastTime = performance.now(), acc = 0;
const STEP = 1000 / 60;
function loop(now) {
  const dt = Math.min(now - lastTime, 100);
  lastTime = now;
  acc += dt;
  while (acc >= STEP) { update(); acc -= STEP; }
  render();
  requestAnimationFrame(loop);
}

bgCanvas = buildBg(); fit(); resetLocalMatch(); setupBots(); requestAnimationFrame(loop);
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
      const rName = (m.room || 'OUTPOST').toUpperCase();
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

server.listen(PORT, () => console.log('Doodle Arena running on port ' + PORT));