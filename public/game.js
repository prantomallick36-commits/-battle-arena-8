import * as THREE from 'three';

const $ = id => document.getElementById(id);

/* ---------- Three.js সেটআপ ---------- */
const viewport = $('viewport');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 34, 92);

const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 160);
camera.rotation.order = 'YXZ';
scene.add(camera);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
viewport.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x475569, 1.05));
const sun = new THREE.DirectionalLight(0xfffbeb, 1.15);
sun.position.set(22, 40, 18);
scene.add(sun);

/* ---------- 3D গান ভিউমডেল (হাতে ধরা বন্দুক) ---------- */
const gunGroup = new THREE.Group();
camera.add(gunGroup);
let muzzleMesh = null, gunFlashT = 0;

function buildGunModel(wepId) {
  while (gunGroup.children.length) gunGroup.remove(gunGroup.children[0]);
  const metal = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const wood = new THREE.MeshLambertMaterial({ color: 0x92400e });
  const dark = new THREE.MeshLambertMaterial({ color: 0x0f172a });

  if (wepId === 'PISTOL') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.24), metal);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.07), dark);
    grip.position.set(0, -0.07, 0.06); grip.rotation.x = 0.25;
    gunGroup.add(slide, grip);
  } else if (wepId === 'SMG') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.38), metal);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.05), dark);
    mag.position.set(0, -0.1, -0.04); mag.rotation.x = -0.2;
    gunGroup.add(body, mag);
  } else if (wepId === 'AK47') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.48), metal);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.22), wood);
    stock.position.set(0, -0.02, 0.32);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.07, 0.2), wood);
    hand.position.set(0, -0.01, -0.18);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.06), dark);
    mag.position.set(0, -0.12, -0.05); mag.rotation.x = -0.3;
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.25), dark);
    barrel.position.set(0, 0.01, -0.35);
    gunGroup.add(body, stock, hand, mag, barrel);
  } else if (wepId === 'SNIPER') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.65), new THREE.MeshLambertMaterial({ color: 0x166534 }));
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.45), dark);
    barrel.position.set(0, 0.02, -0.5);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 10), metal);
    scope.rotation.x = Math.PI / 2; scope.position.set(0, 0.08, -0.05);
    gunGroup.add(body, barrel, scope);
  }

  muzzleMesh = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  muzzleMesh.position.set(0, 0.02, wepId === 'SNIPER' ? -0.75 : -0.45);
  muzzleMesh.visible = false;
  gunGroup.add(muzzleMesh);
  gunGroup.position.set(0.25, -0.22, -0.42);
}
buildGunModel('PISTOL');

/* ---------- 3D চৌরাস্তা ম্যাপ তৈরি ---------- */
function makeSignTexture(text, bgHex) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#' + bgHex.toString(16).padStart(6, '0'); g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#0f172a'; g.fillRect(14, 24, 228, 80);
  g.strokeStyle = '#facc15'; g.lineWidth = 4; g.strokeRect(14, 24, 228, 80);
  g.fillStyle = '#facc15'; g.font = 'bold 28px system-ui'; g.textAlign = 'center';
  g.fillText(text, 128, 74);
  return new THREE.CanvasTexture(cv);
}

function makeRoadTexture() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512;
  const g = cv.getContext('2d');
  g.fillStyle = '#334155'; g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#475569';
  for (let i = 0; i < 400; i++) g.fillRect((i * 73) % 512, (i * 139) % 512, 3, 3);
  g.fillStyle = '#f8fafc';
  g.fillRect(252, 0, 8, 512);
  g.fillRect(0, 252, 512, 8);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(MAP_3D.size, MAP_3D.size),
  new THREE.MeshLambertMaterial({ map: makeRoadTexture() })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

for (const b of MAP_3D.boxes) {
  const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
  const mat = b.label
    ? new THREE.MeshLambertMaterial({ map: makeSignTexture(b.label, b.color) })
    : new THREE.MeshLambertMaterial({ color: b.color });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(b.x, b.y, b.z);
  scene.add(mesh);
}

// Site A এবং Site B মার্কার
for (const s of MAP_3D.sites) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(s.r - 0.3, s.r, 32),
    new THREE.MeshBasicMaterial({ color: s.id === 'A' ? 0xef4444 : 0x3b82f6, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2; ring.position.set(s.x, 0.04, s.z);
  scene.add(ring);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 9, 8),
    new THREE.MeshBasicMaterial({ color: s.id === 'A' ? 0xef4444 : 0x3b82f6, transparent: true, opacity: 0.35 })
  );
  beam.position.set(s.x, 4.5, s.z);
  scene.add(beam);
}

