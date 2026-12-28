const $ = id => document.getElementById(id);
const canvas = $('c'), ctx = canvas.getContext('2d');
const wrapEl = $('wrap');

const THEMES = [
  { suit: '#556b2f', dark: '#36451e', helm: '#6b8e23', band: '#ef4444' },
  { suit: '#3f5161', dark: '#232e38', helm: '#526a80', band: '#38bdf8' },
  { suit: '#6e473b', dark: '#452b23', helm: '#8c5a4a', band: '#facc15' },
  { suit: '#4a4e69', dark: '#2b2d42', helm: '#6c7194', band: '#a855f7' },
  { suit: '#3d5a45', dark: '#243629', helm: '#537a5e', band: '#f97316' },
  { suit: '#5c4d3c', dark: '#382e24', helm: '#7a6650', band: '#22c55e' }
];

/* ---------- প্রোফাইল ও সেটিংস (LocalStorage) ---------- */
const profile = JSON.parse(localStorage.getItem('ba8_profile') || 'null') || {
  name: 'Sarge', avatar: 0, matches: 0, kills: 0, deaths: 0, wins: 0, xp: 0
};
const settings = JSON.parse(localStorage.getItem('ba8_settings') || 'null') || {
  laser: true, joySize: 1.0
};
$('playerName').value = profile.name;

function saveProfile() {
  profile.name = ($('playerName').value || 'Sarge').trim().slice(0, 12);
  localStorage.setItem('ba8_profile', JSON.stringify(profile));
}

function renderAvatars() {
  $('avatarPicker').innerHTML = THEMES.map((t, i) =>
    '<div class="av ' + (profile.avatar === i ? 'sel' : '') + '" data-i="' + i + '" style="background:' + t.helm + ';box-shadow:inset 0 -6px 0 ' + t.band + '"></div>'
  ).join('');
  document.querySelectorAll('.av').forEach(el => {
    el.onclick = () => { profile.avatar = Number(el.dataset.i); saveProfile(); renderAvatars(); AudioEngine.click(); };
  });
}
renderAvatars();

/* ---------- স্ক্রিন ম্যানেজমেন্ট ---------- */
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  $(id).classList.add('active');
  if (id === 'gameScreen') setTimeout(fit, 30);
}

/* ---------- নেটওয়ার্ক ও গেম স্টেট ---------- */
let ws = null, isOnline = false, myId = 'local_me', myHostId = null, currentCode = '';
let activeMap = MAPS.military, activeMode = 'ffa', inGame = false, matchOver = false;
let players = new Map(), bullets = [], grenades = [], pickupStates = [], sparks = [], rings = [], slashes = [];
let timeLeft = 180, redScore = 0, blueScore = 0, shake = 0, frame = 0;
let cam = { x: 400, y: 400, zoom: 1 }, worldScale = 1, bgCanvas = null;

const move = { x: 0, y: 0 }, aim = { x: 0, y: 0, on: false };
const keys = {}, btn = { nade: false, melee: false, shield: false, swap: false, zoom: false, reload: false };
const mouse = { x: 0, y: 0, used: false, down: false };

function showErr(txt) {
  $('menuErr').textContent = txt;
  setTimeout(() => { if ($('menuErr').textContent === txt) $('menuErr').textContent = ''; }, 3500);
}

function connectSocket(onReady) {
  if (location.protocol === 'file:') {
    showErr('অনলাইন খেলতে হলে node server.js চালু করে http://localhost:10000 থেকে খুলুন!');
    return;
  }
  if (ws) { ws.close(); ws = null; }
  const sock = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  ws = sock;
  sock.onopen = () => onReady(sock);
  sock.onerror = () => showErr('সার্ভারের সাথে কানেক্ট করা যাচ্ছে না!');
  sock.onmessage = ev => handleServerMsg(JSON.parse(ev.data));
  sock.onclose = () => {
    if (ws === sock && isOnline && ($('lobbyScreen').classList.contains('active') || inGame)) {
      inGame = false; isOnline = false;
      showScreen('menuScreen');
      showErr('সার্ভার কানেকশন বিচ্ছিন্ন হয়েছে।');
    }
  };
}

function handleServerMsg(m) {
  if (m.type === 'err') { showErr(m.msg); if (ws) { ws.close(); ws = null; } }
  else if (m.type === 'joined') {
    myId = m.id; currentCode = m.code; isOnline = true;
    showScreen('lobbyScreen');
  }
  else if (m.type === 'lobby_state') {
    myHostId = m.hostId;
    $('lobbyCode').textContent = m.code;
    $('lobbyInfo').textContent = 'Players: ' + m.players.length + ' / 8 • ' + (m.mode === 'tdm' ? 'Team Deathmatch' : 'Free For All');
    const isHost = myId === m.hostId;
    $('hostControls').style.display = isHost ? 'flex' : 'none';
    $('btnStartMatch').style.display = isHost ? 'block' : 'none';
    $('btnSwitchTeam').style.display = m.mode === 'tdm' ? 'block' : 'none';
    $('lobbyMode').value = m.mode; $('lobbyMap').value = m.mapId;

    $('lobbyPlayers').innerHTML = m.players.map(p => {
      const tBadge = m.mode === 'tdm' ? '<span class="badge ' + p.team + '">' + p.team.toUpperCase() + '</span> ' : '';
      const hBadge = p.isHost ? '<span class="badge host">HOST</span>' : '';
      return '<div class="l-row"><span>' + p.name + '</span><span>' + tBadge + hBadge + '</span></div>';
    }).join('');
  }
  else if (m.type === 'match_start') {
    startOnlineArena(m.mapId, m.mode, m.timer);
  }
  else if (m.type === 'snapshot' && inGame && isOnline) {
    applySnapshot(m);
  }
  else if (m.type === 'match_end' && inGame && isOnline) {
    finishMatch(m.results, m.red, m.blue);
  }
}

