const http = require('http');
const WebSocket = require('ws');

const PORT = process.env.PORT || 10000;
const rooms = new Map();

const HTML = `<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<title>Battle Arena 8 — Militia 2D</title>
<style>
  *{box-sizing:border-box;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
  html,body{overscroll-behavior:none}
  body{margin:0;background:radial-gradient(circle at top,#1d3a2f,#0b1116 70%);color:#e6f1ec;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;min-height:100vh}
  .top{width:100%;max-width:980px;padding:10px 14px;display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:center}
  .title{font-size:18px;letter-spacing:1px;text-shadow:0 2px 6px rgba(0,0,0,.5)}
  .bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
  select,input,button{background:#162229;color:#fff;border:1px solid #2e453b;padding:7px 11px;border-radius:8px;font-size:14px}
  button.primary{background:linear-gradient(#40916c,#2d6a4f);border-color:#52b788;font-weight:700;cursor:pointer}
  .wrap{position:relative;width:100%;max-width:980px;aspect-ratio:16/9;background:#121d22;border:2px solid #2b4238;border-radius:14px;overflow:hidden;box-shadow:0 10px 40px rgba(0,0,0,.6)}
  canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
  .hud{position:absolute;top:12px;left:12px;right:12px;display:grid;grid-template-columns:1fr auto 1fr;gap:12px;align-items:center;pointer-events:none;z-index:2}
  .hpbox{height:16px;background:rgba(10,16,18,.85);border:1px solid #4c6b5c;border-radius:999px;overflow:hidden}
  .hp{height:100%;width:100%;transition:width .15s}
  .p1{background:linear-gradient(90deg,#52b788,#2b9348)}
  .p2{background:linear-gradient(90deg,#f77f00,#d62828);margin-left:auto}
  .fuel{height:6px;margin-top:4px;background:rgba(10,16,18,.7);border-radius:999px;overflow:hidden}
  .fuel>i{display:block;height:100%;background:linear-gradient(90deg,#4cc9f0,#90e0ef);width:100%}
  .tm{font-weight:800;font-size:19px;padding:3px 12px;background:rgba(8,14,16,.85);border-radius:8px;border:1px solid #2e453b}
  .status{font-size:12px;color:#95b8a8}
  .pad{width:100%;max-width:980px;padding:12px 14px 20px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}
  .grp{display:flex;gap:8px}
  .tbtn{width:64px;height:64px;border-radius:16px;font-weight:700;background:linear-gradient(#22363f,#14212a);border:1px solid #355246;color:#fff;touch-action:none;box-shadow:0 4px 0 #0b1318;cursor:pointer}
  .tbtn:active{transform:translateY(2px);box-shadow:0 2px 0 #0b1318}
  .fire{background:linear-gradient(#e63946,#9b1d25);border-color:#ff4d5a}
  .nade{background:linear-gradient(#e9891f,#9c4f12);border-color:#f4a261}
  .shd{background:linear-gradient(#3b82f6,#1d4ed8);border-color:#60a5fa}

  .rotate-hint{display:none;position:fixed;inset:0;z-index:10;background:rgba(5,10,12,.94);
    flex-direction:column;align-items:center;justify-content:center;gap:14px;font-size:18px;text-align:center;padding:20px;cursor:pointer}
  .rotate-hint.hide{display:none !important}
  .rotate-hint span{font-size:48px;display:inline-block;animation:spin 1.6s ease-in-out infinite}
  .rotate-hint small{font-size:13px;color:#95b8a8}
  @keyframes spin{0%{transform:rotate(0)}50%{transform:rotate(-90deg)}100%{transform:rotate(0)}}

  @media (orientation: portrait) and (max-width: 768px) {
    body{justify-content:flex-start}
    .top{padding:6px 8px}
    .title{font-size:15px}
    .wrap{max-width:100%;aspect-ratio:auto;height:55vh;border-radius:0;border-left:0;border-right:0}
    .hud{top:8px;left:8px;right:8px;gap:6px}
    .hpbox{height:12px}
    .tm{font-size:15px;padding:2px 8px}
    .pad{padding:8px;gap:6px;justify-content:space-around}
    .grp{gap:6px}
    .tbtn{width:72px;height:72px;font-size:16px}
    .rotate-hint{display:flex}
  }
</style>
</head>
<body>
  <div class="rotate-hint" id="rotHint"><span>📱</span><div>ভালো অভিজ্ঞতার জন্য ফোনটি আড়াআড়ি (landscape) করে ধরুন</div><small>এখানে ট্যাপ করে ভার্টিকালেই খেলুন</small></div>

  <div class="top">
    <div>
      <div class="title"><strong>BATTLE ARENA 8 • MILITIA 2D</strong></div>
      <div id="status" class="status">Mode: VS Bot</div>
    </div>
    <div class="bar">
      <select id="mode">
        <option value="bot">VS Bot</option>
        <option value="online">Online Room</option>
      </select>
      <input id="room" value="ARENA8" style="width:105px" />
      <button id="join" class="primary">Connect / Reset</button>
    </div>
  </div>

  <div class="wrap" id="wrap">
    <div class="hud">
      <div>
        <div class="hpbox"><div id="hp1" class="hp p1"></div></div>
        <div class="fuel"><i id="f1"></i></div>
      </div>
      <div id="tm" class="tm">90</div>
      <div>
        <div class="hpbox"><div id="hp2" class="hp p2"></div></div>
        <div class="fuel"><i id="f2"></i></div>
      </div>
    </div>
    <canvas id="c"></canvas>
  </div>

  <div class="pad">
    <div class="grp">
      <button class="tbtn" data-k="left">◀</button>
      <button class="tbtn" data-k="right">▶</button>
      <button class="tbtn" data-k="jet">JET</button>
    </div>
    <div class="grp">
      <button class="tbtn fire" data-k="fire">FIRE</button>
      <button class="tbtn nade" data-k="nade">NADE</button>
      <button class="tbtn shd" data-k="shield">SHD</button>
    </div>
  </div>

<script>
const c = document.getElementById('c'), ctx = c.getContext('2d');
const hp1El = document.getElementById('hp1'), hp2El = document.getElementById('hp2');
const f1El = document.getElementById('f1'), f2El = document.getElementById('f2');
const tmEl = document.getElementById('tm'), statusEl = document.getElementById('status');
const modeEl = document.getElementById('mode'), roomEl = document.getElementById('room');
const wrapEl = document.getElementById('wrap');
const rotHint = document.getElementById('rotHint');

// গেমের লজিক সব সময় ৯৮০×৫৫০ ধরে চলবে; canvas-এর আসল পিক্সেল আকার স্ক্রিন অনুযায়ী বদলাবে
const W = 980, H = 550;
const GROUND = 475;
const PLATFORMS = [
  { x: 140, y: 350, w: 200, h: 14 },
  { x: 640, y: 350, w: 200, h: 14 },
  { x: 380, y: 235, w: 220, h: 14 }
];

let ws = null, slot = 1, timeLeft = 90, ko = '', shake = 0, tick = 0, frame = 0;
let bullets = [], grenades = [], sparks = [], rings = [], leaves = [], clouds = [];
let bgCanvas = null;

const mk = (x, y, facing, color, helm) => ({
  x, y, vx: 0, vy: 0, w: 34, h: 52, facing, color, helm,
  hp: 100, fuel: 100, shield: false, fireCd: 0, nadeCd: 0, flash: 0, jetting: false, gunFlash: 0
});

let p1 = mk(190, GROUND, 1, '#52b788', '#2d6a4f');
let p2 = mk(750, GROUND, -1, '#e76f51', '#9b2226');
const inp = { left:false, right:false, jet:false, fire:false, nade:false, shield:false };

/* ---------- স্ক্রিন অনুযায়ী canvas ঠিক করা ---------- */
function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = wrapEl.clientWidth, ch = wrapEl.clientHeight;
  if (!cw || !ch) return;
  c.width = Math.round(cw * dpr);
  c.height = Math.round(ch * dpr);
  // অনুপাত ঠিক রেখে মাঝখানে আঁকা (letterbox), ছবি বিকৃত হবে না
  const s = Math.min(c.width / W, c.height / H);
  const ox = (c.width - W * s) / 2;
  const oy = (c.height - H * s) / 2;
  ctx.setTransform(s, 0, 0, s, ox, oy);
}

/* ---------- ছোট আঁকার সহায়ক ---------- */
function blob(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

function drawRoundTree(g, x, y, s, dark, light, trunk) {
  g.fillStyle = trunk;
  g.fillRect(x - 4 * s, y - 58 * s, 8 * s, 60 * s);
  g.fillStyle = dark;
  blob(g, x, y - 80 * s, 34 * s);
  blob(g, x - 22 * s, y - 62 * s, 24 * s);
  blob(g, x + 22 * s, y - 62 * s, 24 * s);
  g.fillStyle = light;
  blob(g, x - 6 * s, y - 94 * s, 18 * s);
  blob(g, x + 14 * s, y - 76 * s, 14 * s);
}

function drawPine(g, x, y, s, col, trunk) {
  g.fillStyle = trunk;
  g.fillRect(x - 3 * s, y - 20 * s, 6 * s, 22 * s);
  g.fillStyle = col;
  for (let i = 0; i < 3; i++) {
    const top = y - (95 - i * 26) * s;
    const bot = y - (30 - i * 12) * s;
    const half = (34 - i * 8) * s;
    g.beginPath();
    g.moveTo(x, top);
    g.lineTo(x - half, bot);
    g.lineTo(x + half, bot);
    g.closePath();
    g.fill();
  }
}

function drawCloud(x, y, s) {
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  blob(ctx, x, y, 26 * s);
  blob(ctx, x + 26 * s, y - 6 * s, 20 * s);
  blob(ctx, x - 24 * s, y - 2 * s, 18 * s);
  blob(ctx, x + 50 * s, y + 2 * s, 16 * s);
}

/* ---------- স্থির ব্যাকগ্রাউন্ড (একবারই তৈরি হয়) ---------- */
function buildBg() {
  const b = document.createElement('canvas');
  b.width = W; b.height = H;
  const g = b.getContext('2d');
  const R = rng(42);

  const sky = g.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, '#3b8ed0');
  sky.addColorStop(0.55, '#9fd8f0');
  sky.addColorStop(1, '#e8f6d8');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);

  const sun = g.createRadialGradient(835, 85, 8, 835, 85, 115);
  sun.addColorStop(0, 'rgba(255,250,210,1)');
  sun.addColorStop(0.25, 'rgba(255,236,150,0.85)');
  sun.addColorStop(1, 'rgba(255,236,150,0)');
  g.fillStyle = sun; g.fillRect(700, 0, 260, 220);
  g.fillStyle = '#fff6c9'; blob(g, 835, 85, 22);

  g.fillStyle = '#8fb9c9';
  g.beginPath(); g.moveTo(0, GROUND);
  for (let x = 0; x <= W; x += 20) g.lineTo(x, 290 + Math.sin(x * 0.011) * 45 + Math.sin(x * 0.027 + 1) * 20);
  g.lineTo(W, GROUND); g.closePath(); g.fill();

  g.fillStyle = '#5e9d6a';
  g.beginPath(); g.moveTo(0, GROUND);
  for (let x = 0; x <= W; x += 20) g.lineTo(x, 380 + Math.sin(x * 0.02 + 2) * 22 + Math.sin(x * 0.05) * 8);
  g.lineTo(W, GROUND); g.closePath(); g.fill();

  for (let i = 0; i < 30; i++) {
    const x = R() * W, s = 0.5 + R() * 0.35;
    drawRoundTree(g, x, GROUND - 10, s, '#3d7a4c', '#4f9360', '#4b3621');
  }
  for (let i = 0; i < 10; i++) {
    const x = R() * W, s = 0.7 + R() * 0.4;
    drawPine(g, x, GROUND - 4, s, '#2f6b45', '#4a3420');
  }

  const gg = g.createLinearGradient(0, GROUND, 0, H);
  gg.addColorStop(0, '#5a8f2c');
  gg.addColorStop(0.12, '#4a7a24');
  gg.addColorStop(1, '#3b2a1a');
  g.fillStyle = gg; g.fillRect(0, GROUND, W, H - GROUND);

  for (let i = 0; i < 260; i++) {
    g.fillStyle = R() > 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,220,160,0.08)';
    blob(g, R() * W, GROUND + 14 + R() * (H - GROUND - 14), 1 + R() * 2.5);
  }

  g.strokeStyle = '#3f7a1c'; g.lineWidth = 2;
  for (let x = 0; x < W; x += 5) {
    const h = 4 + R() * 7;
    g.beginPath(); g.moveTo(x, GROUND + 2);
    g.lineTo(x + (R() - 0.5) * 4, GROUND - h); g.stroke();
  }

  for (let i = 0; i < 14; i++) {
    const x = R() * W, s = 0.6 + R() * 0.8;
    g.fillStyle = R() > 0.5 ? '#6b7280' : '#4b5563';
    g.beginPath(); g.ellipse(x, GROUND + 6, 9 * s, 5 * s, 0, 0, Math.PI * 2); g.fill();
  }

  for (let i = 0; i < 12; i++) {
    const x = R() * W, s = 0.6 + R() * 0.6;
    g.fillStyle = '#2f6b2a';
    blob(g, x, GROUND + 2, 14 * s);
    blob(g, x + 12 * s, GROUND + 4, 11 * s);
    blob(g, x - 12 * s, GROUND + 4, 11 * s);
    g.fillStyle = '#3c8c3f';
    blob(g, x + 2 * s, GROUND - 2, 8 * s);
  }

  const fc = ['#ff6b6b', '#ffd166', '#ffffff', '#c77dff'];
  for (let i = 0; i < 36; i++) {
    g.fillStyle = fc[Math.floor(R() * fc.length)];
    blob(g, R() * W, GROUND - 3 - R() * 4, 2.2);
  }

  for (const pl of PLATFORMS) {
    g.fillStyle = 'rgba(0,0,0,0.2)';
    g.fillRect(pl.x + 6, pl.y + pl.h, pl.w - 6, 6);

    const pg = g.createLinearGradient(0, pl.y, 0, pl.y + pl.h);
    pg.addColorStop(0, '#9a7449');
    pg.addColorStop(1, '#5a4128');
    g.fillStyle = pg;
    g.fillRect(pl.x, pl.y, pl.w, pl.h);
    g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1;
    for (let px = pl.x + 25; px < pl.x + pl.w; px += 25) {
      g.beginPath(); g.moveTo(px, pl.y); g.lineTo(px, pl.y + pl.h); g.stroke();
    }

    g.fillStyle = '#5fae3c';
    g.fillRect(pl.x - 2, pl.y - 4, pl.w + 4, 6);
    g.fillStyle = '#4a9430';
    for (let bx = pl.x; bx < pl.x + pl.w; bx += 12) blob(g, bx + 4, pl.y - 4, 4);

    g.strokeStyle = '#2f6b2a'; g.lineWidth = 2;
    for (let k = 0; k < 2; k++) {
      const vx = k === 0 ? pl.x + 8 : pl.x + pl.w - 10;
      g.beginPath(); g.moveTo(vx, pl.y + pl.h);
      g.quadraticCurveTo(vx + 6, pl.y + pl.h + 12, vx - 2, pl.y + pl.h + 22 + R() * 10);
      g.stroke();
    }
    g.fillStyle = '#2f7d32';
    blob(g, pl.x + pl.w * 0.3, pl.y - 6, 9);
    blob(g, pl.x + pl.w * 0.3 + 9, pl.y - 4, 7);
  }

  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.65);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.35)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);

  return b;
}

/* ---------- খেলার অবস্থা ---------- */
function resetRound() {
  p1 = mk(190, GROUND, 1, '#52b788', '#2d6a4f');
  p2 = mk(750, GROUND, -1, '#e76f51', '#9b2226');
  bullets = []; grenades = []; sparks = []; rings = [];
  timeLeft = 90; ko = '';
}

function connectOnline() {
  if (ws) { ws.close(); ws = null; }
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(proto + '//' + location.host);
  ws.onopen = () => {
    ws.send(JSON.stringify({ type: 'join', room: (roomEl.value || 'ARENA8').trim().toUpperCase() }));
    statusEl.textContent = 'Online Room: Connecting...';
  };
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.type === 'init') { slot = m.slot; resetRound(); statusEl.textContent = 'Online Room: Soldier ' + slot; }
    if (m.type === 'state' && m.from !== slot) {
      const target = slot === 1 ? p2 : p1;
      Object.assign(target, m.state);
    }
    if (m.type === 'shot' && m.from !== slot) {
      if (m.kind === 'bullet') bullets.push(m.obj);
      if (m.kind === 'nade') grenades.push(m.obj);
    }
  };
  ws.onclose = () => { if (modeEl.value === 'online') statusEl.textContent = 'Online Room: Disconnected'; };
}

function applyMode() {
  resetRound();
  if (modeEl.value === 'online') connectOnline();
  else { if (ws) { ws.close(); ws = null; } statusEl.textContent = 'Mode: VS Bot'; }
}
document.getElementById('join').onclick = applyMode;
modeEl.onchange = applyMode;

setInterval(() => {
  if (!ko && timeLeft > 0) {
    timeLeft--; tmEl.textContent = timeLeft;
    if (!timeLeft) ko = p1.hp >= p2.hp ? 'ALPHA WINS' : 'BRAVO WINS';
  }
}, 1000);

function addSparks(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 6;
    sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 16 + Math.random() * 10, color });
  }
}

function sendShot(kind, obj) {
  if (modeEl.value === 'online' && ws && ws.readyState === 1) {
    ws.send(JSON.stringify({ type: 'shot', kind, obj }));
  }
}

function fireWeapon(shooter, owner) {
  if (shooter.fireCd > 0 || ko) return;
  shooter.fireCd = 11;
  shooter.gunFlash = 3;
  const b = {
    x: shooter.x + shooter.w / 2 + shooter.facing * 30,
    y: shooter.y - shooter.h * 0.56,
    vx: shooter.facing * 14,
    owner, life: 55
  };
  bullets.push(b);
  addSparks(b.x, b.y, '#ffd166', 5);
  sendShot('bullet', b);
}

function throwNade(shooter, owner) {
  if (shooter.nadeCd > 0 || ko) return;
  shooter.nadeCd = 140;
  const g = {
    x: shooter.x + shooter.w / 2 + shooter.facing * 16,
    y: shooter.y - shooter.h * 0.7,
    vx: shooter.facing * 8.5,
    vy: -7.5,
    owner, fuse: 55
  };
  grenades.push(g);
  sendShot('nade', g);
}

function stepSoldier(s, k) {
  s.shield = !!k.shield && !ko;
  if (k.left) { s.vx -= 1.2; s.facing = -1; }
  if (k.right) { s.vx += 1.2; s.facing = 1; }
  s.vx *= 0.86;
  s.vx = Math.max(-6.5, Math.min(6.5, s.vx));

  s.jetting = false;
  if (k.jet && s.fuel > 1 && !ko) {
    s.vy -= 1.15; s.fuel = Math.max(0, s.fuel - 1.35); s.jetting = true;
    if (Math.random() < 0.7) sparks.push({ x: s.x + s.w / 2 - s.facing * 6, y: s.y - 6, vx: (Math.random() - .5) * 2, vy: 3 + Math.random() * 3, life: 10, color: '#4cc9f0' });
  } else {
    s.fuel = Math.min(100, s.fuel + 0.55);
  }

  s.vy += 0.55;
  const prevY = s.y;
  s.x += s.vx; s.y += s.vy;

  for (const pl of PLATFORMS) {
    if (s.vy >= 0 && prevY <= pl.y + 6 && s.y >= pl.y && s.x + s.w > pl.x && s.x < pl.x + pl.w) {
      s.y = pl.y; s.vy = 0;
    }
  }
  if (s.y > GROUND) { s.y = GROUND; s.vy = 0; }
  s.x = Math.max(20, Math.min(W - 20 - s.w, s.x));
  s.y = Math.max(50, s.y);

  if (s.fireCd) s.fireCd--;
  if (s.nadeCd) s.nadeCd--;
  if (s.flash) s.flash--;
  if (s.gunFlash) s.gunFlash--;
}

function botCtrl() {
  const dx = p1.x - p2.x, dy = p1.y - p2.y;
  const b = { left:false, right:false, jet:false, fire:false, nade:false, shield:false };
  p2.facing = dx >= 0 ? 1 : -1;
  if (Math.abs(dx) > 220) { b.right = dx > 0; b.left = dx < 0; }
  if (dy < -75 && p2.fuel > 25) b.jet = true;
  if (Math.abs(dx) < 520 && Math.abs(dy) < 130 && Math.random() < 0.12) b.fire = true;
  if (Math.abs(dx) < 420 && Math.random() < 0.015) b.nade = true;
  if (Math.random() < 0.02) b.shield = true;
  return b;
}

function damageSoldier(target, dmg, kx) {
  if (ko) return;
  const realDmg = target.shield ? Math.ceil(dmg * 0.25) : dmg;
  target.hp = Math.max(0, target.hp - realDmg);
  target.vx += kx * (target.shield ? 0.3 : 1);
  target.flash = 7;
  shake = Math.max(shake, target.shield ? 3 : 8);
  addSparks(target.x + target.w / 2, target.y - target.h / 2, target.shield ? '#60a5fa' : '#ff595e', 10);
  if (target.hp === 0) ko = target === p1 ? 'BRAVO WINS' : 'ALPHA WINS';
}

/* ---------- আঁকা ---------- */
function drawSoldier(s, label) {
  ctx.save();
  const cx = s.x + s.w / 2;
  const onGround = s.y >= GROUND - 1;
  const moving = Math.abs(s.vx) > 0.6 && !s.jetting && onGround;
  const step = moving ? Math.sin(frame * 0.45) : 0;

  const lift = Math.max(0, GROUND - s.y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, GROUND + 4, Math.max(6, 16 - lift * 0.03), 4, 0, 0, Math.PI * 2);
  ctx.fill();

  if (s.jetting) {
    const fx = cx - s.facing * 8;
    const grd = ctx.createLinearGradient(0, s.y - 16, 0, s.y + 16);
    grd.addColorStop(0, '#fff3b0');
    grd.addColorStop(0.4, '#ff9f1c');
    grd.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.moveTo(fx, s.y - 16);
    ctx.lineTo(fx - 6, s.y + 8 + Math.random() * 10);
    ctx.lineTo(fx + 6, s.y + 8);
    ctx.closePath(); ctx.fill();
  }

  ctx.fillStyle = '#2b2d42';
  ctx.fillRect(cx - 8, s.y - 16, 6, 14 - Math.max(0, step) * 4);
  ctx.fillRect(cx + 2, s.y - 16, 6, 14 - Math.max(0, -step) * 4);
  ctx.fillStyle = '#1b1b1b';
  ctx.fillRect(cx - 9, s.y - 3 - Math.max(0, step) * 4, 8, 3);
  ctx.fillRect(cx + 1, s.y - 3 - Math.max(0, -step) * 4, 8, 3);

  ctx.fillStyle = s.flash ? '#ffffff' : s.color;
  ctx.fillRect(cx - 12 - s.facing * 2, s.y - 34, 5, 14);

  const tg = ctx.createLinearGradient(0, s.y - 38, 0, s.y - 14);
  tg.addColorStop(0, s.flash ? '#ffffff' : s.color);
  tg.addColorStop(1, s.flash ? '#dddddd' : s.helm);
  ctx.fillStyle = tg;
  ctx.fillRect(cx - 10, s.y - 38, 20, 24);
  ctx.fillStyle = '#263238';
  ctx.fillRect(cx - 10, s.y - 18, 20, 4);
  ctx.fillStyle = '#4a5a52';
  ctx.fillRect(cx - 6, s.y - 32, 12, 8);

  const gx = s.facing === 1 ? cx + 4 : cx - 30;
  ctx.fillStyle = '#37474f';
  ctx.fillRect(gx, s.y - 30, 26, 7);
  ctx.fillStyle = '#263238';
  ctx.fillRect(s.facing === 1 ? gx + 18 : gx, s.y - 24, 8, 8);
  ctx.fillStyle = '#90a4ae';
  ctx.fillRect(s.facing === 1 ? gx + 22 : gx + 2, s.y - 29, 4, 2);

  ctx.fillStyle = s.flash ? '#ffffff' : s.color;
  ctx.fillRect(cx + 2, s.y - 34, 6, 12);

  if (s.gunFlash > 0) {
    const mx = s.facing === 1 ? gx + 30 : gx - 4;
    const my = s.y - 27;
    const len = 10 + Math.random() * 8;
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + s.facing * len, my - 6);
    ctx.lineTo(mx + s.facing * len * 0.6, my);
    ctx.lineTo(mx + s.facing * len, my + 6);
    ctx.closePath(); ctx.fill();
  }

  ctx.fillStyle = '#f1c27d';
  ctx.fillRect(cx - 4, s.y - 47, 8, 6);
  ctx.fillStyle = s.flash ? '#ffffff' : s.helm;
  ctx.beginPath(); ctx.arc(cx, s.y - 46, 11, Math.PI, 0); ctx.fill();
  ctx.fillRect(cx - 11, s.y - 46, 22, 3);
  ctx.fillStyle = '#1d3557';
  ctx.fillRect(cx + (s.facing === 1 ? -2 : -8), s.y - 47, 10, 4);

  if (s.shield) {
    const pulse = 0.6 + Math.sin(frame * 0.2) * 0.2;
    ctx.strokeStyle = 'rgba(96,165,250,' + pulse + ')';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, s.y - 26, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(96,165,250,0.12)';
    ctx.beginPath(); ctx.arc(cx, s.y - 26, 34, 0, Math.PI * 2); ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.font = 'bold 11px system-ui';
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillText(label, cx + 1, s.y - 67);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(label, cx, s.y - 68);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(cx - 18, s.y - 63, 36, 4);
  ctx.fillStyle = s.hp > 50 ? '#52b788' : (s.hp > 25 ? '#f4a261' : '#e63946');
  ctx.fillRect(cx - 18, s.y - 63, 36 * (s.hp / 100), 4);

  ctx.restore();
}

function drawBullet(b) {
  ctx.strokeStyle = 'rgba(255,230,120,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(b.x - b.vx * 2.5, b.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.fillStyle = '#ffe66d';
  ctx.fillRect(b.x - 6, b.y - 2, 12, 4);
}

function drawGrenade(g) {
  ctx.fillStyle = '#4a5d23';
  blob(ctx, g.x, g.y, 6);
  ctx.fillStyle = '#7d8f3a';
  blob(ctx, g.x - 2, g.y - 2, 2.5);
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(g.x - 2, g.y - 8, 4, 3);
}

/* ---------- মূল লুপ ---------- */
function loop() {
  frame++;
  const mySlot = modeEl.value === 'online' ? slot : 1;
  const me = mySlot === 2 ? p2 : p1;

  if (inp.fire) fireWeapon(me, mySlot);
  if (inp.nade) { throwNade(me, mySlot); inp.nade = false; }

  if (modeEl.value === 'bot') {
    stepSoldier(p1, inp);
    stepSoldier(p2, botCtrl());
  } else {
    stepSoldier(me, inp);
    if (ws && ws.readyState === 1 && ++tick % 2 === 0) {
      ws.send(JSON.stringify({ type: 'state', state: {
        x: me.x, y: me.y, vx: me.vx, vy: me.vy, facing: me.facing, hp: me.hp,
        fuel: me.fuel, shield: me.shield, flash: me.flash, jetting: me.jetting, gunFlash: me.gunFlash
      }}));
    }
  }

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i]; b.x += b.vx; b.life--;
    const target = b.owner === 1 ? p2 : p1;
    if (b.x > target.x && b.x < target.x + target.w && b.y > target.y - target.h && b.y < target.y) {
      if (modeEl.value === 'bot' || b.owner === mySlot) damageSoldier(target, 9, b.vx > 0 ? 4 : -4);
      bullets.splice(i, 1); continue;
    }
    if (b.life <= 0 || b.x < 0 || b.x > W) bullets.splice(i, 1);
  }

  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i]; g.vy += 0.35; g.x += g.vx; g.y += g.vy; g.fuse--;
    if (g.y > GROUND) { g.y = GROUND; g.vy *= -0.45; g.vx *= 0.7; }
    if (g.fuse <= 0) {
      addSparks(g.x, g.y, '#fb8500', 26);
      addSparks(g.x, g.y, '#ffd166', 12);
      rings.push({ x: g.x, y: g.y, r: 6, life: 18 });
      shake = Math.max(shake, 14);
      for (const s of [p1, p2]) {
        const d = Math.hypot((s.x + s.w / 2) - g.x, (s.y - 25) - g.y);
        if (d < 110 && (modeEl.value === 'bot' || g.owner === mySlot)) {
          damageSoldier(s, Math.round((1 - d / 110) * 34), (s.x > g.x ? 1 : -1) * 9);
        }
      }
      grenades.splice(i, 1);
    }
  }

  hp1El.style.width = p1.hp + '%'; hp2El.style.width = p2.hp + '%';
  f1El.style.width = p1.fuel + '%'; f2El.style.width = p2.fuel + '%';

  // পুরো ফ্রেম আবার আঁকার আগে স্ক্রিন পরিষ্কার
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b1116';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.restore();

  ctx.save();
  // canvas-এর স্কেল (fitCanvas) ধরে রেখে আঁকা; শুধু letterbox ভেতরে আঁকা
  const cur = ctx.getTransform();
  ctx.setTransform(cur);
  if (shake > 0) { ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake *= 0.82; }

  ctx.drawImage(bgCanvas, 0, 0, W, H);

  for (const cl of clouds) {
    cl.x += cl.v;
    if (cl.x > W + 80) cl.x = -80;
    drawCloud(cl.x, cl.y, cl.s);
  }

  drawSoldier(p1, 'ALPHA');
  drawSoldier(p2, 'BRAVO');

  for (const b of bullets) drawBullet(b);
  for (const g of grenades) drawGrenade(g);

  if (frame % 45 === 0 && leaves.length < 20) {
    leaves.push({ x: Math.random() * W, y: -10, vy: 0.6 + Math.random() * 0.6, ph: Math.random() * 6,
      col: Math.random() > 0.5 ? '#8bc34a' : '#e6a23c' });
  }
  for (let i = leaves.length - 1; i >= 0; i--) {
    const l = leaves[i];
    l.ph += 0.04;
    l.x += Math.sin(l.ph) * 0.9 + 0.2;
    l.y += l.vy;
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.rotate(Math.sin(l.ph) * 1.2);
    ctx.fillStyle = l.col;
    ctx.beginPath(); ctx.ellipse(0, 0, 4.5, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (l.y > GROUND || l.x > W + 20) leaves.splice(i, 1);
  }

  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.r += 6; r.life--;
    ctx.globalAlpha = Math.max(0, r.life / 18);
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
    if (r.life <= 0) rings.splice(i, 1);
  }

  for (let i = sparks.length - 1; i >= 0; i--) {
    const sp = sparks[i]; sp.x += sp.vx; sp.y += sp.vy; sp.vy += 0.15; sp.life--;
    ctx.fillStyle = sp.color;
    ctx.globalAlpha = Math.max(0, sp.life / 20);
    ctx.fillRect(sp.x, sp.y, 4, 4);
    ctx.globalAlpha = 1;
    if (sp.life <= 0) sparks.splice(i, 1);
  }

  if (ko) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 46px system-ui';
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillText(ko, W / 2 + 3, 213);
    ctx.fillStyle = '#fff';
    ctx.fillText(ko, W / 2, 210);
  }
  ctx.restore();
  requestAnimationFrame(loop);
}

/* ---------- ইনপুট ---------- */
const mapK = { KeyA:'left', ArrowLeft:'left', KeyD:'right', ArrowRight:'right', KeyW:'jet', ArrowUp:'jet', Space:'jet', KeyJ:'fire', KeyS:'shield' };
addEventListener('keydown', e => { if (mapK[e.code]) inp[mapK[e.code]] = true; if (e.code === 'KeyK') inp.nade = true; });
addEventListener('keyup', e => { if (mapK[e.code]) inp[mapK[e.code]] = false; });
document.querySelectorAll('.tbtn').forEach(b => {
  const k = b.dataset.k;
  const dn = e => { e.preventDefault(); inp[k] = true; };
  const up = e => { e.preventDefault(); if (k !== 'nade') inp[k] = false; };
  b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up);
  b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
});
rotHint.addEventListener('click', () => rotHint.classList.add('hide'));

/* ---------- শুরু ---------- */
bgCanvas = buildBg();
for (let i = 0; i < 6; i++) {
  clouds.push({ x: Math.random() * W, y: 40 + Math.random() * 130, s: 0.7 + Math.random() * 0.8, v: 0.12 + Math.random() * 0.18 });
}
fitCanvas();
addEventListener('resize', fitCanvas);
addEventListener('orientationchange', () => setTimeout(fitCanvas, 200));
loop();
</script>
</body></html>`;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(HTML);
});