const machineMesh = new THREE.Mesh(
  new THREE.BoxGeometry(0.7, 0.6, 0.7),
  new THREE.MeshLambertMaterial({ color: 0xef4444, emissive: 0x7f1d1d })
);
machineMesh.visible = false;
scene.add(machineMesh);

/* ---------- 3D প্লেয়ার মডেল ---------- */
function createAvatarMesh(name, team) {
  const g = new THREE.Group();
  const vestCol = team === 'blue' ? 0x2563eb : 0xdc2626;
  const skinMat = new THREE.MeshLambertMaterial({ color: 0xf1c27d });
  const vestMat = new THREE.MeshLambertMaterial({ color: vestCol });
  const legMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });

  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), legMat);
  legL.position.set(-0.16, 0.36, 0);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), legMat);
  legR.position.set(0.16, 0.36, 0);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.72, 0.36), vestMat);
  torso.position.set(0, 1.06, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), skinMat);
  head.position.set(0, 1.64, 0);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.46), legMat);
  cap.position.set(0, 1.84, 0);
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.65), legMat);
  gun.position.set(0.28, 1.15, -0.35);

  // নাম ট্যাগ
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(16, 12, 224, 40);
  ctx.fillStyle = team === 'blue' ? '#60a5fa' : '#f87171';
  ctx.font = 'bold 26px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(name, 128, 41);
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv) }));
  spr.scale.set(1.8, 0.45, 1); spr.position.set(0, 2.25, 0);

  g.add(legL, legR, torso, head, cap, gun, spr);
  scene.add(g);
  return { group: g, legL, legR, torso, head };
}

/* ---------- ট্রেসার ও পার্টিকল ---------- */
const tracers = [], sparks = [];
function spawnTracer(ox, oy, oz, hx, hy, hz, colorHex) {
  const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(ox, oy, oz), new THREE.Vector3(hx, hy, hz)]);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: colorHex || 0xfde047, transparent: true, opacity: 0.9 }));
  scene.add(line);
  tracers.push({ line, life: 6 });

  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: colorHex || 0xfacc15 }));
    sp.position.set(hx, hy, hz);
    scene.add(sp);
    sparks.push({ mesh: sp, vx: (Math.random() - 0.5) * 0.25, vy: Math.random() * 0.2, vz: (Math.random() - 0.5) * 0.25, life: 14 });
  }
}

/* ---------- গেম স্টেট ---------- */
let ws = null, isOnline = false, inGame = false, myId = 'me', currentCode = '';
let mode = 'rounds', phase = 'fight', roundTimer = 90, redScore = 0, blueScore = 0;
let myState = { x: -26, y: 0, z: 26, vy: 0, yaw: 0, pitch: 0, crouch: false, onGround: true, hp: 100, armor: 0, cash: 3000, wep: 'PISTOL', owned: ['PISTOL'], ammo: { PISTOL: 12 }, rldUntil: 0, lastShot: 0, dead: false, k: 0, d: 0, team: 'red' };
let scoped = false, recoilKick = 0, walkBob = 0, bots = [], remotePlayers = new Map();
const keys = {}, moveStick = { x: 0, y: 0 };
let mouseDown = false, mobileFire = false, bannerTimer = null;

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  $(id).classList.add('active');
  if (id === 'gameScreen') setTimeout(onResize, 30);
}

function showBanner(txt) {
  const b = $('centerBanner'); b.textContent = txt; b.style.display = 'block';
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => { b.style.display = 'none'; }, 2800);
}

function addKF(txt) {
  const d = document.createElement('div'); d.className = 'kf'; d.textContent = txt;
  $('killFeed').prepend(d);
  if ($('killFeed').children.length > 4) $('killFeed').lastChild.remove();
  setTimeout(() => d.remove(), 4500);
}

function headshotSound() {
  AudioEngine.shoot('SNIPER');
  showBanner('★ HEADSHOT! ★');
}