/* ---------- মেনু ও লবি বাটন ---------- */
$('btnCreateRoom').onclick = () => {
  AudioEngine.init(); AudioEngine.click(); saveProfile();
  connectSocket(sock => sock.send(JSON.stringify({
    type: 'create_room', mode: $('createMode').value, mapId: $('createMap').value,
    password: $('createPass').value, name: profile.name, avatar: profile.avatar
  })));
};

$('btnJoinRoom').onclick = () => {
  AudioEngine.init(); AudioEngine.click(); saveProfile();
  const code = $('joinCode').value.trim().toUpperCase();
  if (!code) return showErr('Room Code লিখুন!');
  connectSocket(sock => sock.send(JSON.stringify({
    type: 'join_room', code, password: $('joinPass').value, name: profile.name, avatar: profile.avatar
  })));
};

$('lobbyMode').onchange = $('lobbyMap').onchange = () => {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'lobby_cfg', mode: $('lobbyMode').value, mapId: $('lobbyMap').value }));
};
$('btnSwitchTeam').onclick = () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'switch_team' })); };
$('btnStartMatch').onclick = () => { AudioEngine.click(); if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'start_match' })); };
$('btnCopyCode').onclick = () => { navigator.clipboard?.writeText(currentCode); $('btnCopyCode').textContent = 'Copied!'; setTimeout(() => $('btnCopyCode').textContent = 'Copy Code', 1200); };
$('btnLeaveLobby').onclick = () => { isOnline = false; if (ws) { ws.send(JSON.stringify({ type: 'leave_room' })); ws.close(); ws = null; } showScreen('menuScreen'); };

$('btnPractice').onclick = () => {
  AudioEngine.init(); AudioEngine.click(); saveProfile();
  isOnline = false;
  startPracticeArena($('pracMap').value, $('pracMode').value);
};

$('btnExitGame').onclick = () => {
  inGame = false;
  $('scoreboard').classList.remove('show');
  if (isOnline && ws) { ws.send(JSON.stringify({ type: 'leave_room' })); ws.close(); ws = null; isOnline = false; }
  showScreen('menuScreen');
};

$('btnPlayAgain').onclick = () => {
  $('scoreboard').classList.remove('show');
  if (isOnline) showScreen('lobbyScreen');
  else startPracticeArena(activeMap.id, activeMode);
};

$('btnFsGame').onclick = () => {
  const el = $('gameScreen');
  if (!document.fullscreenElement) el.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
};

/* ---------- মডাল (Weapons / Profile / Settings / Controls) ---------- */
function openModal(title, html) {
  $('modalTitle').textContent = title;
  $('modalBody').innerHTML = html;
  $('modal').classList.add('show');
}
$('btnCloseModal').onclick = () => $('modal').classList.remove('show');

$('btnWeapons').onclick = () => openModal('WEAPONS ARSENAL', Object.values(WEAPONS).map(w =>
  '<div class="w-card"><strong>' + w.name + '</strong> — Damage: ' + (w.dmg * w.count) + ' | Clip: ' + w.clip + ' | Speed: ' + w.spd + '</div>'
).join('') + '<div class="w-card"><strong>Frag Grenade</strong> — Blast Radius: 130 | Max Damage: 85</div>');

$('btnProfile').onclick = () => {
  const lvl = Math.floor(profile.xp / 500) + 1;
  const kd = profile.deaths ? (profile.kills / profile.deaths).toFixed(2) : profile.kills;
  openModal('SOLDIER PROFILE',
    '<p><strong>Name:</strong> ' + profile.name + ' (Level ' + lvl + ')</p>' +
    '<p><strong>XP:</strong> ' + profile.xp + '</p>' +
    '<p><strong>Matches Played:</strong> ' + profile.matches + ' | <strong>Wins:</strong> ' + profile.wins + '</p>' +
    '<p><strong>Total Kills:</strong> ' + profile.kills + ' | <strong>Deaths:</strong> ' + profile.deaths + ' | <strong>K/D:</strong> ' + kd + '</p>'
  );
};

$('btnSettings').onclick = () => {
  openModal('GAME SETTINGS',
    '<label>Sound Volume: <span id="volLbl">' + Math.round(AudioEngine.getVolume() * 100) + '%</span></label>' +
    '<input type="range" id="volSet" min="0" max="100" value="' + Math.round(AudioEngine.getVolume() * 100) + '" style="width:100%;margin:6px 0 12px" />' +
    '<label style="display:flex;align-items:center;gap:8px"><input type="checkbox" id="laserSet" ' + (settings.laser ? 'checked' : '') + ' /> Aim Laser Sight</label>'
  );
  $('volSet').oninput = e => { const v = e.target.value / 100; AudioEngine.setVolume(v); $('volLbl').textContent = e.target.value + '%'; };
  $('laserSet').onchange = e => { settings.laser = e.target.checked; localStorage.setItem('ba8_settings', JSON.stringify(settings)); };
};

$('btnAbout').onclick = () => openModal('CONTROLS',
  '<p><strong>Desktop:</strong><br>A / D: Move | W / Space: Jetpack | S: Crouch<br>Mouse: 360° Aim | Left Click: Shoot | Right Click / G: Grenade<br>F / E: Melee | R: Reload | Q: Swap Weapon | Shift: Shield | Z: Zoom | Tab: Scoreboard</p>' +
  '<p><strong>Mobile:</strong><br>Left Joystick: Move, Drag Up = Jetpack, Drag Down = Crouch<br>Right Joystick: 360° Aim & Shoot<br>Buttons: NADE, HIT (Melee), SHD (Shield), SWAP, RLD, ZOOM</p>'
);

