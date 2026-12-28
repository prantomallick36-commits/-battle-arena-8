const http = require('http');
const WebSocket = require('ws');

const PORT = process.env.PORT || 10000;
const rooms = new Map();

const HTML = `<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover" />
<title>Dune Protocol</title>
<style>
  *{box-sizing:border-box;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
  html,body{overscroll-behavior:none}
  body{margin:0;background:#140d22;color:#f3e9ff;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;min-height:100vh}
  .top{width:100%;max-width:980px;padding:8px;display:flex;flex-wrap:wrap;gap:6px;justify-content:space-between;align-items:center}
  .status{font-size:12px;color:#c4b5fd}
  .bar{display:flex;gap:6px}
  select,input,button{background:#261a3f;color:#fff;border:1px solid #5b4a8a;padding:7px 9px;border-radius:8px;font-size:14px}
  .wrap{position:relative;width:100%;max-width:980px;aspect-ratio:16/9;overflow:hidden}
  canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}
  .hud{position:absolute;top:8px;left:8px;right:8px;display:grid;grid-template-columns:1fr auto 1fr;gap:8px;pointer-events:none;z-index:2}
  .hpbox,.fuel{background:rgba(10,6,18,.8);border-radius:99px;overflow:hidden}
  .hpbox{height:12px}
  .fuel{height:5px;margin-top:4px}
  .hp,.fuel i{display:block;height:100%;width:100%}
  .p1{background:#ffb703}
  .p2{background:#ff5fa2;margin-left:auto}
  .fuel i{background:#7df9ff}
  .tm{font-weight:800;padding:2px 10px;background:rgba(10,6,18,.8);border-radius:8px}
  .pad{width:100%;max-width:980px;padding:14px 10px;display:flex;justify-content:space-between;align-items:center;gap:8px}
  .stick{width:128px;height:128px;flex:none;border-radius:50%;background:rgba(91,74,138,.35);border:2px solid #a78bfa;position:relative;touch-action:none}
  .knob{position:absolute;left:36px;top:36px;width:52px;height:52px;border-radius:50%;background:#a78bfa;pointer-events:none}
  .stick.aim{border-color:#5ff5dd}
  .stick.aim .knob{background:#00c2a8}
  .btns{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;max-width:130px}
  .tbtn{width:56px;height:56px;border-radius:50%;font-weight:700;font-size:12px;touch-action:none}

  @media (orientation:landscape) and (max-height:600px) and (pointer:coarse){
    .top{position:fixed;top:30px;left:50%;transform:translateX(-50%);z-index:5;width:auto;padding:0;opacity:.85}
    .top .info{display:none}
    .wrap{position:fixed;inset:0;max-width:none;aspect-ratio:auto}
    .pad{position:fixed;left:0;right:0;bottom:0;max-width:none;padding:10px 24px;align-items:flex-end;pointer-events:none;z-index:4}
    .stick,.tbtn{pointer-events:auto;opacity:.8}
    .stick{width:116px;height:116px}
    .knob{left:30px;top:30px}
    .btns{max-width:200px}
  }
</style>
</head>
<body>
  <div class="top">
    <div class="info"><strong>DUNE PROTOCOL</strong><div id="status" class="status">Mode: VS Bot</div></div>
    <div class="bar">
      <select id="mode"><option value="bot">VS Bot</option><option value="online">Online Room</option></select>
      <input id="room" value="DUNE1" style="width:80px" />
      <button id="join">Start</button>
    </div>
  </div>

  <div class="wrap" id="wrap">
    <div class="hud">
      <div><div class="hpbox"><div id="hp1" class="hp p1"></div></div><div class="fuel"><i id="f1"></i></div></div>
      <div id="tm" class="tm">90</div>
      <div><div class="hpbox"><div id="hp2" class="hp p2"></div></div><div class="fuel"><i id="f2"></i></div></div>
    </div>
    <canvas id="c"></canvas>
  </div>

  <div class="pad">
    <div class="stick" id="moveStick"><div class="knob"></div></div>
    <div class="btns">
      <button class="tbtn" data-k="nade">NADE</button>
      <button class="tbtn" data-k="melee">HIT</button>
      <button class="tbtn" data-k="shield">SHD</button>
    </div>
    <div class="stick aim" id="aimStick"><div class="knob"></div></div>
  </div>

<script>
const $ = id => document.getElementById(id);
const c = $('c'), ctx = c.getContext('2d');
const modeEl = $('mode'), roomEl = $('room'), statusEl = $('status'), wrapEl = $('wrap');

const W = 980, H = 550, GROUND = 475;
const PLATFORMS = [
  { x: 140, y: 350, w: 200, h: 14 },
  { x: 640, y: 350, w: 200, h: 14 },
  { x: 380, y: 235, w: 220, h: 14 }
];
const THEME = {
  p1: { name: 'NOVA', body: '#ffb703', dark: '#8d5a00', visor: '#00f5d4' },
  p2: { name: 'KITE', body: '#ff5fa2', dark: '#7a0038', visor: '#fee440' }
};

let ws = null, slot = 1, timeLeft = 90, ko = '', shake = 0, frame = 0, view = { s: 1, ox: 0, oy: 0 };
let p1, p2, bullets = [], grenades = [], sparks = [];
const move = { x: 0, y: 0 }, aim = { x: 0, y: 0, on: false };
const keys = {}, btn = { nade: false, melee: false, shield: false };
const mouse = { x: 0, y: 0, used: false, down: false };

const mk = (x, a, th) => ({
  x, y: GROUND, vx: 0, vy: 0, w: 34, h: 52, a, facing: Math.cos(a) >= 0 ? 1 : -1, th,
  hp: 100, fuel: 100, shield: false, crouch: false, jetting: false,
  fireCd: 0, nadeCd: 0, meleeCd: 0, meleeT: 0, flash: 0, gunFlash: 0
});

function resetRound() {
  p1 = mk(190, 0, THEME.p1);
  p2 = mk(750, Math.PI, THEME.p2);
  bullets = []; grenades = []; sparks = [];
  timeLeft = 90; ko = '';
}

/* অনলাইন */
function send(data) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(data)); }

function connectOnline() {
  const sock = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  ws = sock;
  statusEl.textContent = 'Connecting...';
  sock.onopen = () => send({ type: 'join', room: (roomEl.value || 'DUNE1').trim().toUpperCase() });
  sock.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.type === 'init') { slot = m.slot; resetRound(); statusEl.textContent = 'Online: Player ' + slot; }
    if (m.type === 'full') statusEl.textContent = 'Room full (2 players)';
    if (m.type === 'peer') resetRound();
    if (m.type === 'state') Object.assign(slot === 1 ? p2 : p1, m.state);
    if (m.type === 'shot') {
      if (m.kind === 'bullet') bullets.push(m.obj);
      if (m.kind === 'nade') grenades.push(m.obj);
      if (m.kind === 'melee') meleeHit(m.obj);
    }
  };
  sock.onclose = () => { if (ws === sock) statusEl.textContent = 'Disconnected'; };
}

$('join').onclick = () => {
  if (ws) { const old = ws; ws = null; old.close(); }
  slot = 1; resetRound();
  if (modeEl.value === 'online') connectOnline();
  else statusEl.textContent = 'Mode: VS Bot';
};
modeEl.onchange = $('join').onclick;

setInterval(() => {
  if (!ko && timeLeft > 0) {
    timeLeft--;
    if (!timeLeft) ko = p1.hp >= p2.hp ? 'NOVA WINS' : 'KITE WINS';
  }
}, 1000);

/* লড়াই */
function addSparks(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 5;
    sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 14 + Math.random() * 8, color });
  }
}

const chestY = s => s.y - (s.crouch ? 18 : 30);
const height = s => s.crouch ? 38 : s.h;

// অনলাইনে প্রত্যেকে নিজের ক্ষতি নিজে হিসাব করে
function damage(t, dmg, kx) {
  if (ko) return;
  if (modeEl.value === 'online' && t !== (slot === 1 ? p1 : p2)) return;
  t.hp = Math.max(0, t.hp - (t.shield ? Math.ceil(dmg * 0.25) : dmg));
  t.vx += kx * (t.shield ? 0.3 : 1);
  t.flash = 7;
  shake = t.shield ? 3 : 8;
  addSparks(t.x + t.w / 2, chestY(t), '#ff595e', 10);
}

function shoot(s, owner) {
  if (s.fireCd > 0 || ko) return;
  s.fireCd = 11; s.gunFlash = 3;
  const spread = s.crouch ? 0 : (Math.random() - 0.5) * 0.07;
  const a = s.a + spread;
  const b = {
    x: s.x + s.w / 2 + Math.cos(s.a) * 30, y: chestY(s) + Math.sin(s.a) * 30,
    vx: Math.cos(a) * 14, vy: Math.sin(a) * 14, owner, life: 60
  };
  bullets.push(b);
  send({ type: 'shot', kind: 'bullet', obj: b });
}

function throwNade(s, owner) {
  if (s.nadeCd > 0 || ko) return;
  s.nadeCd = 140;
  const g = {
    x: s.x + s.w / 2, y: chestY(s) - 8,
    vx: Math.cos(s.a) * 10, vy: Math.sin(s.a) * 10 - 3, owner, fuse: 60
  };
  grenades.push(g);
  send({ type: 'shot', kind: 'nade', obj: g });
}

function meleeHit(m) {
  const t = m.owner === 1 ? p2 : p1;
  const dx = t.x + t.w / 2 - m.x, dy = chestY(t) - m.y;
  if (Math.abs(dy) < 45 && dx * m.dir > -12 && dx * m.dir < 56) damage(t, 30, m.dir * 10);
}

function melee(s, owner) {
  if (s.meleeCd > 0 || ko) return;
  s.meleeCd = 32; s.meleeT = 10;
  const m = { x: s.x + s.w / 2, y: chestY(s), dir: s.facing, owner };
  meleeHit(m);
  send({ type: 'shot', kind: 'melee', obj: m });
}

function step(s, k) {
  const onFloor = s.y >= GROUND || PLATFORMS.some(p => s.y === p.y && s.x + s.w > p.x && s.x < p.x + p.w);
  s.crouch = !!k.down && onFloor && !ko;
  s.shield = !!k.shield && !ko;
  if (!ko) { s.a = k.angle; s.facing = Math.cos(s.a) >= 0 ? 1 : -1; }

  if (!ko) s.vx += (k.mx || 0) * (s.crouch ? 0.4 : 1.2);
  s.vx = Math.max(-6.5, Math.min(6.5, s.vx * 0.86));

  s.jetting = !!k.jet && s.fuel > 1 && !ko;
  if (s.jetting) { s.vy -= 1.15; s.fuel = Math.max(0, s.fuel - 1.3); }
  else s.fuel = Math.min(100, s.fuel + 0.6);

  s.vy = Math.max(-7, s.vy + 0.55);
  const prevY = s.y;
  s.x += s.vx; s.y += s.vy;
  for (const p of PLATFORMS) {
    if (s.vy >= 0 && prevY <= p.y && s.y >= p.y && s.x + s.w > p.x && s.x < p.x + p.w) { s.y = p.y; s.vy = 0; }
  }
  if (s.y > GROUND) { s.y = GROUND; s.vy = 0; }
  if (s.y < 60) { s.y = 60; s.vy = 0; }
  s.x = Math.max(10, Math.min(W - 10 - s.w, s.x));

  for (const t of ['fireCd', 'nadeCd', 'meleeCd', 'meleeT', 'flash', 'gunFlash']) if (s[t] > 0) s[t]--;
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
    if (Math.hypot(aim.x, aim.y) > 0.75) fire = true;
  } else if (mouse.used) {
    angle = Math.atan2(mouse.y - chestY(me), mouse.x - (me.x + me.w / 2));
    if (mouse.down) fire = true;
  } else if (mx) angle = mx > 0 ? 0 : Math.PI;

  return { mx, jet, down, angle, fire, shield: btn.shield || !!keys.KeyL,
    nade: btn.nade || !!keys.KeyK, melee: btn.melee || !!keys.KeyF };
}

function botInput() {
  const dx = p1.x - p2.x, dy = p1.y - p2.y, d = Math.hypot(dx, dy);
  return {
    mx: Math.abs(dx) > 200 ? Math.sign(dx) : 0,
    jet: dy < -60 && p2.fuel > 25,
    down: false,
    angle: Math.atan2(chestY(p1) - chestY(p2), dx) + (Math.random() - 0.5) * 0.25,
    fire: d < 520 && Math.random() < 0.06,
    nade: d < 380 && Math.random() < 0.004,
    melee: d < 50,
    shield: Math.random() < 0.01
  };
}

function act(s, owner, k) {
  step(s, k);
  if (k.fire) shoot(s, owner);
  if (k.nade) throwNade(s, owner);
  if (k.melee) melee(s, owner);
}

function update() {
  frame++;
  const online = modeEl.value === 'online';
  const me = online && slot === 2 ? p2 : p1;
  act(me, online ? slot : 1, myInput(me));
  btn.nade = false; btn.melee = false;
  if (!online) act(p2, 2, botInput());
  else if (frame % 2 === 0) {
    const { x, y, vx, vy, a, facing, hp, fuel, shield, crouch, jetting, meleeT, flash, gunFlash } = me;
    send({ type: 'state', state: { x, y, vx, vy, a, facing, hp, fuel, shield, crouch, jetting, meleeT, flash, gunFlash } });
  }

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i]; b.x += b.vx; b.y += b.vy; b.life--;
    const t = b.owner === 1 ? p2 : p1;
    if (b.x > t.x && b.x < t.x + t.w && b.y > t.y - height(t) && b.y < t.y) {
      damage(t, 9, Math.sign(b.vx) * 4);
      bullets.splice(i, 1); continue;
    }
    if (b.life <= 0 || b.x < 0 || b.x > W || b.y < 0 || b.y > GROUND) bullets.splice(i, 1);
  }

  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i]; g.vy += 0.35; g.x += g.vx; g.y += g.vy; g.fuse--;
    if (g.y > GROUND) { g.y = GROUND; g.vy *= -0.45; g.vx *= 0.7; }
    if (g.x < 6 || g.x > W - 6) g.vx *= -0.7;
    if (g.fuse > 0) continue;
    addSparks(g.x, g.y, '#ff5fa2', 26); addSparks(g.x, g.y, '#ffd166', 14); shake = 14;
    for (const s of [p1, p2]) {
      const d = Math.hypot(s.x + s.w / 2 - g.x, chestY(s) - g.y);
      if (d < 110) damage(s, Math.round((1 - d / 110) * 34), (s.x > g.x ? 1 : -1) * 9);
    }
    grenades.splice(i, 1);
  }

  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i]; p.x += p.vx; p.y += p.vy; p.vy += 0.15;
    if (--p.life <= 0) sparks.splice(i, 1);
  }
  if (!ko && p1.hp <= 0) ko = 'KITE WINS';
  if (!ko && p2.hp <= 0) ko = 'NOVA WINS';
}

/* আঁকা */
function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }

function buildBg() {
  const b = document.createElement('canvas');
  b.width = W; b.height = H;
  const g = b.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, '#2b1a4a'); sky.addColorStop(0.5, '#7a2e6b'); sky.addColorStop(1, '#ffad6b');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  g.fillStyle = '#ffe9b0'; circle(g, 800, 230, 46);
  g.fillStyle = '#6b3a5b';
  for (const [x, w, h] of [[60, 220, 210], [520, 180, 160]]) {
    g.beginPath(); g.moveTo(x, GROUND); g.lineTo(x + 25, GROUND - h);
    g.lineTo(x + w - 25, GROUND - h); g.lineTo(x + w, GROUND); g.fill();
  }
  for (const [base, color, f] of [[340, '#b5583a', 0.012], [400, '#d07a45', 0.021]]) {
    g.fillStyle = color; g.beginPath(); g.moveTo(0, GROUND);
    for (let x = 0; x <= W; x += 20) g.lineTo(x, base + Math.sin(x * f + base) * 24);
    g.lineTo(W, GROUND); g.fill();
  }
  // ক্যাকটাস
  g.fillStyle = '#4f7040';
  for (const [x, s] of [[40, 1], [118, 0.6], [360, 0.8], [465, 0.55], [610, 0.9], [890, 1.1], [945, 0.6]]) {
    g.fillRect(x - 5 * s, GROUND - 60 * s, 10 * s, 60 * s);
    g.fillRect(x - 20 * s, GROUND - 40 * s, 18 * s, 7 * s);
    g.fillRect(x - 20 * s, GROUND - 54 * s, 7 * s, 16 * s);
    g.fillRect(x + 5 * s, GROUND - 28 * s, 16 * s, 7 * s);
    g.fillRect(x + 14 * s, GROUND - 44 * s, 7 * s, 18 * s);
  }
  g.fillStyle = '#c4824a'; g.fillRect(0, GROUND, W, H - GROUND);
  g.fillStyle = '#7a4a2c';
  for (let i = 0; i < 160; i++) circle(g, (i * 137) % W, GROUND + 8 + (i * 53) % (H - GROUND - 10), 1 + i % 3);
  for (const p of PLATFORMS) {
    g.fillStyle = '#465368'; g.fillRect(p.x, p.y, p.w, p.h);
    g.fillStyle = '#ffd166';
    for (let x = p.x; x < p.x + p.w; x += 20) g.fillRect(x, p.y, 10, 4);
  }
  return b;
}

function drawSoldier(s) {
  const cx = s.x + s.w / 2, th = s.th, body = s.flash ? '#fff' : th.body;
  const drop = s.crouch ? 12 : 0, cy = chestY(s);
  const step_ = Math.abs(s.vx) > 0.6 && !s.jetting ? Math.sin(frame * 0.45) * 3 : 0;

  if (s.jetting) {
    ctx.fillStyle = '#7df9ff';
    ctx.beginPath(); ctx.moveTo(cx - s.facing * 14, s.y - 20);
    ctx.lineTo(cx - s.facing * 14 - 5, s.y + 6 + Math.random() * 10);
    ctx.lineTo(cx - s.facing * 14 + 5, s.y + 4); ctx.fill();
  }
  ctx.fillStyle = th.dark;
  ctx.fillRect(cx - 9, s.y - 17 + drop - Math.max(0, step_), 7, 17 - drop);
  ctx.fillRect(cx + 2, s.y - 17 + drop - Math.max(0, -step_), 7, 17 - drop);
  ctx.fillStyle = '#2a2a3a'; ctx.fillRect(cx - s.facing * 14 - 4, s.y - 38 + drop, 8, 18);
  ctx.fillStyle = body; ctx.fillRect(cx - 11, s.y - 39 + drop, 22, 24);
  ctx.fillStyle = th.visor; circle(ctx, cx, s.y - 24 + drop, 2.5);
  ctx.fillStyle = '#cfd8e3'; circle(ctx, cx, s.y - 46 + drop, 10);
  ctx.fillStyle = '#10141f'; ctx.fillRect(cx - 6 + s.facing * 3, s.y - 49 + drop, 12, 6);
  ctx.fillStyle = th.visor; ctx.fillRect(cx - 4 + s.facing * 3, s.y - 47 + drop, 8, 2);

  // বন্দুক নিশানার দিকে ঘোরে
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(s.a);
  if (s.facing < 0) ctx.scale(1, -1);
  ctx.fillStyle = '#3a3f55'; ctx.fillRect(2, -4, 28, 7);
  ctx.fillRect(9, 2, 6, 8);
  ctx.fillStyle = th.visor; ctx.fillRect(25, -2, 4, 3);
  ctx.fillStyle = body; ctx.fillRect(0, -3, 13, 6);
  if (s.gunFlash) { ctx.fillStyle = '#e0fffa'; circle(ctx, 34, 0, 6); }
  ctx.restore();

  if (s.meleeT) {
    const mid = s.facing > 0 ? 0 : Math.PI;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, 40, mid - 1 + (10 - s.meleeT) * 0.1, mid + 0.2 + (10 - s.meleeT) * 0.1); ctx.stroke();
  }
  if (s.shield) {
    ctx.strokeStyle = '#7df9ff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, s.y - 26 + drop / 2, 34, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(th.name, cx, s.y - 62 + drop);
}

function render(bg) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#140d22'; ctx.fillRect(0, 0, c.width, c.height);
  const jx = (Math.random() - 0.5) * shake, jy = (Math.random() - 0.5) * shake;
  shake *= 0.82;
  ctx.setTransform(view.s, 0, 0, view.s, view.ox + jx * view.s, view.oy + jy * view.s);
  ctx.drawImage(bg, 0, 0);
  drawSoldier(p1); drawSoldier(p2);
  ctx.fillStyle = '#00f5d4';
  for (const b of bullets) circle(ctx, b.x, b.y, 3.5);
  ctx.fillStyle = '#ff5fa2';
  for (const g of grenades) circle(ctx, g.x, g.y, 6);
  for (const p of sparks) { ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, 4, 4); }
  if (ko) {
    ctx.fillStyle = '#fff'; ctx.font = 'bold 46px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(ko, W / 2, 200);
  }
  $('tm').textContent = timeLeft;
  $('hp1').style.width = p1.hp + '%'; $('hp2').style.width = p2.hp + '%';
  $('f1').style.width = p1.fuel + '%'; $('f2').style.width = p2.fuel + '%';
}

/* স্ক্রিন */
function fit() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = Math.round(wrapEl.clientWidth * dpr);
  c.height = Math.round(wrapEl.clientHeight * dpr);
  const s = Math.min(c.width / W, c.height / H);
  view = { s, ox: (c.width - W * s) / 2, oy: (c.height - H * s) / 2 };
}

/* ইনপুট */
function joystick(el, out) {
  const knob = el.firstElementChild;
  let id = null;
  const set = (x, y) => {
    out.x = x; out.y = y;
    knob.style.transform = 'translate(' + x * 40 + 'px,' + y * 40 + 'px)';
  };
  const drag = e => {
    if (e.pointerId !== id) return;
    const r = el.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2.6);
    let y = (e.clientY - r.top - r.height / 2) / (r.height / 2.6);
    const len = Math.max(1, Math.hypot(x, y));
    set(x / len, y / len);
  };
  const end = e => { if (e.pointerId === id) { id = null; out.on = false; set(0, 0); } };
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); id = e.pointerId; el.setPointerCapture(id);
    out.on = true; mouse.used = false; drag(e);
  });
  el.addEventListener('pointermove', drag);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}
joystick($('moveStick'), move);
joystick($('aimStick'), aim);

document.querySelectorAll('.tbtn').forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => { e.preventDefault(); btn[k] = true; });
  const up = () => { if (k === 'shield') btn[k] = false; };
  b.addEventListener('pointerup', up);
  b.addEventListener('pointercancel', up);
  b.addEventListener('pointerleave', up);
});

addEventListener('keydown', e => { if (e.target !== roomEl) keys[e.code] = true; });
addEventListener('keyup', e => { keys[e.code] = false; });
function point(e) {
  if (e.pointerType !== 'mouse') return;
  const r = c.getBoundingClientRect(), k = c.width / r.width;
  mouse.x = ((e.clientX - r.left) * k - view.ox) / view.s;
  mouse.y = ((e.clientY - r.top) * k - view.oy) / view.s;
  mouse.used = true;
}
c.addEventListener('pointermove', point);
c.addEventListener('pointerdown', e => { point(e); if (e.pointerType === 'mouse') mouse.down = true; });
addEventListener('pointerup', e => { if (e.pointerType === 'mouse') mouse.down = false; });
addEventListener('resize', fit);
addEventListener('orientationchange', () => setTimeout(fit, 200));

/* শুরু: সব ফোনে একই গতি (সেকেন্ডে ৬০ ধাপ) */
resetRound();
fit();
const bg = buildBg();
let last = performance.now(), acc = 0;
function loop(now) {
  acc += Math.min(100, now - last); last = now;
  while (acc >= 1000 / 60) { update(); acc -= 1000 / 60; }
  render(bg);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
</script>
</body></html>`;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(HTML);
});