/* ---------- নেটওয়ার্কিং ---------- */
function connectWS(onOpen) {
  if (location.protocol === 'file:') return $('menuErr').textContent = 'প্রথমে টার্মিনালে node server.js চালিয়ে http://localhost:10000 খুলুন!';
  if (ws) ws.close();
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  ws.onopen = () => onOpen(ws);
  ws.onerror = () => $('menuErr').textContent = 'সার্ভারের সাথে কানেক্ট হচ্ছে না!';
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.type === 'err') $('menuErr').textContent = m.msg;
    else if (m.type === 'joined') { myId = m.id; currentCode = m.code; isOnline = true; showScreen('lobbyScreen'); }
    else if (m.type === 'lobby_state') {
      $('lobbyCode').textContent = m.code;
      $('lobbyInfo').textContent = 'Players: ' + m.players.length + '/8 • ' + (m.mode === 'rounds' ? 'Tactical Rounds' : 'Free For All');
      $('btnStart').style.display = m.hostId === myId ? 'block' : 'none';
      $('btnSwitchTeam').style.display = m.mode === 'rounds' ? 'block' : 'none';
      $('lobbyList').innerHTML = m.players.map(p =>
        '<div class="l-row"><span>' + p.name + (p.isHost ? ' (HOST)' : '') + '</span><span class="tag ' + p.team + '">' + p.team.toUpperCase() + '</span></div>'
      ).join('');
    }
    else if (m.type === 'match_start') {
      mode = m.mode; phase = m.phase; roundTimer = m.timer;
      myState.owned = ['PISTOL']; myState.wep = 'PISTOL'; buildGunModel('PISTOL');
      inGame = true; showScreen('gameScreen');
      showBanner('ROUND ' + m.round + ' — ' + phase.toUpperCase() + ' PHASE');
    }
    else if (m.type === 'round_state') {
      phase = m.phase; roundTimer = m.timer; redScore = m.red; blueScore = m.blue;
      machineMesh.visible = false;
      showBanner('ROUND ' + m.round + ' — ' + phase.toUpperCase());
    }
    else if (m.type === 'tick_info') {
      roundTimer = m.timer; phase = m.phase;
      if (m.planted) {
        const s = MAP_3D.sites.find(x => x.id === m.planted.siteId);
        if (s) { machineMesh.visible = true; machineMesh.position.set(s.x, 0.3, s.z); }
        $('hudPhase').textContent = 'PLANTED AT ' + m.planted.siteId + ' (' + m.planted.t + 's)';
      } else $('hudPhase').textContent = phase.toUpperCase();
    }
    else if (m.type === 'round_over') {
      redScore = m.red; blueScore = m.blue;
      showBanner(m.winner.toUpperCase() + ' TEAM WINS! (' + m.reason + ')');
    }
    else if (m.type === 'world' && inGame) {
      const seen = new Set();
      for (const p of m.players) {
        seen.add(p.id);
        if (p.id === myId) {
          if (Math.hypot(p.x - myState.x, p.z - myState.z) > 3.5 || p.dead !== myState.dead) {
            myState.x = p.x; myState.y = p.y; myState.z = p.z;
          }
          myState.hp = p.hp; myState.armor = p.armor; myState.cash = p.cash;
          myState.dead = p.dead; myState.team = p.team; myState.k = p.k; myState.d = p.d;
          if (myState.wep !== p.wep) { myState.wep = p.wep; buildGunModel(p.wep); }
          myState.ammo[p.wep] = p.ammo;
          continue;
        }
        let rp = remotePlayers.get(p.id);
        if (!rp) { rp = { ...p, tx: p.x, ty: p.y, tz: p.z, mesh: createAvatarMesh(p.name, p.team) }; remotePlayers.set(p.id, rp); }
        rp.tx = p.x; rp.ty = p.y; rp.tz = p.z; rp.yaw = p.yaw; rp.crouch = p.crouch; rp.dead = p.dead;
        rp.mesh.group.visible = !p.dead;
      }
      for (const [id, rp] of remotePlayers.entries()) if (!seen.has(id)) { scene.remove(rp.mesh.group); remotePlayers.delete(id); }
    }
    else if (m.type === 'shot_fx') {
      AudioEngine.shoot(m.wep);
      spawnTracer(m.ox, m.oy, m.oz, m.hx, m.hy, m.hz, m.hs ? 0xef4444 : 0xfde047);
      if (m.hs && m.by === myId) headshotSound();
    }
    else if (m.type === 'kill_msg') addKF((m.hs ? '🎯 HS! ' : '') + m.by + ' [' + m.wep + '] ' + m.victim);
    else if (m.type === 'site_alert') showBanner(m.msg);
    else if (m.type === 'match_end') {
      inGame = false; document.exitPointerLock?.();
      $('sbTitle').textContent = 'FINAL SCORE — RED ' + m.red + ' : ' + m.blue + ' BLUE';
      $('sbList').innerHTML = m.results.map((r, i) => '<div class="l-row"><span>' + (i + 1) + '. ' + r.name + '</span><span>K:' + r.k + ' D:' + r.d + '</span></div>').join('');
      $('scoreModal').classList.add('show');
    }
  };
}