/* ---------- এরিনা ইনিশিয়ালাইজেশন ---------- */
function startOnlineArena(mapId, mode, timer) {
  activeMap = MAPS[mapId] || MAPS.military;
  activeMode = mode; timeLeft = timer; matchOver = false; inGame = true;
  players.clear(); bullets = []; grenades = []; sparks = []; rings = []; slashes = [];
  pickupStates = activeMap.pickups.map(() => 1);
  bgCanvas = buildBg(activeMap);
  $('scoreboard').classList.remove('show');
  $('killfeed').innerHTML = '';
  showScreen('gameScreen');
}

function startPracticeArena(mapId, mode) {
  activeMap = MAPS[mapId] || MAPS.military;
  activeMode = mode; timeLeft = 180; matchOver = false; inGame = true;
  myId = 'local_me';
  players.clear(); bullets = []; grenades = []; sparks = []; rings = []; slashes = [];
  pickupStates = activeMap.pickups.map(() => 0);
  redScore = 0; blueScore = 0;

  const spMe = activeMap.spawns[0];
  players.set(myId, mkLocalPlayer(myId, profile.name, profile.avatar, mode === 'tdm' ? 'red' : 'none', false, spMe));

  const botNames = ['Ghost', 'Viper', 'Ranger', 'Apex', 'Falcon'];
  for (let i = 0; i < 5; i++) {
    const team = mode === 'tdm' ? (i < 2 ? 'red' : 'blue') : 'none';
    const spList = mode === 'tdm' ? activeMap.spawns.filter(s => s.team === team) : activeMap.spawns;
    const sp = spList[(i + 1) % spList.length];
    players.set('bot_' + i, mkLocalPlayer('bot_' + i, botNames[i], (i + 1) % 6, team, true, sp));
  }
  bgCanvas = buildBg(activeMap);
  $('scoreboard').classList.remove('show');
  $('killfeed').innerHTML = '';
  showScreen('gameScreen');
}

function mkLocalPlayer(id, name, avatar, team, isBot, sp) {
  return {
    id, name, avatar, team, isBot,
    x: sp.x, y: sp.y, tx: sp.x, ty: sp.y, vx: 0, vy: 0, a: 0, facing: 1,
    hp: 100, armor: 50, fuel: 100, shd: 100, shield: false, crouch: false, jet: false, onGround: false,
    weps: ['AR', 'SMG'], ammoArr: [28, 40], wepIdx: 0, wep: 'AR', ammo: 28, rld: 0, nades: 3,
    fireCd: 0, nadeCd: 0, meleeCd: 0, meleeT: 0, hurtTimer: 0, dead: 0, inv: 60, k: 0, d: 0, sc: 0
  };
}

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

/* ---------- অনলাইন স্ন্যাপশট ও প্রেডিকশন ---------- */
function applySnapshot(m) {
  timeLeft = m.t; redScore = m.red; blueScore = m.blue;
  const seen = new Set();
  for (const sp of m.players) {
    seen.add(sp.id);
    let p = players.get(sp.id);
    if (!p) {
      p = { ...sp, tx: sp.x, ty: sp.y, ta: sp.a };
      players.set(sp.id, p);
    } else {
      p.tx = sp.x; p.ty = sp.y; p.ta = sp.a;
      p.vx = sp.vx; p.vy = sp.vy; p.facing = sp.facing;
      p.hp = sp.hp; p.armor = sp.armor; p.fuel = sp.fuel; p.shd = sp.shd;
      p.shield = sp.shield; p.crouch = sp.crouch; p.jet = sp.jet;
      p.wep = sp.wep; p.ammo = sp.ammo; p.rld = sp.rld; p.nades = sp.nades;
      p.dead = sp.dead; p.inv = sp.inv; p.k = sp.k; p.d = sp.d; p.sc = sp.sc; p.team = sp.team;
      if (Math.hypot(p.tx - p.x, p.ty - p.y) > 90) { p.x = p.tx; p.y = p.ty; }
    }
  }
  for (const id of players.keys()) if (!seen.has(id)) players.delete(id);

  bullets = m.bullets;
  grenades = m.grenades;
  pickupStates = m.pickups;

  for (const ev of m.events) {
    if (ev.kind === 'shoot' && Math.hypot(ev.x - cam.x - 400, ev.y - cam.y - 250) < 950) AudioEngine.shoot(ev.wKey);
    else if (ev.kind === 'boom') {
      rings.push({ x: ev.x, y: ev.y, r: 8, maxR: ev.r, life: 16 });
      addSparks(ev.x, ev.y, '#fde047', 20); addSparks(ev.x, ev.y, '#f97316', 14);
      AudioEngine.boom();
      const me = players.get(myId);
      if (me && Math.hypot(me.x - ev.x, me.y - ev.y) < 450) shake = Math.max(shake, 11);
    }
    else if (ev.kind === 'melee') { slashes.push({ x: ev.x, y: ev.y, ang: ev.ang, life: 8 }); AudioEngine.melee(); }
    else if (ev.kind === 'hit') {
      addSparks(ev.x, ev.y, ev.shield ? '#38bdf8' : '#ef4444', 7);
      if (ev.id === myId) shake = Math.max(shake, 6);
    }
    else if (ev.kind === 'kill') { addKillFeed(ev.byName + ' eliminated ' + ev.victimName); addSparks(ev.x, ev.y, '#ef4444', 18); }
    else if (ev.kind === 'spark') addSparks(ev.x, ev.y, ev.color, 4);
    else if (ev.kind === 'pickup' && ev.id === myId) AudioEngine.pickup();
  }
}