const wss = new WebSocket.Server({ server });
wss.on('connection', (ws) => {
  let roomName = null, slot = 0;
  const relay = data => {
    for (const peer of (rooms.get(roomName) || new Map()).values()) {
      if (peer !== ws && peer.readyState === 1) peer.send(JSON.stringify(data));
    }
  };
  ws.on('message', (raw) => {
    let msg; try { msg = JSON.parse(raw); } catch { return; }
    if (!msg) return;
    if (msg.type === 'join' && !slot) {
      roomName = String(msg.room || 'DUNE1').slice(0, 16);
      if (!rooms.has(roomName)) rooms.set(roomName, new Map());
      const room = rooms.get(roomName);
      slot = !room.has(1) ? 1 : !room.has(2) ? 2 : 0;
      if (!slot) { ws.send(JSON.stringify({ type: 'full' })); return; }
      room.set(slot, ws);
      ws.send(JSON.stringify({ type: 'init', slot }));
      relay({ type: 'peer' });
    } else if (slot && msg.type === 'state') {
      relay({ type: 'state', state: msg.state });
    } else if (slot && msg.type === 'shot') {
      relay({ type: 'shot', kind: msg.kind, obj: msg.obj });
    }
  });
  ws.on('close', () => {
    const room = rooms.get(roomName);
    if (!slot || !room) return;
    room.delete(slot);
    if (!room.size) rooms.delete(roomName);
  });
});

server.listen(PORT, () => console.log('Dune Protocol running on ' + PORT));
