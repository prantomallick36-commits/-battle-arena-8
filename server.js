const http = require('http');
const WebSocket = require('ws');

const PORT = process.env.PORT || 10000;
const rooms = new Map();

const HTML = `<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<title>Dune Protocol — 2D Arena</title>
<style>
  *{box-sizing:border-box;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
  html,body{overscroll-behavior:none}
  body{margin:0;background:radial-gradient(circle at top,#2b1a4a,#0d0716 70%);color:#f3e9ff;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;min-height:100vh}
  .top{width:100%;max-width:980px;padding:10px 14px;display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:center}
  .title{font-size:18px;letter-spacing:1px;text-shadow:0 2px 6px rgba(0,0,0,.5)}
  .bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
  select,input,button{background:#1d1430;color:#fff;border:1px solid #4a3470;padding:7px 11px;border-radius:8px;font-size:14px}
  button.primary{background:linear-gradient(#7b5cd6,#4b2fa0);border-color:#a78bfa;font-weight:700;cursor:pointer}
  .wrap{position:relative;width:100%;max-width:980px;aspect-ratio:16/9;background:#140d22;border:2px solid #3b2a5e;border-radius:14px;overflow:hidden;box-shadow:0 10px 40px rgba(0,0,0,.6)}
  canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
  .hud{position:absolute;top:12px;left:12px;right:12px;display:grid;grid-template-columns:1fr auto 1fr;gap:12px;align-items:center;pointer-events:none;z-index:2}
  .hpbox{height:16px;background:rgba(10,6,18,.85);border:1px solid #5b4a8a;border-radius:999px;overflow:hidden}
  .hp{height:100%;width:100%;transition:width .15s}
  .p1{background:linear-gradient(90deg,#ffd166,#f77f00)}
  .p2{background:linear-gradient(90deg,#ff5fa2,#b5179e);margin-left:auto}
  .fuel{height:6px;margin-top:4px;background:rgba(10,6,18,.7);border-radius:999px;overflow:hidden}
  .fuel>i{display:block;height:100%;background:linear-gradient(90deg,#00f5d4,#7df9ff);width:100%}
  .tm{font-weight:800;font-size:19px;padding:3px 12px;background:rgba(10,6,18,.85);border-radius:8px;border:1px solid #5b4a8a}
  .status{font-size:12px;color:#c4b5fd}
  .pad{width:100%;max-width:980px;padding:12px 14px 20px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}
  .grp{display:flex;gap:8px}
  .tbtn{width:64px;height:64px;border-radius:16px;font-weight:700;background:linear-gradient(#2a1d40,#170f26);border:1px solid #5b4a8a;color:#fff;touch-action:none;box-shadow:0 4px 0 #0a0614;cursor:pointer}
  .tbtn:active{transform:translateY(2px);box-shadow:0 2px 0 #0a0614}
  .fire{background:linear-gradient(#00c2a8,#007f73);border-color:#5ff5dd}
  .nade{background:linear-gradient(#ff5fa2,#9d1e6a);border-color:#ff9ac7}
  .shd{background:linear-gradient(#7b5cd6,#4b2fa0);border-color:#c4b5fd}

  .rotate-hint{display:none;position:fixed;inset:0;z-index:10;background:rgba(8,4,14,.94);
    flex-direction:column;align-items:center;justify-content:center;gap:14px;font-size:18px;text-align:center;padding:20px;cursor:pointer}
  .rotate-hint.hide{display:none !important}
  .rotate-hint span{font-size:48px;display:inline-block;animation:spin 1.6s ease-in-out infinite}
  .rotate-hint small{font-size:13px;color:#c4b5fd}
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
      <div class="title"><strong>DUNE PROTOCOL • 2D ARENA</strong></div>
      <div id="status" class="status">Mode: VS Bot</div>
    </div>
    <div class="bar">
      <select id="mode">
        <option value="bot">VS Bot</option>
        <option value="online">Online Room</option>
      </select>
      <input id="room" value="DUNE1" style="width:105px" />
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

// গেমের লজিক সব সময় ৯৮০×৫৫০ ধরে চলবে
const W = 980, H = 550;
const GROUND = 475;
const PLATFORMS = [
  { x: 140, y: 350, w: 200, h: 14 },
  { x: 640, y: 350, w: 200, h: 14 },
  { x: 380, y: 235, w: 220, h: 14 }
];

// ক্যারেক্টারের রং ও নাম এক জায়গায়
const THEME = {
  p1: { name: 'NOVA', body: '#ffb703', dark: '#8d5a00', visor: '#00f5d4' },
  p2: { name: 'KITE', body: '#ff5fa2', dark: '#7a0038', visor: '#fee440' },
  bolt: '#00f5d4', orb: '#ff5fa2'
};

let ws = null, slot = 1, timeLeft = 90, ko = '', shake = 0, tick = 0, frame = 0;
let bullets = [], grenades = [], sparks = [], rings = [], dust = [], clouds = [];
let bgCanvas = null;

const mk = (x, y, facing, th) => ({
  x, y, vx: 0, vy: 0, w: 34, h: 52, facing, th,
  hp: 100, fuel: 100, shield: false, fireCd: 0, nadeCd: 0, flash: 0, jetting: false, gunFlash: 0
});

let p1 = mk(190, GROUND, 1, THEME.p1);
let p2 = mk(750, GROUND, -1, THEME.p2);
const inp = { left:false, right:false, jet:false, fire:false, nade:false, shield:false };

/* ---------- স্ক্রিন অনুযায়ী canvas ---------- */
function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = wrapEl.clientWidth, ch = wrapEl.clientHeight;
  if (!cw || !ch) return;
  c.width = Math.round(cw * dpr);
  c.height = Math.round(ch * dpr);
  const s = Math.min(c.width / W, c.height / H);
  const ox = (c.width - W * s) / 2;
  const oy = (c.height - H * s) / 2;
  ctx.setTransform(s, 0, 0, s, ox, oy);
}

/* ---------- ছোট আঁকার সহায়ক ---------- */
function blob(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawCactus(g, x, y, s, col) {
  g.fillStyle = col;
  rr(g, x - 5 * s, y - 60 * s, 10 * s, 62 * s, 5 * s); g.fill();
  rr(g, x - 20 * s, y - 40 * s, 8 * s, 22 * s, 4 * s); g.fill();
  rr(g, x - 20 * s, y - 42 * s, 18 * s, 7 * s, 3 * s); g.fill();
  rr(g, x + 12 * s, y - 30 * s, 8 * s, 18 * s, 4 * s); g.fill();
  rr(g, x + 4 * s, y - 32 * s, 16 * s, 7 * s, 3 * s); g.fill();
}

function drawMesa(g, x, y, w, h, col, top) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + w * 0.1, y - h);
  g.lineTo(x + w * 0.9, y - h);
  g.lineTo(x + w, y);
  g.closePath(); g.fill();
  g.fillStyle = top;
  g.fillRect(x + w * 0.1, y - h, w * 0.8, 4);
}

function drawDust(d) {
  ctx.globalAlpha = d.a;
  ctx.fillStyle = '#ffd6a5';
  ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawCloud(x, y, s) {
  ctx.fillStyle = 'rgba(255,220,190,0.28)';
  blob(ctx, x, y, 26 * s);
  blob(ctx, x + 26 * s, y - 6 * s, 20 * s);
  blob(ctx, x - 24 * s, y - 2 * s, 18 * s);
}

/* ---------- স্থির ব্যাকগ্রাউন্ড ---------- */
function buildBg() {
  const b = document.createElement('canvas');
  b.width = W; b.height = H;
  const g = b.getContext('2d');
  const R = rng(42);

  // সূর্যাস্তের আকাশ
  const sky = g.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, '#2b1a4a');
  sky.addColorStop(0.45, '#7a2e6b');
  sky.addColorStop(0.8, '#ff7b54');
  sky.addColorStop(1, '#ffc27a');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);

  // বড় সূর্য
  const sun = g.createRadialGradient(800, 230, 10, 800, 230, 150);
  sun.addColorStop(0, 'rgba(255,240,190,1)');
  sun.addColorStop(0.3, 'rgba(255,170,90,0.7)');
  sun.addColorStop(1, 'rgba(255,120,60,0)');
  g.fillStyle = sun; g.fillRect(600, 60, 380, 340);
  g.fillStyle = '#ffe9b0'; blob(g, 800, 230, 46);

  // দূরের মেসা
  drawMesa(g, 60, GROUND - 60, 220, 150, '#6b3a5b', '#8c4f72');
  drawMesa(g, 520, GROUND - 40, 180, 110, '#5e3150', '#7a4468');

  // পিছনের বালির টিলা
  g.fillStyle = '#b5583a';
  g.beginPath(); g.moveTo(0, GROUND);
  for (let x = 0; x <= W; x += 20) g.lineTo(x, 330 + Math.sin(x * 0.012 + 1) * 26 + Math.sin(x * 0.03) * 10);
  g.lineTo(W, GROUND); g.closePath(); g.fill();

  // সামনের টিলা
  g.fillStyle = '#d07a45';
  g.beginPath(); g.moveTo(0, GROUND);
  for (let x = 0; x <= W; x += 20) g.lineTo(x, 390 + Math.sin(x * 0.02 + 2) * 20 + Math.sin(x * 0.06) * 6);
  g.lineTo(W, GROUND); g.closePath(); g.fill();

  // দূরের ক্যাকটাস
  for (let i = 0; i < 18; i++) {
    drawCactus(g, R() * W, GROUND - 8, 0.45 + R() * 0.3, '#5b7a3a');
  }

  // মাটি
  const gg = g.createLinearGradient(0, GROUND, 0, H);
  gg.addColorStop(0, '#e0a964');
  gg.addColorStop(0.15, '#c4824a');
  gg.addColorStop(1, '#5a3420');
  g.fillStyle = gg; g.fillRect(0, GROUND, W, H - GROUND);

  // বালির দানা
  for (let i = 0; i < 300; i++) {
    g.fillStyle = R() > 0.5 ? 'rgba(90,40,20,0.2)' : 'rgba(255,230,180,0.1)';
    blob(g, R() * W, GROUND + 6 + R() * (H - GROUND - 6), 1 + R() * 2.2);
  }

  // শুকনো ঘাসের ঝাড়
  g.strokeStyle = '#8a5a2b'; g.lineWidth = 2;
  for (let i = 0; i < 40; i++) {
    const x = R() * W, base = GROUND + 2;
    for (let k = -1; k <= 1; k++) {
      g.beginPath(); g.moveTo(x, base);
      g.lineTo(x + k * 3 + (R() - 0.5) * 3, base - 8 - R() * 6); g.stroke();
    }
  }

  // পাথর
  for (let i = 0; i < 16; i++) {
    const x = R() * W, s = 0.6 + R() * 0.9;
    g.fillStyle = R() > 0.5 ? '#7a5a4a' : '#5a4236';
    g.beginPath(); g.ellipse(x, GROUND + 6, 10 * s, 5 * s, 0, 0, Math.PI * 2); g.fill();
  }

  // প্ল্যাটফর্ম: ইস্পাত + হ্যাজার্ড স্ট্রাইপ
  for (const pl of PLATFORMS) {
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.fillRect(pl.x + 6, pl.y + pl.h, pl.w - 6, 6);

    const pg = g.createLinearGradient(0, pl.y, 0, pl.y + pl.h);
    pg.addColorStop(0, '#6b7a8f');
    pg.addColorStop(1, '#2f3a4a');
    g.fillStyle = pg;
    g.fillRect(pl.x, pl.y, pl.w, pl.h);

    // ওপরের হ্যাজার্ড স্ট্রাইপ
    g.save();
    g.beginPath(); g.rect(pl.x, pl.y - 5, pl.w, 6); g.clip();
    for (let sx = pl.x - 10; sx < pl.x + pl.w + 10; sx += 12) {
      g.fillStyle = '#ffd166';
      g.beginPath();
      g.moveTo(sx, pl.y + 1); g.lineTo(sx + 6, pl.y + 1);
      g.lineTo(sx + 12, pl.y - 5); g.lineTo(sx + 6, pl.y - 5);
      g.closePath(); g.fill();
      g.fillStyle = '#1b1b1b';
      g.beginPath();
      g.moveTo(sx + 6, pl.y + 1); g.lineTo(sx + 12, pl.y + 1);
      g.lineTo(sx + 18, pl.y - 5); g.lineTo(sx + 12, pl.y - 5);
      g.closePath(); g.fill();
    }
    g.restore();

    // রিভেট
    g.fillStyle = '#c0cad6';
    for (let bx = pl.x + 8; bx < pl.x + pl.w; bx += 26) blob(g, bx, pl.y + pl.h / 2, 1.6);
  }

  // ভিগনেট
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.65);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(10,0,20,0.45)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);

  return b;
}

/* ---------- খেলার অবস্থা ---------- */
function resetRound() {
  p1 = mk(190, GROUND, 1, THEME.p1);
  p2 = mk(750, GROUND, -1, THEME.p2);
  bullets = []; grenades = []; sparks = []; rings = [];
  timeLeft = 90; ko = '';
}

function connectOnline() {
  if (ws) { ws.close(); ws = null; }
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(proto + '//' + location.host);
  ws.onopen = () => {
    ws.send(JSON.stringify({ type: 'join', room: (roomEl.value || 'DUNE1').trim().toUpperCase() }));
    statusEl.textContent = 'Online Room: Connecting...';
  };
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.type === 'init') { slot = m.slot; resetRound(); statusEl.textContent = 'Online Room: Player ' + slot; }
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
    if (!timeLeft) ko = p1.hp >= p2.hp ? 'NOVA WINS' : 'KITE WINS';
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
  addSparks(b.x, b.y, THEME.bolt, 5);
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
    if (Math.random() < 0.7) sparks.push({ x: s.x + s.w / 2 - s.facing * 6, y: s.y - 6, vx: (Math.random() - .5) * 2, vy: 3 + Math.random() * 3, life: 10, color: '#7df9ff' });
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
  addSparks(target.x + target.w / 2, target.y - target.h / 2, target.shield ? '#7df9ff' : '#ff595e', 10);
  if (target.hp === 0) ko = target === p1 ? 'KITE WINS' : 'NOVA WINS';
}

/* ---------- আঁকা: রোবট-সৈনিক ---------- */
function drawSoldier(s, label) {
  ctx.save();
  const cx = s.x + s.w / 2;
  const th = s.th;
  const onGround = s.y >= GROUND - 1;
  const moving = Math.abs(s.vx) > 0.6 && !s.jetting && onGround;
  const step = moving ? Math.sin(frame * 0.45) : 0;
  const body = s.flash ? '#ffffff' : th.body;

  // ছায়া
  const lift = Math.max(0, GROUND - s.y);
  ctx.fillStyle = 'rgba(40,10,20,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, GROUND + 4, Math.max(6, 16 - lift * 0.03), 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // জেট ফ্লেম (পিঠ থেকে)
  if (s.jetting) {
    const fx = cx - s.facing * 10;
    const grd = ctx.createLinearGradient(0, s.y - 16, 0, s.y + 16);
    grd.addColorStop(0, '#e0fffa');
    grd.addColorStop(0.4, '#7df9ff');
    grd.addColorStop(1, 'rgba(0,120,255,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.moveTo(fx - 3, s.y - 20);
    ctx.lineTo(fx - 8, s.y + 8 + Math.random() * 10);
    ctx.lineTo(fx + 2, s.y + 8);
    ctx.closePath(); ctx.fill();
  }

  // পা
  ctx.fillStyle = th.dark;
  rr(ctx, cx - 9, s.y - 17 - Math.max(0, step) * 2, 7, 15, 2); ctx.fill();
  rr(ctx, cx + 2, s.y - 17 - Math.max(0, -step) * 2, 7, 15, 2); ctx.fill();
  ctx.fillStyle = '#1b1b24';
  rr(ctx, cx - 10, s.y - 4 - Math.max(0, step) * 2, 9, 4, 2); ctx.fill();
  rr(ctx, cx + 1, s.y - 4 - Math.max(0, -step) * 2, 9, 4, 2); ctx.fill();

  // পিছনের হাত
  ctx.fillStyle = th.dark;
  rr(ctx, cx - 13 - s.facing * 2, s.y - 34, 5, 13, 2); ctx.fill();

  // শরীর (গোলাকার)
  const tg = ctx.createLinearGradient(0, s.y - 40, 0, s.y - 14);
  tg.addColorStop(0, body);
  tg.addColorStop(1, s.flash ? '#dddddd' : th.dark);
  ctx.fillStyle = tg;
  rr(ctx, cx - 11, s.y - 40, 22, 26, 7); ctx.fill();

  // বুকের প্যানেল ও ব্যাটারি
  ctx.fillStyle = 'rgba(20,10,30,0.45)';
  rr(ctx, cx - 7, s.y - 30, 14, 9, 2); ctx.fill();
  ctx.fillStyle = th.visor;
  blob(ctx, cx, s.y - 25.5, 2.2);

  // জেটপ্যাক (পিঠে)
  ctx.fillStyle = '#2a2a3a';
  rr(ctx, cx - 16 + s.facing * 4, s.y - 38, 6, 18, 2); ctx.fill();

  // বন্দুক (প্লাজমা রাইফেল)
  const gx = s.facing === 1 ? cx + 4 : cx - 32;
  ctx.fillStyle = '#3a3f55';
  rr(ctx, gx, s.y - 30, 28, 7, 2); ctx.fill();
  ctx.fillStyle = th.visor;
  ctx.fillRect(s.facing === 1 ? gx + 24 : gx + 2, s.y - 28, 4, 3);
  ctx.fillStyle = '#23263a';
  ctx.fillRect(s.facing === 1 ? gx + 8 : gx + 16, s.y - 24, 6, 8);

  // সামনের হাত
  ctx.fillStyle = body;
  rr(ctx, cx + 2, s.y - 34, 6, 12, 2); ctx.fill();

  // মাজল ফ্ল্যাশ (প্লাজমা)
  if (s.gunFlash > 0) {
    const mx = s.facing === 1 ? gx + 30 : gx - 4;
    const my = s.y - 27;
    const len = 10 + Math.random() * 8;
    ctx.fillStyle = '#e0fffa';
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + s.facing * len, my - 5);
    ctx.lineTo(mx + s.facing * len * 0.6, my);
    ctx.lineTo(mx + s.facing * len, my + 5);
    ctx.closePath(); ctx.fill();
  }

  // মাথা (ভাইজার সহ হেলমেট)
  ctx.fillStyle = s.flash ? '#ffffff' : '#cfd8e3';
  rr(ctx, cx - 9, s.y - 52, 18, 14, 6); ctx.fill();
  ctx.fillStyle = '#10141f';
  rr(ctx, cx + (s.facing === 1 ? -4 : -7), s.y - 48, 11, 6, 3); ctx.fill();
  ctx.fillStyle = th.visor;
  ctx.fillRect(cx + (s.facing === 1 ? -2 : -5), s.y - 46.5, 7, 2);

  // ঢাল
  if (s.shield) {
    const pulse = 0.6 + Math.sin(frame * 0.2) * 0.2;
    ctx.strokeStyle = 'rgba(125,249,255,' + pulse + ')';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, s.y - 26, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(125,249,255,0.12)';
    ctx.beginPath(); ctx.arc(cx, s.y - 26, 34, 0, Math.PI * 2); ctx.fill();
  }

  // নাম ও এইচপি বার
  ctx.textAlign = 'center';
  ctx.font = 'bold 11px system-ui';
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillText(label, cx + 1, s.y - 67);
  ctx.fillStyle = '#fbe9ff';
  ctx.fillText(label, cx, s.y - 68);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(cx - 18, s.y - 63, 36, 4);
  ctx.fillStyle = s.hp > 50 ? '#7df9ff' : (s.hp > 25 ? '#ffd166' : '#ff595e');
  ctx.fillRect(cx - 18, s.y - 63, 36 * (s.hp / 100), 4);

  ctx.restore();
}

function drawBullet(b) {
  ctx.strokeStyle = 'rgba(0,245,212,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(b.x - b.vx * 2.5, b.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.fillStyle = THEME.bolt;
  rr(ctx, b.x - 6, b.y - 2, 12, 4, 2); ctx.fill();
}

function drawGrenade(g) {
  const pulse = 1 + Math.sin(frame * 0.4) * 0.12;
  ctx.fillStyle = 'rgba(255,95,162,0.3)';
  blob(ctx, g.x, g.y, 9 * pulse);
  ctx.fillStyle = THEME.orb;
  blob(ctx, g.x, g.y, 6);
  ctx.fillStyle = '#ffe0f0';
  blob(ctx, g.x - 2, g.y - 2, 2);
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
      addSparks(g.x, g.y, '#ff5fa2', 26);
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

  // স্ক্রিন পরিষ্কার
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0d0716';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.restore();

  ctx.save();
  // fitCanvas-এর স্কেল বজায় রেখে আঁকা
  if (shake > 0) { ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake *= 0.82; }

  ctx.drawImage(bgCanvas, 0, 0, W, H);

  // ভাসমান মেঘ
  for (const cl of clouds) {
    cl.x += cl.v;
    if (cl.x > W + 80) cl.x = -80;
    drawCloud(cl.x, cl.y, cl.s);
  }

  drawSoldier(p1, THEME.p1.name);
  drawSoldier(p2, THEME.p2.name);

  for (const b of bullets) drawBullet(b);
  for (const g of grenades) drawGrenade(g);

  // ধুলোর কণা
  if (frame % 6 === 0 && dust.length < 60) {
    dust.push({ x: Math.random() * W, y: GROUND - Math.random() * 200, r: 0.8 + Math.random() * 1.4,
      vx: 0.6 + Math.random() * 1.2, vy: 0.1 + Math.random() * 0.3, a: 0.2 + Math.random() * 0.3 });
  }
  for (let i = dust.length - 1; i >= 0; i--) {
    const d = dust[i];
    d.x += d.vx; d.y += d.vy;
    drawDust(d);
    if (d.x > W + 10 || d.y > GROUND) dust.splice(i, 1);
  }

  // বিস্ফোরণের রিং
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.r += 6; r.life--;
    ctx.globalAlpha = Math.max(0, r.life / 18);
    ctx.strokeStyle = '#ff5fa2';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
    if (r.life <= 0) rings.splice(i, 1);
  }

  // স্পার্ক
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
      roomName = String(msg.room || 'DUNE1').slice(0, 16);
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

server.listen(PORT, () => console.log('Dune Protocol running on ' + PORT));