function finishMatch(results, rScore, bScore) {
  matchOver = true;
  $('sbTitle').textContent = 'MATCH OVER';
  $('sbTeamScore').textContent = activeMode === 'tdm' ? ('RED: ' + rScore + '  vs  BLUE: ' + bScore) : '';
  $('sbList').innerHTML = results.map((p, i) =>
    '<div class="sb-row"><span>' + (i + 1) + '. ' + p.name + (p.team !== 'none' ? ' [' + p.team.toUpperCase() + ']' : '') +
    '</span><span>K:' + p.k + ' D:' + p.d + ' (' + p.sc + ')</span></div>'
  ).join('');
  $('sbBtns').style.display = 'flex';
  $('scoreboard').classList.add('show');

  const meRes = results.find(r => r.id === myId);
  if (meRes) {
    profile.matches++; profile.kills += meRes.k; profile.deaths += meRes.d; profile.xp += meRes.sc;
    if (results[0]?.id === myId || (activeMode === 'tdm' && ((meRes.team === 'red' && rScore > bScore) || (meRes.team === 'blue' && bScore > rScore)))) profile.wins++;
    saveProfile();
  }
}

/* ---------- ইনপুট ও অফলাইন প্র্যাকটিস ফিজিক্স ---------- */
const chestY = s => s.y - (s.crouch ? 18 : 28);
function overlapsWall(x, y, hw, ph) {
  for (const w of activeMap.walls) if (x + hw > w.x && x - hw < w.x + w.w && y > w.y && y - ph < w.y + w.h) return w;
  return null;
}

function gatherInput(me) {
  let mx = move.x, jet = move.y < -0.45, down = move.y > 0.55;
  if (Math.abs(mx) < 0.2) mx = 0;
  if (keys.KeyA || keys.ArrowLeft) mx = -1;
  if (keys.KeyD || keys.ArrowRight) mx = 1;
  if (keys.KeyW || keys.ArrowUp || keys.Space) jet = true;
  if (keys.KeyS || keys.ArrowDown) down = true;

  let angle = me ? me.a : 0, fire = !!keys.KeyJ;
  if (aim.on) {
    if (Math.hypot(aim.x, aim.y) > 0.22) angle = Math.atan2(aim.y, aim.x);
    if (Math.hypot(aim.x, aim.y) > 0.72) fire = true;
  } else if (mouse.used && me) {
    const worldMX = cam.x + mouse.x / worldScale, worldMY = cam.y + mouse.y / worldScale;
    angle = Math.atan2(worldMY - chestY(me), worldMX - me.x);
    if (mouse.down) fire = true;
  } else if (mx) angle = mx > 0 ? 0 : Math.PI;

  const out = {
    mx, jet, down, angle, fire,
    shield: btn.shield || !!keys.KeyL || !!keys.ShiftLeft,
    nade: btn.nade || !!keys.KeyG,
    melee: btn.melee || !!keys.KeyF || !!keys.KeyE,
    swap: btn.swap, reload: btn.reload || !!keys.KeyR
  };
  btn.nade = false; btn.melee = false; btn.swap = false; btn.reload = false;
  return out;
}

