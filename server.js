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
  *{box-sizing:border-box;user-select:none;-webkit-tap-highlight-color:transparent}
  body{margin:0;background:#0b1116;color:#e6f1ec;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;min-height:100vh}
  .top{width:100%;max-width:980px;padding:10px 14px;display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:center}
  .bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
  select,input,button{background:#162229;color:#fff;border:1px solid #2e453b;padding:7px 11px;border-radius:8px;font-size:14px}
  button.primary{background:#2d6a4f;border-color:#40916c;font-weight:700;cursor:pointer}
  .wrap{position:relative;width:100%;max-width:980px;aspect-ratio:16/9;background:#121d22;border:1px solid #2b4238;border-radius:14px;overflow:hidden}
  canvas{width:100%;height:100%;display:block}
  .hud{position:absolute;top:12px;left:12px;right:12px;display:grid;grid-template-columns:1fr auto 1fr;gap:12px;align-items:center;pointer-events:none}
  .hpbox{height:16px;background:rgba(10,16,18,.85);border:1px solid #4c6b5c;border-radius:999px;overflow:hidden}
  .hp{height:100%;width:100%}
  .p1{background:linear-gradient(90deg,#52b788,#2b9348)}
  .p2{background:linear-gradient(90deg,#f77f00,#d62828);margin-left:auto}
  .fuel{height:6px;margin-top:4px;background:rgba(10,16,18,.7);border-radius:999px;overflow:hidden}
  .fuel>i{display:block;height:100%;background:#4cc9f0;width:100%}
  .tm{font-weight:800;font-size:19px;padding:3px 12px;background:rgba(8,14,16,.85);border-radius:8px}
  .status{font-size:12px;color:#95b8a8}
  .pad{width:100%;max-width:980px;padding:12px 14px 20px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}
  .grp{display:flex;gap:8px}
  .tbtn{width:60px;height:60px;border-radius:14px;font-weight:700;background:#17242b;border:1px solid #355246;color:#fff;touch-action:none}
  .fire{background:#c1121f;border-color:#ff4d5a}
  .nade{background:#b5651d;border-color:#f4a261}
  .shd{background:#1d4ed8;border-color:#60a5fa}
</style>
</head>
<body>
  <div class="top">
    <div>
      <strong>BATTLE ARENA 8 • MILITIA 2D</strong>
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

  <div class="wrap">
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
    <canvas id="c" width="980" height="550"></canvas>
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

const GROUND = 475;
const PLATFORMS = [
  { x: 140, y: 350, w: 200, h: 14 },
  { x: 640, y: 350, w: 200, h: 14 },
  { x: 380, y: 235, w: 220, h: 14 }
];

let ws = null, slot = 1, timeLeft = 90, ko = '', shake = 0, tick = 0;
let bullets = [], grenades = [], sparks = [];

const mk = (x, y, facing, color, helm) => ({
  x, y, vx: 0, vy: 0, w: 34, h: 52, facing, color, helm,
  hp: 100, fuel: 100, shield: false, fireCd: 0, nadeCd: 0, flash: 0, jetting: false
});

let p1 = mk(190, GROUND, 1, '#52b788', '#2d6a4f');
let p2 = mk(750, -1, '#e76f51', '#9b2226');
const inp = { left:false, right:false, jet:false, fire:false, nade:false, shield:false };

function resetRound() {
  p1 = mk(190, GROUND, 1, '#52b788', '#2d6a4f');
  p2 = mk(750, GROUND, -1, '#e76f51', '#9b2226');
  bullets = []; grenades = []; sparks = [];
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
    sparks.push({ x, y, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp, life: 16 + Math.random()*10, color });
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
  const b = {
    x: shooter.x + shooter.w/2 + shooter.facing * 24,
    y: shooter.y - shooter.h*0.56,
    vx: shooter.facing * 14,
    owner, life: 55
  };
  bullets.push(b);
  addSparks(b.x, b.y, '#ffd166', 4);
  sendShot('bullet', b);
}

function throwNade(shooter, owner) {
  if (shooter.nadeCd > 0 || ko) return;
  shooter.nadeCd = 140;
  const g = {
    x: shooter.x + shooter.w/2 + shooter.facing * 16,
    y: shooter.y - shooter.h*0.7,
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
    if (Math.random() < 0.7) sparks.push({ x: s.x + s.w/2 - s.facing*6, y: s.y - 6, vx: (Math.random()-.5)*2, vy: 3 + Math.random()*3, life: 10, color: '#4cc9f0' });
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
  s.x = Math.max(20, Math.min(c.width - 20 - s.w, s.x));
  s.y = Math.max(50, s.y);

  if (s.fireCd) s.fireCd--;
  if (s.nadeCd) s.nadeCd--;
  if (s.flash) s.flash--;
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
  addSparks(target.x + target.w/2, target.y - target.h/2, target.shield ? '#60a5fa' : '#ff595e', 10);
  if (target.hp === 0) ko = target === p1 ? 'BRAVO WINS' : 'ALPHA WINS';
}

function drawSoldier(s, label) {
  ctx.save();
  if (s.jetting) {
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath(); ctx.moveTo(s.x + s.w/2 - s.facing*8, s.y - 16);
    ctx.lineTo(s.x + s.w/2 - s.facing*8 - 6, s.y + 8 + Math.random()*10);
    ctx.lineTo(s.x + s.w/2 - s.facing*8 + 6, s.y + 8); ctx.fill();
  }
  ctx.fillStyle = s.flash ? '#ffffff' : s.color;
  ctx.fillRect(s.x + 6, s.y - 36, s.w - 12, 26);
  ctx.fillRect(s.x + 8, s.y - 10, 6, 10);
  ctx.fillRect(s.x + s.w - 14, s.y - 10, 6, 10);
  ctx.fillStyle = s.flash ? '#ffffff' : s.helm;
  ctx.beginPath(); ctx.arc(s.x + s.w/2, s.y - 43, 11, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = '#1d3557';
  ctx.fillRect(s.x + s.w/2 + (s.facing===1?1:-11), s.y - 46, 10, 5);
  ctx.fillStyle = '#334155';
  ctx.fillRect(s.x + s.w/2 + (s.facing===1?0:-26), s.y - 30, 26, 7);
  if (s.shield) {
    ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(s.x + s.w/2, s.y - 26, 34, 0, Math.PI*2); ctx.stroke();
  }
  ctx.fillStyle = '#cbd5e1'; ctx.font = '11px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(label, s.x + s.w/2, s.y - 59);
  ctx.restore();
}

function loop() {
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
        x:me.x, y:me.y, vx:me.vx, vy:me.vy, facing:me.facing, hp:me.hp, fuel:me.fuel, shield:me.shield, flash:me.flash, jetting:me.jetting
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
    if (b.life <= 0 || b.x < 0 || b.x > c.width) bullets.splice(i, 1);
  }

  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i]; g.vy += 0.35; g.x += g.vx; g.y += g.vy; g.fuse--;
    if (g.y > GROUND) { g.y = GROUND; g.vy *= -0.45; g.vx *= 0.7; }
    if (g.fuse <= 0) {
      addSparks(g.x, g.y, '#fb8500', 22); shake = Math.max(shake, 14);
      for (const [idx, s] of [[1, p1], [2, p2]]) {
        const d = Math.hypot((s.x + s.w/2) - g.x, (s.y - 25) - g.y);
        if (d < 110 && (modeEl.value === 'bot' || g.owner === mySlot)) {
          damageSoldier(s, Math.round((1 - d/110) * 34), (s.x > g.x ? 1 : -1) * 9);
        }
      }
      grenades.splice(i, 1);
    }
  }

  hp1El.style.width = p1.hp + '%'; hp2El.style.width = p2.hp + '%';
  f1El.style.width = p1.fuel + '%'; f2El.style.width = p2.fuel + '%';

  ctx.save();
  if (shake > 0) { ctx.translate((Math.random()-.5)*shake, (Math.random()-.5)*shake); shake *= 0.82; }
  const grad = ctx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, '#16262e'); grad.addColorStop(1, '#263d42');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, c.width, c.height);

  ctx.fillStyle = '#3b4d47';
  for (const pl of PLATFORMS) ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
  ctx.fillStyle = '#24332d'; ctx.fillRect(0, GROUND, c.width, c.height - GROUND);

  drawSoldier(p1, 'ALPHA'); drawSoldier(p2, 'BRAVO');

  ctx.fillStyle = '#ffe66d';
  for (const b of bullets) ctx.fillRect(b.x - 6, b.y - 2, 12, 4);
  ctx.fillStyle = '#95d5b2';
  for (const g of grenades) { ctx.beginPath(); ctx.arc(g.x, g.y, 6, 0, Math.PI*2); ctx.fill(); }

  for (let i = sparks.length - 1; i >= 0; i--) {
    const sp = sparks[i]; sp.x += sp.vx; sp.y += sp.vy; sp.life--;
    ctx.fillStyle = sp.color; ctx.fillRect(sp.x, sp.y, 4, 4);
    if (sp.life <= 0) sparks.splice(i, 1);
  }

  if (ko) { ctx.fillStyle = '#fff'; ctx.font = 'bold 46px system-ui'; ctx.textAlign = 'center'; ctx.fillText(ko, c.width/2, 210); }
  ctx.restore();
  requestAnimationFrame(loop);
}

const mapK = { KeyA:'left', ArrowLeft:'left', KeyD:'right', ArrowRight:'right', KeyW:'jet', ArrowUp:'jet', Space:'jet', KeyJ:'fire', KeyS:'shield' };
addEventListener('keydown', e => { if (mapK[e.code]) inp[mapK[e.code]] = true; if (e.code==='KeyK') inp.nade=true; });
addEventListener('keyup', e => { if (mapK[e.code]) inp[mapK[e.code]] = false; });
document.querySelectorAll('.tbtn').forEach(b => {
  const k = b.dataset.k;
  const dn = e => { e.preventDefault(); inp[k] = true; };
  const up = e => { e.preventDefault(); if (k!=='nade') inp[k] = false; };
  b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
});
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
