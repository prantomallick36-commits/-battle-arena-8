const http = require('http');
const WebSocket = require('ws');

const PORT = process.env.PORT || 10000;
const rooms = new Map();

const HTML = `<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<title>Battle Arena 8 — 2D Fight</title>
<style>
  *{box-sizing:border-box;user-select:none;-webkit-tap-highlight-color:transparent}
  body{margin:0;background:#090d16;color:#eef2ff;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;min-height:100vh}
  .top{width:100%;max-width:960px;padding:10px 14px;display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:center}
  .bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
  select,input,button{background:#141d2e;color:#fff;border:1px solid #2b3a55;padding:7px 11px;border-radius:8px;font-size:14px}
  button.primary{background:#2563eb;border-color:#3b82f6;font-weight:700;cursor:pointer}
  .wrap{position:relative;width:100%;max-width:960px;aspect-ratio:16/9;background:#0f172a;border:1px solid #23324d;border-radius:14px;overflow:hidden}
  canvas{width:100%;height:100%;display:block}
  .hud{position:absolute;top:12px;left:12px;right:12px;display:grid;grid-template-columns:1fr auto 1fr;gap:12px;align-items:center;pointer-events:none}
  .hpbox{height:16px;background:rgba(15,23,42,.85);border:1px solid #475569;border-radius:999px;overflow:hidden}
  .hp{height:100%;width:100%}
  .p1{background:linear-gradient(90deg,#06b6d4,#3b82f6)}
  .p2{background:linear-gradient(90deg,#f97316,#ef4444);margin-left:auto}
  .tm{font-weight:800;font-size:20px;padding:2px 12px;background:rgba(2,6,23,.8);border-radius:8px}
  .status{font-size:12px;color:#94a3b8}
  .pad{width:100%;max-width:960px;padding:12px 14px 20px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}
  .grp{display:flex;gap:8px}
  .tbtn{width:58px;height:58px;border-radius:14px;font-weight:700;background:#162033;border:1px solid #334155;color:#fff;touch-action:none}
  .hit{background:#dc2626;border-color:#f87171}
  .blk{background:#0f766e;border-color:#2dd4bf}
</style>
</head>
<body>
  <div class="top">
    <div>
      <strong>BATTLE ARENA 8 • 2D FIGHT</strong>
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
      <div class="hpbox"><div id="hp1" class="hp p1"></div></div>
      <div id="tm" class="tm">60</div>
      <div class="hpbox"><div id="hp2" class="hp p2"></div></div>
    </div>
    <canvas id="c" width="960" height="540"></canvas>
  </div>

  <div class="pad">
    <div class="grp">
      <button class="tbtn" data-k="left">◀</button>
      <button class="tbtn" data-k="right">▶</button>
      <button class="tbtn" data-k="jump">▲</button>
    </div>
    <div class="grp">
      <button class="tbtn hit" data-k="punch">PUNCH</button>
      <button class="tbtn hit" data-k="kick">KICK</button>
      <button class="tbtn blk" data-k="block">BLOCK</button>
    </div>
  </div>

<script>
const c = document.getElementById('c'), ctx = c.getContext('2d');
const hp1El = document.getElementById('hp1'), hp2El = document.getElementById('hp2');
const tmEl = document.getElementById('tm'), statusEl = document.getElementById('status');
const modeEl = document.getElementById('mode'), roomEl = document.getElementById('room');

const GROUND = 450;
let ws = null, slot = 1, timeLeft = 60, ko = '', shake = 0;

const mk = (x, facing, color) => ({
  x, y: GROUND, vx: 0, vy: 0, w: 46, h: 92, facing, color,
  hp: 100, block: false, atkTimer: 0, atkType: null, cd: 0, flash: 0
});

let p1 = mk(230, 1, '#38bdf8'), p2 = mk(680, -1, '#fb7185');
const inp = { left:false, right:false, jump:false, punch:false, kick:false, block:false };

function resetRound() {
  p1 = mk(230, 1, '#38bdf8');
  p2 = mk(680, -1, '#fb7185');
  timeLeft = 60; ko = '';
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
    if (m.type === 'init') { slot = m.slot; resetRound(); statusEl.textContent = 'Online Room: Player ' + slot; }
    if (m.type === 'state' && m.from !== slot) {
      const target = slot === 1 ? p2 : p1;
      Object.assign(target, m.state);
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
    if (!timeLeft) ko = p1.hp >= p2.hp ? 'P1 WINS' : 'P2 WINS';
  }
}, 1000);

function startAtk(f, type) {
  if (f.cd > 0 || ko) return;
  f.atkType = type; f.atkTimer = type === 'punch' ? 12 : 18; f.cd = type === 'punch' ? 22 : 34;
}

function hitCheck(a, d) {
  if (a.atkTimer <= 0 || a.atkTimer > 9) return;
  const reach = a.atkType === 'punch' ? 78 : 96;
  const hx = a.facing === 1 ? a.x + a.w : a.x - reach;
  if (hx < d.x + d.w && hx + reach > d.x && Math.abs(a.y - d.y) < 75 && !d.flash) {
    const dmg = d.block ? 3 : (a.atkType === 'punch' ? 9 : 15);
    d.hp = Math.max(0, d.hp - dmg);
    d.vx = a.facing * (d.block ? 4 : 11);
    d.flash = 10; shake = d.block ? 4 : 10; a.atkTimer = 0;
    if (d.hp === 0) ko = a === p1 ? 'KO! P1 WINS' : 'KO! P2 WINS';
  }
}

function stepFighter(f, k) {
  f.block = k.block && f.y >= GROUND;
  if (k.left && !f.block) { f.vx = -5.5; f.facing = -1; }
  else if (k.right && !f.block) { f.vx = 5.5; f.facing = 1; }
  else f.vx *= 0.78;
  if (k.jump && f.y >= GROUND) f.vy = -14.5;
  f.vy += 0.72; f.x += f.vx; f.y += f.vy;
  if (f.y > GROUND) { f.y = GROUND; f.vy = 0; }
  f.x = Math.max(40, Math.min(c.width - 40 - f.w, f.x));
  if (f.cd) f.cd--; if (f.atkTimer) f.atkTimer--; if (f.flash) f.flash--;
}

function botCtrl() {
  const dist = p2.x - p1.x, b = { left:false, right:false, jump:false, punch:false, kick:false, block:false };
  if (Math.abs(dist) > 95) { b.left = dist > 0; b.right = dist < 0; }
  else {
    p2.facing = dist > 0 ? -1 : 1;
    if (p1.atkTimer > 0 && Math.random() < .35) b.block = true;
    else if (Math.random() < .06) b.punch = true;
    else if (Math.random() < .04) b.kick = true;
  }
  if (Math.random() < .01) b.jump = true;
  return b;
}

function drawFighter(f) {
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(f.x + f.w/2, GROUND + 6, 30, 8, 0, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = f.flash ? '#fff' : f.color;
  ctx.fillRect(f.x, f.y - f.h, f.w, f.h);
  if (f.block) { ctx.strokeStyle = '#2dd4bf'; ctx.lineWidth = 4; ctx.strokeRect(f.x-6, f.y-f.h-4, f.w+12, f.h+8); }
  if (f.atkTimer > 0) {
    const reach = f.atkType === 'punch' ? 42 : 58;
    ctx.fillStyle = '#fde047';
    ctx.fillRect(f.facing === 1 ? f.x + f.w : f.x - reach, f.y - f.h*0.65, reach, 18);
  }
}

let tick = 0;
function loop() {
  const me = (modeEl.value === 'online' && slot === 2) ? p2 : p1;
  if (inp.punch) { startAtk(me, 'punch'); inp.punch = false; }
  if (inp.kick)  { startAtk(me, 'kick');  inp.kick = false; }

  if (modeEl.value === 'bot') {
    stepFighter(p1, inp);
    stepFighter(p2, botCtrl());
    hitCheck(p1, p2); hitCheck(p2, p1);
  } else {
    stepFighter(me, inp);
    hitCheck(p1, p2); hitCheck(p2, p1);
    if (ws && ws.readyState === 1 && ++tick % 2 === 0) {
      ws.send(JSON.stringify({ type: 'state', state: {
        x:me.x, y:me.y, vx:me.vx, vy:me.vy, facing:me.facing, hp:me.hp, block:me.block, atkTimer:me.atkTimer, atkType:me.atkType, flash:me.flash
      }}));
    }
  }

  hp1El.style.width = p1.hp + '%'; hp2El.style.width = p2.hp + '%';
  ctx.save();
  if (shake > 0) { ctx.translate((Math.random()-.5)*shake, (Math.random()-.5)*shake); shake *= .82; }
  ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#1e293b'; ctx.fillRect(0, GROUND, c.width, c.height - GROUND);
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, GROUND); ctx.lineTo(c.width, GROUND); ctx.stroke();
  drawFighter(p1); drawFighter(p2);
  if (ko) { ctx.fillStyle = '#fff'; ctx.font = 'bold 48px system-ui'; ctx.textAlign = 'center'; ctx.fillText(ko, c.width/2, 210); }
  ctx.restore();
  requestAnimationFrame(loop);
}

const mapK = { KeyA:'left', ArrowLeft:'left', KeyD:'right', ArrowRight:'right', KeyW:'jump', ArrowUp:'jump', KeyS:'block', ArrowDown:'block' };
addEventListener('keydown', e => { if (mapK[e.code]) inp[mapK[e.code]] = true; if (e.code==='KeyJ'||e.code==='Space') inp.punch=true; if (e.code==='KeyK') inp.kick=true; });
addEventListener('keyup', e => { if (mapK[e.code]) inp[mapK[e.code]] = false; });
document.querySelectorAll('.tbtn').forEach(b => {
  const k = b.dataset.k;
  const dn = e => { e.preventDefault(); inp[k] = true; };
  const up = e => { e.preventDefault(); if (k!=='punch'&&k!=='kick') inp[k] = false; };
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
        if (peer !== ws && peer.readyState === 1) {
          peer.send(JSON.stringify({ type: 'state', from: slot, state: msg.state }));
        }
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

server.listen(PORT, () => console.log('Battle Arena 8 running on ' + PORT));