function stepLocalPlayer(s, k) {
  if (s.dead > 0) {
    if (--s.dead === 0) {
      const spList = activeMode === 'tdm' ? activeMap.spawns.filter(x => x.team === s.team) : activeMap.spawns;
      const sp = spList[Math.floor(Math.random() * spList.length)] || activeMap.spawns[0];
      s.x = sp.x; s.y = sp.y; s.vx = 0; s.vy = 0;
      s.hp = 100; s.armor = 25; s.fuel = 100; s.shd = 100; s.nades = 3; s.inv = 60;
      s.ammoArr[s.wepIdx] = WEAPONS[s.weps[s.wepIdx]].clip; s.rld = 0;
    }
    return;
  }
  if (k.down) s.crouch = true;
  else if (s.crouch && !overlapsWall(s.x, s.y, 13, 46)) s.crouch = false;

  s.shield = !!k.shield && s.shd > 2;
  if (s.shield) s.shd = Math.max(0, s.shd - 1.1); else s.shd = Math.min(100, s.shd + 0.4);

  const ph = s.crouch ? 30 : 46, hw = 14;
  s.a = k.angle; s.facing = Math.cos(s.a) >= 0 ? 1 : -1;
  s.vx = Math.max(s.crouch ? -2.1 : -3.7, Math.min(s.crouch ? 2.1 : 3.7, (s.vx + (k.mx || 0) * (s.crouch ? 0.34 : 0.62)) * 0.82));

  s.jet = !!k.jet && s.fuel > 1;
  if (s.jet) {
    s.vy -= 0.56; s.fuel = Math.max(0, s.fuel - 0.72);
    if (Math.random() < 0.6) sparks.push({ x: s.x - s.facing * 9, y: s.y - 12, vx: (Math.random() - 0.5) * 1.4, vy: 2 + Math.random() * 1.5, life: 12, color: '#e2e8f0' });
  } else s.fuel = Math.min(100, s.fuel + (s.onGround ? 0.85 : 0.38));
  s.vy = Math.max(-5.5, Math.min(7.2, s.vy + 0.27));

  s.x += s.vx;
  for (const w of activeMap.walls) if (s.y > w.y + 2 && s.y - ph < w.y + w.h - 2 && s.x + hw > w.x && s.x - hw < w.x + w.w) { if (s.vx > 0) s.x = w.x - hw; else s.x = w.x + w.w + hw; s.vx = 0; }
  s.y += s.vy; s.onGround = false;
  for (const w of activeMap.walls) if (s.x + hw > w.x + 2 && s.x - hw < w.x + w.w - 2 && s.y > w.y && s.y - ph < w.y + w.h) { if (s.vy > 0) { s.y = w.y; s.vy = 0; s.onGround = true; } else { s.y = w.y + w.h + ph; s.vy = 0; } }

  if (s.fireCd > 0) s.fireCd--; if (s.nadeCd > 0) s.nadeCd--; if (s.meleeCd > 0) s.meleeCd--; if (s.inv > 0) s.inv--;
  if (++s.hurtTimer > 210 && s.hp < 100 && frame % 5 === 0) s.hp++;

  if (s.rld > 0 && --s.rld === 0) s.ammoArr[s.wepIdx] = WEAPONS[s.weps[s.wepIdx]].clip;
  if (k.reload && s.rld === 0 && s.ammoArr[s.wepIdx] < WEAPONS[s.weps[s.wepIdx]].clip) s.rld = WEAPONS[s.weps[s.wepIdx]].rld;
  if (k.swap) { s.wepIdx = (s.wepIdx + 1) % s.weps.length; s.rld = 0; }
  s.wep = s.weps[s.wepIdx]; s.ammo = s.ammoArr[s.wepIdx];

  if (k.fire && s.fireCd === 0 && s.rld === 0) {
    const w = WEAPONS[s.wep];
    if (s.ammoArr[s.wepIdx] <= 0) s.rld = w.rld;
    else {
      s.ammoArr[s.wepIdx]--; if (s.ammoArr[s.wepIdx] === 0) s.rld = w.rld;
      s.fireCd = w.cd;
      const mx = s.x + Math.cos(s.a) * 26, my = chestY(s) + Math.sin(s.a) * 26;
      for (let i = 0; i < w.count; i++) {
        const ang = s.a + (Math.random() - 0.5) * (s.crouch ? w.spread * 0.35 : w.spread);
        bullets.push({ x: mx, y: my, vx: Math.cos(ang) * w.spd, vy: Math.sin(ang) * w.spd, dmg: w.dmg, c: w.color, e: w.exp, owner: s.id, ownerName: s.name, life: w.range });
      }
      if (Math.hypot(s.x - cam.x - 450, s.y - cam.y - 250) < 900) AudioEngine.shoot(s.wep);
    }
  }
  if (k.nade && s.nadeCd === 0 && s.nades > 0) {
    s.nadeCd = 50; s.nades--;
    grenades.push({ x: s.x + Math.cos(s.a) * 16, y: chestY(s) + Math.sin(s.a) * 16, vx: Math.cos(s.a) * 8.2, vy: Math.sin(s.a) * 8.2 - 1.5, owner: s.id, ownerName: s.name, f: 90 });
  }
  if (k.melee && s.meleeCd === 0) {
    s.meleeCd = 30;
    const hx = s.x + Math.cos(s.a) * 30, hy = chestY(s) + Math.sin(s.a) * 30;
    slashes.push({ x: hx, y: hy, ang: s.a, life: 8 }); AudioEngine.melee();
    for (const t of players.values()) if (t.id !== s.id && t.dead === 0 && t.inv === 0 && Math.hypot(t.x - hx, (t.y - 22) - hy) < 42) localDmg(t, 45, Math.cos(s.a) * 6, s.id, s.name);
  }
}

function localDmg(t, dmg, kx, byId, byName) {
  if (t.hp <= 0 || t.dead > 0 || t.inv > 0) return;
  if (activeMode === 'tdm' && byId && t.id !== byId && players.get(byId)?.team === t.team) return;
  let actual = t.shield ? Math.ceil(dmg * 0.25) : dmg;
  if (t.armor > 0) { const ab = Math.min(t.armor, Math.ceil(actual * 0.5)); t.armor -= ab; actual -= ab; }
  t.hp = Math.max(0, t.hp - actual); t.vx += kx * (t.shield ? 0.3 : 1); t.hurtTimer = 0;
  if (t.id === myId) shake = Math.max(shake, t.shield ? 3 : 7);
  addSparks(t.x, chestY(t), t.shield ? '#38bdf8' : '#ef4444', 7);
  if (t.hp === 0) {
    t.dead = 160; t.d++; addSparks(t.x, chestY(t), '#ef4444', 18);
    const killer = players.get(byId);
    if (killer && killer.id !== t.id) {
      killer.k++; killer.sc += 100;
      if (activeMode === 'tdm') { if (killer.team === 'red') redScore++; else blueScore++; }
    }
    addKillFeed((byName || 'Arena') + ' eliminated ' + t.name);
  }
}

function localBotInput(b) {
  let target = null, bestD = 9999;
  for (const p of players.values()) {
    if (p.id === b.id || p.dead > 0 || (activeMode === 'tdm' && p.team === b.team)) continue;
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (d < bestD) { bestD = d; target = p; }
  }
  if (!target) return { mx: 0, jet: false, down: false, angle: b.a, fire: false };
  const dx = target.x - b.x, dy = (target.y - 22) - (b.y - 24);
  const steps = Math.max(1, Math.floor(bestD / 24));
  let los = true;
  for (let i = 1; i < steps; i++) if (overlapsWall(b.x + dx * (i / steps), b.y - 24 + dy * (i / steps), 2, 2)) { los = false; break; }
  const ceil = overlapsWall(b.x, b.y - 54, 10, 10);
  return {
    mx: Math.abs(dx) > 200 ? Math.sign(dx) : (Math.abs(dx) < 80 ? -Math.sign(dx) : 0),
    jet: !ceil && (dy < -55 || !!overlapsWall(b.x + (dx > 0 ? 28 : -28), b.y - 10, 8, 24)) && b.fuel > 15,
    down: false, angle: Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.14,
    fire: los && bestD < 500 && Math.random() < 0.08,
    nade: los && bestD < 320 && bestD > 120 && Math.random() < 0.005,
    melee: bestD < 42 && Math.random() < 0.12, shield: b.hp < 40 && b.shd > 30
  };
}