/* ---------- মেনু ও শপ ---------- */
$('btnCreate').onclick = () => {
  AudioEngine.init(); AudioEngine.click();
  connectWS(s => s.send(JSON.stringify({ type: 'create_room', mode: $('createMode').value, name: $('playerName').value || 'Boss' })));
};
$('btnJoin').onclick = () => {
  AudioEngine.init(); AudioEngine.click();
  const code = $('joinCode').value.trim().toUpperCase();
  if (!code) return $('menuErr').textContent = 'Room code দিন!';
  connectWS(s => s.send(JSON.stringify({ type: 'join_room', code, name: $('playerName').value || 'Player' })));
};
$('btnSwitchTeam').onclick = () => ws?.send(JSON.stringify({ type: 'switch_team' }));
$('btnStart').onclick = () => ws?.send(JSON.stringify({ type: 'start_match' }));
$('btnLeave').onclick = () => { ws?.close(); isOnline = false; showScreen('menuScreen'); };
$('btnBackMenu').onclick = () => { $('scoreModal').classList.remove('show'); showScreen(isOnline ? 'lobbyScreen' : 'menuScreen'); };
$('btnExitHud').onclick = () => { inGame = false; document.exitPointerLock?.(); ws?.close(); isOnline = false; clearEntities(); showScreen('menuScreen'); };

function clearEntities() {
  for (const r of remotePlayers.values()) scene.remove(r.mesh.group);
  remotePlayers.clear();
  for (const b of bots) scene.remove(b.mesh.group);
  bots = [];
}

function toggleShop(force) {
  const sm = $('shopModal');
  const open = force !== undefined ? force : !sm.classList.contains('show');
  if (open) {
    document.exitPointerLock?.();
    $('shopCash').textContent = myState.cash;
    $('shopItems').innerHTML = Object.values(WEAPONS_3D).filter(w => w.cost > 0).map(w =>
      '<button class="shop-btn" data-buy="' + w.id + '"><strong>' + w.name + '</strong>৳' + w.cost + ' • DMG ' + w.dmg + '</button>'
    ).join('') + '<button class="shop-btn" data-buy="ARMOR"><strong>Kevlar Armor</strong>৳600 • +100 ARM</button>';
    document.querySelectorAll('.shop-btn').forEach(btn => btn.onclick = () => buyItem(btn.dataset.buy));
    sm.classList.add('show');
  } else {
    sm.classList.remove('show');
  }
}

function buyItem(item) {
  AudioEngine.pickup();
  if (isOnline) {
    ws?.send(JSON.stringify({ type: 'buy', item }));
    if (WEAPONS_3D[item] && myState.cash >= WEAPONS_3D[item].cost && !myState.owned.includes(item)) myState.owned.push(item);
  } else {
    if (item === 'ARMOR' && myState.cash >= 600) { myState.cash -= 600; myState.armor = 100; }
    else if (WEAPONS_3D[item] && myState.cash >= WEAPONS_3D[item].cost) {
      myState.cash -= WEAPONS_3D[item].cost;
      if (!myState.owned.includes(item)) myState.owned.push(item);
      myState.wep = item; myState.ammo[item] = WEAPONS_3D[item].clip; buildGunModel(item);
    }
  }
  $('shopCash').textContent = myState.cash;
  toggleShop(false);
}
$('btnShopHud').onclick = () => toggleShop();
$('btnCloseShop').onclick = () => toggleShop(false);

/* ---------- প্র্যাকটিস মোড (VS 3D Bots) ---------- */
$('btnPractice').onclick = () => {
  AudioEngine.init(); AudioEngine.click(); clearEntities();
  isOnline = false; mode = 'practice'; phase = 'fight'; inGame = true;
  const sp = MAP_3D.spawns.red[0];
  myState = { x: sp.x, y: 0, z: sp.z, vy: 0, yaw: 0, pitch: 0, crouch: false, onGround: true, hp: 100, armor: 50, cash: 4500, wep: 'AK47', owned: ['PISTOL', 'SMG', 'AK47', 'SNIPER'], ammo: { PISTOL: 12, SMG: 30, AK47: 25, SNIPER: 5 }, rldUntil: 0, lastShot: 0, dead: false, k: 0, d: 0, team: 'red' };
  buildGunModel('AK47');

  const botSpawns = MAP_3D.spawns.blue;
  for (let i = 0; i < 4; i++) {
    const bs = botSpawns[i % botSpawns.length];
    bots.push({
      name: 'Bot-' + (i + 1), team: 'blue', x: bs.x, y: 0, z: bs.z,
      hp: 100, dead: false, respawnT: 0, cd: 60 + i * 20, dir: Math.random() * Math.PI * 2,
      mesh: createAvatarMesh('Bot-' + (i + 1), 'blue')
    });
  }
  showScreen('gameScreen');
  showBanner('PRACTICE MODE — Press B for Shop, Click to Shoot!');
};