const wss = new WebSocket.Server({ server });
wss.on('connection', (ws) => {
  let roomName = null, slot = 1;
  ws.on('message', (raw) => {
    let msg; try { msg = JSON.parse(raw); } catch { return; }
    if (msg.type === 'join') {
      roomName = String(msg.room || 'ARENA8').slice(0, 16);
      if (!rooms.has(roomName)) rooms.set(roomName, new Set());
      const set = rooms.get(roomName);
      slot = set.size === 0 ? 1 : 2;
      set.add(ws);
      ws.send(JSON.stringify({ type: 'init', slot }));
    } else if (msg.type === 'state' && roomName && rooms.has(roomName)) {
      for (const peer of rooms.get(roomName)) {
        if (peer !== ws && peer.readyState === 1) peer.send(JSON.stringify({ type: 'state', from: slot, state: msg.state }));
      }
    } else if (msg.type === 'shot' && roomName && rooms.has(roomName)) {
      for (const peer of rooms.get(roomName)) {
        if (peer !== ws && peer.readyState === 1) peer.send(JSON.stringify({ type: 'shot', from: slot, kind: msg.kind, obj: msg.obj }));
      }
    }
  });
  ws.on('close', () => {
    if (roomName && rooms.has(roomName)) {
      rooms.get(roomName).delete(ws);
      if (!rooms.get(roomName).size) rooms.delete(roomName);
    }
  });
});

server.listen(PORT, () => console.log('Battle Arena 8 Militia running on ' + PORT));