function update() {
  if (!inGame || matchOver) return;
  frame++;
  const me = players.get(myId);

  if (isOnline) {
    if (me) {
      const inp = gatherInput(me);
      if (ws && ws.readyState === 1 && (frame % 2 === 0 || inp.nade || inp.melee || inp.swap || inp.reload)) {
        ws.send(JSON.stringify({ type: 'input', inp }));
      }
    }
    for (const p of players.values()) {
      p.x += (p.tx - p.x) * 0.35;
      p.y += (p.ty - p.y) * 0.35;
      if (p.id !== myId) p.a = p.ta ?? p.a;
      else if (me) p.a = gatherInput(me).angle;
      if (p.jet && p.dead === 0 && Math.random() < 0.5) sparks.push({ x: p.x - p.facing * 9, y: p.y - 12, vx: (Math.random() - 0.5) * 1.4, vy: 2 + Math.random() * 1.5, life: 11, color: '#e2e8f0' });
    }
  } else {
    if (me) stepLocalPlayer(me, gatherInput(me));
    for (const p of players.values()) if (p.isBot) stepLocalPlayer(p, localBotInput(p));

    for (let idx = 0; idx < activeMap.pickups.length; idx++) {
      if (pickupStates[idx] > 0) { pickupStates[idx]--; continue; }
      const pk = activeMap.pickups[idx];
      for (const p of players.values()) {
        if (p.dead > 0 || Math.hypot(p.x - pk.x, (p.y - 22) - pk.y) >= 32) continue;
        let ok = false;
        if (pk.kind === 'MEDKIT' && p.hp < 100) { p.hp = Math.min(100, p.hp + 50); pickupStates[idx] = 450; ok = true; }
        else if (pk.kind === 'ARMOR' && p.armor < 100) { p.armor = Math.min(100, p.armor + 50); pickupStates[idx] = 450; ok = true; }
        else if (pk.kind === 'NADE' && p.nades < 5) { p.nades = Math.min(5, p.nades + 2); pickupStates[idx] = 400; ok = true; }
        else if (WEAPONS[pk.kind]) { p.weps[p.wepIdx] = pk.kind; p.ammoArr[p.wepIdx] = WEAPONS[pk.kind].clip; p.rld = 0; pickupStates[idx] = 420; ok = true; }
        if (ok) { if (p.id === myId) AudioEngine.pickup(); break; }
      }
    }

    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i]; b.life--;
      let rem = b.life <= 0;
      for (let s = 0; s < 2 && !rem; s++) {
        b.x += b.vx * 0.5; b.y += b.vy * 0.5;
        if (overlapsWall(b.x, b.y, 2, 2)) {
          if (b.e) localBoom(b.x, b.y, 110, b.dmg, b.owner, b.ownerName); else addSparks(b.x, b.y, b.c, 4);
          rem = true; break;
        }
        for (const t of players.values()) {
          if (t.id === b.owner || t.dead > 0 || t.inv > 0) continue;
          const ph = t.crouch ? 30 : 46;
          if (b.x >= t.x - 14 && b.x <= t.x + 14 && b.y >= t.y - ph && b.y <= t.y) {
            if (b.e) localBoom(b.x, b.y, 110, b.dmg, b.owner, b.ownerName);
            else localDmg(t, b.dmg, b.vx > 0 ? 2.5 : -2.5, b.owner, b.ownerName);
            rem = true; break;
          }
        }
      }
      if (rem) bullets.splice(i, 1);
    }

    for (let i = grenades.length - 1; i >= 0; i--) {
      const g = grenades[i]; g.vy += 0.25; g.x += g.vx;
      if (overlapsWall(g.x, g.y, 5, 5)) { g.x -= g.vx; g.vx *= -0.55; }
      g.y += g.vy;
      if (overlapsWall(g.x, g.y, 5, 5)) { g.y -= g.vy; g.vy *= -0.45; g.vx *= 0.78; }
      if (--g.f <= 0) { localBoom(g.x, g.y, 130, 85, g.owner, g.ownerName); grenades.splice(i, 1); }
    }
  }

  // ক্যামেরা ও HUD
  if (me) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const viewW = canvas.width / dpr, viewH = canvas.height / dpr;
    const baseScale = Math.max(viewW / 940, viewH / 530);
    const wantZoom = (keys.KeyZ || btn.zoom || me.wep === 'SNIPER') ? 0.72 : 1.0;
    cam.zoom += (wantZoom - cam.zoom) * 0.08;
    worldScale = baseScale * cam.zoom;

    const lx = wantZoom < 0.9 ? Math.cos(me.a) * 140 : Math.cos(me.a) * 45;
    const ly = wantZoom < 0.9 ? Math.sin(me.a) * 80 : Math.sin(me.a) * 25;
    cam.x += ((me.x + lx - (viewW / worldScale) / 2) - cam.x) * 0.14;
    cam.y += ((me.y - 28 + ly - (viewH / worldScale) / 2) - cam.y) * 0.14;
    cam.x = Math.max(0, Math.min(Math.max(0, activeMap.width - viewW / worldScale), cam.x));
    cam.y = Math.max(0, Math.min(Math.max(0, activeMap.height - viewH / worldScale), cam.y));

    $('hpBar').style.width = me.hp + '%';
    $('armBar').style.width = me.armor + '%';
    $('jetBar').style.width = me.fuel + '%';
    $('shdBar').style.width = me.shd + '%';
    const wName = (WEAPONS[me.wep] || WEAPONS.AR).name;
    $('wepName').textContent = me.rld > 0 ? wName + ' (Reload)' : wName + ' (' + me.ammo + ')';
    $('nadeCnt').textContent = 'Nades: ' + me.nades;
    $('kd').textContent = activeMode === 'tdm' ? ('R:' + redScore + ' B:' + blueScore + ' | K:' + me.k) : ('K: ' + me.k + ' | D: ' + me.d);
  }
  $('tm').textContent = timeLeft;

  for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.x += p.vx; p.y += p.vy; p.vy += 0.1; if (--p.life <= 0) sparks.splice(i, 1); }
  for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.r += (r.maxR - r.r) * 0.25; if (--r.life <= 0) rings.splice(i, 1); }
  for (let i = slashes.length - 1; i >= 0; i--) { if (--slashes[i].life <= 0) slashes.splice(i, 1); }
  if (shake > 0) shake *= 0.85;
}