/* ---------- 3D কলিশন ও রে-কাস্ট ---------- */
function rayAABB(ox, oy, oz, dx, dy, dz, minX, maxX, minY, maxY, minZ, maxZ) {
  let tmin = -Infinity, tmax = Infinity;
  for (const [o, d, bmin, bmax] of [[ox, dx, minX, maxX], [oy, dy, minY, maxY], [oz, dz, minZ, maxZ]]) {
    if (Math.abs(d) < 1e-8) { if (o < bmin || o > bmax) return Infinity; }
    else {
      let t1 = (bmin - o) / d, t2 = (bmax - o) / d;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return Infinity;
    }
  }
  return tmax < 0 ? Infinity : Math.max(0, tmin);
}

function collidesBox(x, y, z, r, h) {
  for (const b of MAP_3D.boxes) {
    if (x + r > b.x - b.w / 2 && x - r < b.x + b.w / 2 &&
        z + r > b.z - b.d / 2 && z - r < b.z + b.d / 2 &&
        y + h > b.y - b.h / 2 && y < b.y + b.h / 2) return b;
  }
  return null;
}

function shootNow() {
  if (!inGame || myState.dead || phase === 'buy' || $('shopModal').classList.contains('show')) return;
  const now = performance.now(), w = WEAPONS_3D[myState.wep];
  if (now - myState.lastShot < w.cd || now < myState.rldUntil) return;
  if ((myState.ammo[myState.wep] || 0) <= 0) { triggerReload(); return; }

  myState.lastShot = now;
  myState.ammo[myState.wep]--;
  recoilKick = w.id === 'SNIPER' ? 0.14 : 0.05;
  gunFlashT = 3;
  if (!isOnline) AudioEngine.shoot(w.id);

  const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(myState.pitch + (Math.random() - 0.5) * w.spread, myState.yaw + (Math.random() - 0.5) * w.spread, 0, 'YXZ'));

  if (isOnline) {
    ws?.send(JSON.stringify({ type: 'shoot', dx: dir.x, dy: dir.y, dz: dir.z }));
  } else {
    const ox = myState.x, oy = myState.y + (myState.crouch ? 1.15 : 1.55), oz = myState.z;
    let bestT = w.range, hitBot = null, isHS = false;
    for (const b of MAP_3D.boxes) {
      const t = rayAABB(ox, oy, oz, dir.x, dir.y, dir.z, b.x - b.w / 2, b.x + b.w / 2, b.y - b.h / 2, b.y + b.h / 2, b.z - b.d / 2, b.z + b.d / 2);
      if (t < bestT) bestT = t;
    }
    for (const bot of bots) {
      if (bot.dead) continue;
      const th = rayAABB(ox, oy, oz, dir.x, dir.y, dir.z, bot.x - 0.25, bot.x + 0.25, 1.4, 1.85, bot.z - 0.25, bot.z + 0.25);
      if (th < bestT) { bestT = th; hitBot = bot; isHS = true; }
      const tb = rayAABB(ox, oy, oz, dir.x, dir.y, dir.z, bot.x - 0.4, bot.x + 0.4, 0, 1.4, bot.z - 0.4, bot.z + 0.4);
      if (tb < bestT) { bestT = tb; hitBot = bot; isHS = false; }
    }
    spawnTracer(ox + 0.1, oy - 0.08, oz, ox + dir.x * bestT, oy + dir.y * bestT, oz + dir.z * bestT, isHS ? 0xef4444 : 0xfde047);
    if (hitBot) {
      hitBot.hp -= isHS ? w.hs : w.dmg;
      if (isHS) headshotSound();
      if (hitBot.hp <= 0) {
        hitBot.dead = true; hitBot.respawnT = 180; hitBot.mesh.group.visible = false;
        myState.k++; myState.cash += 400;
        addKF((isHS ? '🎯 HS! ' : '') + 'You [' + w.name + '] ' + hitBot.name);
      }
    }
  }
}