function localBoom(x, y, r, maxDmg, ownerId, ownerName) {
  rings.push({ x, y, r: 8, maxR: r, life: 16 });
  addSparks(x, y, '#fde047', 22); addSparks(x, y, '#f97316', 14); AudioEngine.boom();
  const me = players.get(myId);
  if (me && Math.hypot(me.x - x, me.y - y) < 480) shake = Math.max(shake, 11);
  for (const t of players.values()) {
    if (t.dead > 0 || t.inv > 0) continue;
    const d = Math.hypot(t.x - x, (t.y - 22) - y);
    if (d < r) localDmg(t, Math.round(maxDmg * (1 - d / r)), (t.x >= x ? 1 : -1) * 5.5, ownerId, ownerName);
  }
}

/* ---------- রেন্ডারিং ---------- */
function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }

function buildBg(map) {
  const b = document.createElement('canvas'); b.width = 1600; b.height = 900;
  const g = b.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 800);
  sky.addColorStop(0, map.sky[0]); sky.addColorStop(0.55, map.sky[1]); sky.addColorStop(1, map.sky[2]);
  g.fillStyle = sky; g.fillRect(0, 0, 1600, 900);

  if (map.id === 'desert') { g.fillStyle = '#ffe9b0'; circle(g, 1220, 300, 60); }
  g.fillStyle = 'rgba(0,0,0,0.22)';
  g.beginPath(); g.moveTo(0, 800);
  for (let x = 0; x <= 1600; x += 60) g.lineTo(x, 450 + Math.sin(x * 0.007) * 80);
  g.lineTo(1600, 800); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 720, 1600, 180);
  return b;
}