function triggerReload() {
  const now = performance.now(), w = WEAPONS_3D[myState.wep];
  if (now < myState.rldUntil || myState.ammo[myState.wep] === w.clip) return;
  myState.rldUntil = now + w.rld;
  AudioEngine.click();
  if (isOnline) ws?.send(JSON.stringify({ type: 'reload' }));
  else setTimeout(() => { myState.ammo[myState.wep] = w.clip; }, w.rld);
}

function switchWeapon(wepId) {
  if (!myState.owned.includes(wepId)) return;
  myState.wep = wepId; buildGunModel(wepId); setScope(false);
  if (isOnline) ws?.send(JSON.stringify({ type: 'switch_wep', wep: wepId }));
}

function setScope(on) {
  scoped = on && myState.wep === 'SNIPER';
  camera.fov = scoped ? 28 : 75;
  camera.updateProjectionMatrix();
  gunGroup.visible = !scoped;
  $('scopeOverlay').classList.toggle('on', scoped);
}

/* ---------- ইনপুট লিসেনার (পিসি + মোবাইল) ---------- */
$('clickLock').onclick = () => { AudioEngine.init(); renderer.domElement.requestPointerLock?.(); };
document.addEventListener('pointerlockchange', () => {
  $('clickLock').classList.toggle('hide', document.pointerLockElement === renderer.domElement);
});

document.addEventListener('mousemove', e => {
  if (document.pointerLockElement !== renderer.domElement || !inGame) return;
  const sens = scoped ? 0.001 : 0.0022;
  myState.yaw -= e.movementX * sens;
  myState.pitch = Math.max(-1.45, Math.min(1.45, myState.pitch - e.movementY * sens));
});

document.addEventListener('mousedown', e => {
  if (document.pointerLockElement !== renderer.domElement || !inGame) return;
  if (e.button === 0) { mouseDown = true; shootNow(); }
  if (e.button === 2) setScope(!scoped);
});
document.addEventListener('mouseup', e => { if (e.button === 0) mouseDown = false; });
document.addEventListener('contextmenu', e => e.preventDefault());

document.addEventListener('keydown', e => {
  if (!inGame) return;
  keys[e.code] = true;
  if (e.code === 'KeyB') toggleShop();
  if (e.code === 'KeyR') triggerReload();
  if (e.code === 'KeyE' && isOnline) ws?.send(JSON.stringify({ type: 'use_site' }));
  if (e.code === 'Digit1') switchWeapon('PISTOL');
  if (e.code === 'Digit2') switchWeapon('SMG');
  if (e.code === 'Digit3') switchWeapon('AK47');
  if (e.code === 'Digit4') switchWeapon('SNIPER');
});
document.addEventListener('keyup', e => { keys[e.code] = false; });

// মোবাইল জয়স্টিক ও লুক প্যাড
const mStick = $('mStick'), mKnob = mStick.firstElementChild;
let mId = null, lId = null, lx = 0, ly = 0;
mStick.addEventListener('pointerdown', e => { e.preventDefault(); AudioEngine.init(); mId = e.pointerId; mStick.setPointerCapture(mId); });
mStick.addEventListener('pointermove', e => {
  if (e.pointerId !== mId) return;
  const r = mStick.getBoundingClientRect();
  const dx = (e.clientX - r.left - r.width / 2) / 40, dy = (e.clientY - r.top - r.height / 2) / 40;
  const len = Math.max(1, Math.hypot(dx, dy));
  moveStick.x = dx / len; moveStick.y = dy / len;
  mKnob.style.transform = 'translate(' + moveStick.x * 32 + 'px,' + moveStick.y * 32 + 'px)';
});
const endMove = e => { if (e.pointerId === mId) { mId = null; moveStick.x = 0; moveStick.y = 0; mKnob.style.transform = 'none'; } };
mStick.addEventListener('pointerup', endMove); mStick.addEventListener('pointercancel', endMove);

$('lookPad').addEventListener('pointerdown', e => { e.preventDefault(); AudioEngine.init(); lId = e.pointerId; lx = e.clientX; ly = e.clientY; $('lookPad').setPointerCapture(lId); });
$('lookPad').addEventListener('pointermove', e => {
  if (e.pointerId !== lId) return;
  myState.yaw -= (e.clientX - lx) * 0.005;
  myState.pitch = Math.max(-1.45, Math.min(1.45, myState.pitch - (e.clientY - ly) * 0.005));
  lx = e.clientX; ly = e.clientY;
});
$('lookPad').addEventListener('pointerup', e => { if (e.pointerId === lId) lId = null; });