function drawSoldier(s) {
  if (s.dead > 0) return;
  if (s.inv > 0 && Math.floor(frame / 4) % 2 === 0) ctx.globalAlpha = 0.45;
  const th = THEMES[(s.avatar || 0) % THEMES.length];
  const bandCol = s.team === 'red' ? '#ef4444' : (s.team === 'blue' ? '#3b82f6' : th.band);
  const drop = s.crouch ? 12 : 0, cy = chestY(s);
  const step = Math.abs(s.vx) > 0.5 && !s.jet ? Math.sin(frame * 0.35) * 3 : 0;

  if (s.jet) {
    ctx.fillStyle = '#fb923c';
    ctx.beginPath(); ctx.moveTo(s.x - s.facing * 13, s.y - 18);
    ctx.lineTo(s.x - s.facing * 13 - 5, s.y + 4 + Math.random() * 8);
    ctx.lineTo(s.x - s.facing * 13 + 5, s.y + 2); ctx.fill();
  }
  ctx.fillStyle = th.dark;
  ctx.fillRect(s.x - 8, s.y - 16 + drop - Math.max(0, step), 6, 16 - drop);
  ctx.fillRect(s.x + 2, s.y - 16 + drop - Math.max(0, -step), 6, 16 - drop);
  ctx.fillStyle = '#334155'; ctx.fillRect(s.x - s.facing * 14 - 3, s.y - 38 + drop, 7, 18);
  ctx.fillStyle = th.suit; ctx.fillRect(s.x - 10, s.y - 38 + drop, 20, 23);

  ctx.fillStyle = '#f1c27d'; circle(ctx, s.x, s.y - 46 + drop, 10.5);
  ctx.fillStyle = '#111'; circle(ctx, s.x + s.facing * 4, s.y - 45 + drop, 1.8);
  ctx.fillStyle = th.helm; ctx.beginPath(); ctx.arc(s.x, s.y - 47 + drop, 11.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = bandCol; ctx.fillRect(s.x - 11, s.y - 49 + drop, 22, 3);

  if (settings.laser && (s.id === myId || s.wep === 'SNIPER')) {
    ctx.strokeStyle = s.wep === 'SNIPER' ? 'rgba(239,68,68,0.55)' : 'rgba(239,68,68,0.22)';
    ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(s.x, cy);
    ctx.lineTo(s.x + Math.cos(s.a) * (s.wep === 'SNIPER' ? 380 : 160), cy + Math.sin(s.a) * (s.wep === 'SNIPER' ? 380 : 160));
    ctx.stroke();
  }

  ctx.save(); ctx.translate(s.x, cy); ctx.rotate(s.a);
  if (s.facing < 0) ctx.scale(1, -1);
  const len = s.wep === 'SNIPER' ? 34 : (s.wep === 'SMG' ? 18 : 26);
  if (s.wep === 'SMG') { ctx.fillStyle = '#27272a'; ctx.fillRect(4, -7, 16, 5); ctx.fillRect(6, 2, 16, 5); }
  else { ctx.fillStyle = s.wep === 'ROCKET' ? '#3f6212' : '#27272a'; ctx.fillRect(2, -4, len, 6); ctx.fillRect(9, 2, 5, 7); }
  ctx.fillStyle = '#f1c27d'; ctx.fillRect(0, -3, 10, 5);
  ctx.restore();

  if (s.shield) {
    ctx.strokeStyle = '#38bdf8'; ctx.fillStyle = 'rgba(56,189,248,0.16)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(s.x, s.y - 26 + drop / 2, 32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = bandCol; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(s.name, s.x, s.y - 63 + drop);
  if (s.id !== myId) {
    ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(s.x - 16, s.y - 59 + drop, 32, 4);
    ctx.fillStyle = '#22c55e'; ctx.fillRect(s.x - 16, s.y - 59 + drop, 32 * (s.hp / 100), 4);
  }
}

function render() {
  if (!inGame) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const viewW = canvas.width / dpr, viewH = canvas.height / dpr;
  if (bgCanvas) ctx.drawImage(bgCanvas, -(cam.x * 0.2) % 400, 0, viewW + 400, viewH);

  ctx.save(); ctx.scale(worldScale, worldScale);
  const jx = (Math.random() - 0.5) * shake, jy = (Math.random() - 0.5) * shake;
  ctx.translate(-cam.x + jx, -cam.y + jy);

  for (const w of activeMap.walls) {
    if (w.kind === 'dirt') { ctx.fillStyle = activeMap.groundColor; ctx.fillRect(w.x, w.y, w.w, w.h); }
    else if (w.kind === 'crate') { ctx.fillStyle = '#78552b'; ctx.fillRect(w.x, w.y, w.w, w.h); ctx.strokeStyle = '#3e2912'; ctx.lineWidth = 3; ctx.strokeRect(w.x, w.y, w.w, w.h); }
    else { ctx.fillStyle = activeMap.wallColor; ctx.fillRect(w.x, w.y, w.w, w.h); ctx.fillStyle = activeMap.trimColor; ctx.fillRect(w.x, w.y, w.w, 4); }
  }

  for (let i = 0; i < activeMap.pickups.length; i++) {
    const ready = isOnline ? pickupStates[i] === 1 : pickupStates[i] === 0;
    if (!ready) continue;
    const pk = activeMap.pickups[i], bob = Math.sin(frame * 0.08 + i) * 3;
    ctx.fillStyle = pk.kind === 'MEDKIT' ? '#22c55e' : (pk.kind === 'ARMOR' ? '#94a3b8' : (pk.kind === 'NADE' ? '#f97316' : '#eab308'));
    circle(ctx, pk.x, pk.y + bob, 12); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#111'; ctx.font = 'bold 8px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(pk.kind === 'MEDKIT' ? '+HP' : (pk.kind === 'ARMOR' ? 'ARM' : pk.kind.slice(0, 4)), pk.x, pk.y + bob + 3);
  }

  for (const p of players.values()) drawSoldier(p);
  for (const b of bullets) { ctx.strokeStyle = b.c; ctx.lineWidth = b.e ? 5 : 2.5; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 1.4, b.y - b.vy * 1.4); ctx.stroke(); }
  for (const g of grenades) { ctx.fillStyle = '#3f6212'; circle(ctx, g.x, g.y, 6); ctx.fillStyle = g.f < 25 && Math.floor(frame / 3) % 2 ? '#fff' : '#ef4444'; circle(ctx, g.x, g.y - 2, 2); }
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

/* ---------- কন্ট্রোল ও ফিক্সড ৬০ FPS লুপ ---------- */
function fit() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(wrapEl.clientWidth * dpr);
  canvas.height = Math.round(wrapEl.clientHeight * dpr);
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
  el.addEventListener('pointerdown', e => { e.preventDefault(); AudioEngine.init(); id = e.pointerId; el.setPointerCapture(id); out.on = true; mouse.used = false; drag(e); });
  el.addEventListener('pointermove', drag); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
joystick($('moveStick'), move); joystick($('aimStick'), aim);

document.querySelectorAll('.tbtn').forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => { e.preventDefault(); AudioEngine.init(); if (k === 'zoom') btn.zoom = !btn.zoom; else btn[k] = true; });
  const up = () => { if (k === 'shield') btn.shield = false; };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
});

addEventListener('keydown', e => {
  if (!inGame) return;
  AudioEngine.init(); keys[e.code] = true;
  if (e.code === 'KeyQ') btn.swap = true;
  if (e.code === 'KeyG') btn.nade = true;
  if (e.code === 'KeyR') btn.reload = true;
  if (e.code === 'KeyF' || e.code === 'KeyE') btn.melee = true;
  if (e.code === 'Tab') {
    e.preventDefault();
    const list = Array.from(players.values()).sort((a, b) => b.sc - a.sc);
    $('sbTitle').textContent = 'SCOREBOARD';
    $('sbTeamScore').textContent = activeMode === 'tdm' ? ('RED: ' + redScore + '  vs  BLUE: ' + blueScore) : '';
    $('sbList').innerHTML = list.map((p, i) => '<div class="sb-row"><span>' + (i + 1) + '. ' + p.name + '</span><span>K:' + p.k + ' D:' + p.d + '</span></div>').join('');
    $('sbBtns').style.display = 'none'; $('scoreboard').classList.add('show');
  }
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Tab' && !matchOver) $('scoreboard').classList.remove('show'); });

function point(e) { if (e.pointerType !== 'mouse') return; const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.used = true; }
canvas.addEventListener('pointermove', point);
canvas.addEventListener('pointerdown', e => { AudioEngine.init(); point(e); if (e.pointerType === 'mouse') { if (e.button === 0) mouse.down = true; if (e.button === 2) btn.nade = true; } });
addEventListener('pointerup', e => { if (e.pointerType === 'mouse' && e.button === 0) mouse.down = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());

setInterval(() => {
  if (inGame && !isOnline && !matchOver && timeLeft > 0) {
    if (--timeLeft === 0) {
      const results = Array.from(players.values()).sort((a, b) => b.sc - a.sc);
      finishMatch(results, redScore, blueScore);
    }
  }
}, 1000);

let lastTime = performance.now(), acc = 0;
function loop(now) {
  acc += Math.min(now - lastTime, 100); lastTime = now;
  while (acc >= 1000 / 60) { update(); acc -= 1000 / 60; }
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);