$('mFire').addEventListener('pointerdown', e => { e.preventDefault(); mobileFire = true; shootNow(); });
$('mFire').addEventListener('pointerup', () => mobileFire = false);
$('mJump').addEventListener('pointerdown', e => { e.preventDefault(); if (myState.onGround) { myState.vy = 7.8; myState.onGround = false; } });
$('mRld').addEventListener('pointerdown', e => { e.preventDefault(); triggerReload(); });
$('mUse').addEventListener('pointerdown', e => { e.preventDefault(); if (isOnline) ws?.send(JSON.stringify({ type: 'use_site' })); });
$('mSwap').addEventListener('pointerdown', e => { e.preventDefault(); const idx = (myState.owned.indexOf(myState.wep) + 1) % myState.owned.length; switchWeapon(myState.owned[idx]); });

/* ---------- ৬০ FPS মেইন আপডেট ---------- */
let netTick = 0;
function step(dt) {
  if (!inGame) return;

  // মুভমেন্ট (Buy Phase-এ নয়)
  if (!myState.dead && phase !== 'buy') {
    myState.crouch = !!keys.ShiftLeft;
    let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - moveStick.y;
    let s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + moveStick.x;
    const mLen = Math.hypot(f, s);
    if (mLen > 1) { f /= mLen; s /= mLen; }

    const spd = myState.crouch ? 3.3 : (scoped ? 2.6 : 6.2);
    const sin = Math.sin(myState.yaw), cos = Math.cos(myState.yaw);
    const vx = (-sin * f + cos * s) * spd;
    const vz = (-cos * f - sin * s) * spd;
    const h = myState.crouch ? 1.2 : 1.75;

    myState.x += vx * dt;
    if (collidesBox(myState.x, myState.y + 0.05, myState.z, 0.42, h)) myState.x -= vx * dt;
    myState.z += vz * dt;
    if (collidesBox(myState.x, myState.y + 0.05, myState.z, 0.42, h)) myState.z -= vz * dt;

    if (keys.Space && myState.onGround) { myState.vy = 7.8; myState.onGround = false; }
    myState.vy -= 21 * dt;
    const nextY = myState.y + myState.vy * dt;
    const boxY = collidesBox(myState.x, nextY, myState.z, 0.42, h);
    if (nextY <= 0) { myState.y = 0; myState.vy = 0; myState.onGround = true; }
    else if (boxY && myState.vy < 0) { myState.y = boxY.y + boxY.h / 2; myState.vy = 0; myState.onGround = true; }
    else if (boxY && myState.vy > 0) { myState.vy = 0; }
    else { myState.y = nextY; myState.onGround = false; }

    if (mLen > 0.1 && myState.onGround) walkBob += dt * 11;
  }

  // Auto-fire
  const curW = WEAPONS_3D[myState.wep];
  if ((mouseDown || mobileFire) && curW.auto) shootNow();

  // ক্যামেরা ও বন্দুক অ্যানিমেশন
  const eyeH = myState.dead ? 0.4 : (myState.crouch ? 1.15 : 1.55);
  camera.position.set(myState.x, myState.y + eyeH, myState.z);
  camera.rotation.set(myState.pitch + recoilKick, myState.yaw, 0, 'YXZ');
  recoilKick *= 0.82;
  const rldDip = performance.now() < myState.rldUntil ? -0.18 : 0;
  gunGroup.position.set(0.25 + Math.cos(walkBob * 0.5) * 0.012, -0.22 + Math.abs(Math.sin(walkBob)) * 0.012 + rldDip, -0.42 + recoilKick * 1.4);
  if (gunFlashT > 0) { muzzleMesh.visible = true; gunFlashT--; } else muzzleMesh.visible = false;

  // অনলাইনে নিজের পজিশন পাঠানো (20Hz)
  if (isOnline && ++netTick % 3 === 0) {
    ws?.send(JSON.stringify({ type: 'move', x: myState.x, y: myState.y, z: myState.z, yaw: myState.yaw, pitch: myState.pitch, crouch: myState.crouch }));
  }

  // রিমোট প্লেয়ার স্মুথ ইন্টারপোলেশন
  for (const rp of remotePlayers.values()) {
    rp.mesh.group.position.x += (rp.tx - rp.mesh.group.position.x) * 0.28;
    rp.mesh.group.position.y += (rp.ty - rp.mesh.group.position.y) * 0.28;
    rp.mesh.group.position.z += (rp.tz - rp.mesh.group.position.z) * 0.28;
    rp.mesh.group.rotation.y = rp.yaw;
    rp.mesh.group.scale.y = rp.crouch ? 0.72 : 1;
  }

  // প্র্যাকটিস বট AI
  if (!isOnline) {
    for (const bot of bots) {
      if (bot.dead) {
        if (--bot.respawnT <= 0) {
          const bs = MAP_3D.spawns.blue[Math.floor(Math.random() * MAP_3D.spawns.blue.length)];
          bot.x = bs.x; bot.z = bs.z; bot.hp = 100; bot.dead = false; bot.mesh.group.visible = true;
        }
        continue;
      }
      const dx = myState.x - bot.x, dz = myState.z - bot.z, dist = Math.hypot(dx, dz);
      bot.mesh.group.position.set(bot.x, 0, bot.z);
      bot.mesh.group.rotation.y = Math.atan2(-dx, -dz);

      // দেয়াল ছাড়া পরিষ্কার দেখলে হাঁটবে ও গুলি করবে
      const wallT = rayAABB(bot.x, 1.4, bot.z, dx / dist, 0, dz / dist, -999, 999, -999, 999, -999, 999);
      let blocked = false;
      for (const b of MAP_3D.boxes) {
        if (rayAABB(bot.x, 1.4, bot.z, dx / dist, 0, dz / dist, b.x - b.w / 2, b.x + b.w / 2, b.y - b.h / 2, b.y + b.h / 2, b.z - b.d / 2, b.z + b.d / 2) < dist) { blocked = true; break; }
      }
      if (dist > 8) {
        const nx = bot.x + Math.sin(bot.dir) * 2.5 * dt, nz = bot.z + Math.cos(bot.dir) * 2.5 * dt;
        if (!collidesBox(nx, 0.1, nz, 0.45, 1.7)) { bot.x = nx; bot.z = nz; } else bot.dir += 1.6;
        if (Math.random() < 0.02) bot.dir = Math.atan2(dx, dz) + (Math.random() - 0.5);
      }
      if (!blocked && !myState.dead && --bot.cd <= 0) {
        bot.cd = 55 + Math.floor(Math.random() * 40);
        AudioEngine.shoot('AR');
        spawnTracer(bot.x, 1.4, bot.z, myState.x + (Math.random() - 0.5) * 0.6, myState.y + 1.2, myState.z + (Math.random() - 0.5) * 0.6, 0xfb923c);
        if (Math.random() < 0.38) {
          myState.hp = Math.max(0, myState.hp - 12);
          if (myState.hp === 0) {
            myState.dead = true; myState.d++; addKF(bot.name + ' eliminated You');
            showBanner('YOU DIED — Respawning in 3s');
            setTimeout(() => { if (!isOnline && inGame) { const sp = MAP_3D.spawns.red[0]; myState.x = sp.x; myState.y = 0; myState.z = sp.z; myState.hp = 100; myState.dead = false; } }, 3000);
          }
        }
      }
    }
  }

  // ট্রেসার ও স্পার্কস
  for (let i = tracers.length - 1; i >= 0; i--) {
    tracers[i].line.material.opacity -= 0.15;
    if (--tracers[i].life <= 0) { scene.remove(tracers[i].line); tracers.splice(i, 1); }
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i]; s.mesh.position.x += s.vx; s.mesh.position.y += s.vy; s.mesh.position.z += s.vz; s.vy -= 0.015;
    if (--s.life <= 0) { scene.remove(s.mesh); sparks.splice(i, 1); }
  }

  // HUD আপডেট
  $('hudHp').textContent = myState.hp; $('hudArm').textContent = myState.armor; $('hudCash').textContent = myState.cash;
  $('hudTeam').textContent = myState.team.toUpperCase(); $('hudTeam').className = 'tag ' + myState.team;
  $('hudWep').textContent = curW.name;
  $('hudAmmo').textContent = performance.now() < myState.rldUntil ? 'RLD' : (myState.ammo[myState.wep] || 0);
  $('hudTimer').textContent = roundTimer;
  $('hudScore').textContent = isOnline ? ('RED ' + redScore + ' : ' + blueScore + ' BLUE') : ('K: ' + myState.k + ' | D: ' + myState.d);
}

function onResize() {
  const w = viewport.clientWidth, h = viewport.clientHeight;
  if (!w || !h) return;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
window.addEventListener('resize', onResize);

let prev = performance.now();
function animate(now) {
  const dt = Math.min((now - prev) / 1000, 0.05);
  prev = now;
  step(dt);
  if (inGame) renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);