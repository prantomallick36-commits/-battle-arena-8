const express = require('express');
const http = require('http');
const path = require('path');
const WebSocket = require('ws');
const { MAPS, WEAPONS } = require('./public/maps.js');

const PORT = process.env.PORT || 10000;
const app = express();
app.use(express.static(path.join(__dirname, 'public')));

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const rooms = new Map();
const MAX_PLAYERS = 8;

function makeCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c = '';
  for (let i = 0; i < 5; i++) c += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(c) ? makeCode() : c;
}

function send(ws, obj) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
}

function broadcast(room, obj) {
  const raw = JSON.stringify(obj);
  for (const p of room.players.values()) {
    if (p.ws.readyState === WebSocket.OPEN) p.ws.send(raw);
  }
}

function overlapsWall(walls, x, y, hw, ph) {
  for (const w of walls) {
    if (x + hw > w.x && x - hw < w.x + w.w && y > w.y && y - ph < w.y + w.h) return w;
  }
  return null;
}

function pickSpawn(room, team) {
  const map = MAPS[room.mapId] || MAPS.military;
  const list = room.mode === 'tdm' ? map.spawns.filter(s => s.team === team) : map.spawns;
  const pool = list.length ? list : map.spawns;
  return pool[Math.floor(Math.random() * pool.length)];
}

function resetPlayerForMatch(room, p) {
  const sp = pickSpawn(room, p.team);
  p.x = sp.x; p.y = sp.y; p.vx = 0; p.vy = 0;
  p.a = 0; p.facing = 1;
  p.hp = 100; p.armor = 50; p.fuel = 100; p.shdEnergy = 100;
  p.shield = false; p.crouch = false; p.onGround = false; p.jetting = false;
  p.weps = ['AR', 'SMG']; p.ammo = [WEAPONS.AR.clip, WEAPONS.SMG.clip];
  p.wepIdx = 0; p.reloadT = 0; p.nades = 3;
  p.fireCd = 0; p.nadeCd = 0; p.meleeCd = 0; p.meleeT = 0;
  p.hurtTimer = 0; p.dead = 0; p.invuln = 60;
  p.kills = 0; p.deaths = 0; p.score = 0;
}

function getLobbyState(room) {
  return {
    type: 'lobby_state',
    code: room.code,
    hostId: room.hostId,
    mode: room.mode,
    mapId: room.mapId,
    hasPass: !!room.password,
    started: room.started,
    players: Array.from(room.players.values()).map(p => ({
      id: p.id, name: p.name, avatar: p.avatar, team: p.team, isHost: p.id === room.hostId
    }))
  };
}

function startRoomMatch(room) {
  const map = MAPS[room.mapId] || MAPS.military;
  room.started = true;
  room.over = false;
  room.timer = 180;
  room.redScore = 0;
  room.blueScore = 0;
  room.bullets = [];
  room.grenades = [];
  room.events = [];
  room.pickups = map.pickups.map((pk, idx) => ({ id: idx, x: pk.x, y: pk.y, kind: pk.kind, cd: 0 }));

  let idx = 0;
  for (const p of room.players.values()) {
    if (room.mode === 'tdm' && p.team !== 'red' && p.team !== 'blue') {
      p.team = idx % 2 === 0 ? 'red' : 'blue';
    } else if (room.mode !== 'tdm') {
      p.team = 'none';
    }
    resetPlayerForMatch(room, p);
    idx++;
  }

  broadcast(room, { type: 'match_start', mapId: room.mapId, mode: room.mode, timer: room.timer });
}

function applyDamage(room, t, dmg, kx, byId, byName) {
  if (t.hp <= 0 || t.dead > 0 || t.invuln > 0) return;
  if (room.mode === 'tdm' && byId && t.id !== byId) {
    const attacker = room.players.get(byId);
    if (attacker && attacker.team === t.team) return; // টিমমেটকে ড্যামেজ দেবে না
  }

  let actual = t.shield ? Math.ceil(dmg * 0.25) : dmg;
  if (t.armor > 0) {
    const absorbed = Math.min(t.armor, Math.ceil(actual * 0.5));
    t.armor -= absorbed;
    actual -= absorbed;
  }
  t.hp = Math.max(0, t.hp - actual);
  t.vx += kx * (t.shield ? 0.3 : 1);
  t.hurtTimer = 0;
  room.events.push({ kind: 'hit', x: Math.round(t.x), y: Math.round(t.y - 24), shield: t.shield, id: t.id });

  if (t.hp === 0) {
    t.dead = 160;
    t.deaths++;
    const killer = room.players.get(byId);
    if (killer && killer.id !== t.id) {
      killer.kills++;
      killer.score += 100;
      if (room.mode === 'tdm') {
        if (killer.team === 'red') room.redScore++;
        else if (killer.team === 'blue') room.blueScore++;
      }
    }
    room.events.push({ kind: 'kill', byName: byName || 'Arena', victimName: t.name, x: Math.round(t.x), y: Math.round(t.y - 24) });
  }
}

function explode(room, x, y, radius, maxDmg, ownerId, ownerName) {
  room.events.push({ kind: 'boom', x: Math.round(x), y: Math.round(y), r: radius });
  for (const t of room.players.values()) {
    if (t.dead > 0 || t.invuln > 0) continue;
    const d = Math.hypot(t.x - x, (t.y - 22) - y);
    if (d < radius) {
      applyDamage(room, t, Math.round(maxDmg * (1 - d / radius)), (t.x >= x ? 1 : -1) * 5.5, ownerId, ownerName);
    }
  }
}

function stepRoom60Hz(room) {
  const map = MAPS[room.mapId] || MAPS.military;
  const walls = map.walls;
  room.frame++;

  for (const p of room.players.values()) {
    if (p.dead > 0) {
      p.dead--;
      if (p.dead === 0) {
        const sp = pickSpawn(room, p.team);
        p.x = sp.x; p.y = sp.y; p.vx = 0; p.vy = 0;
        p.hp = 100; p.armor = 25; p.fuel = 100; p.shdEnergy = 100;
        p.nades = 3; p.invuln = 60;
        p.ammo[p.wepIdx] = WEAPONS[p.weps[p.wepIdx]].clip; p.reloadT = 0;
      }
      continue;
    }

    const k = p.inp;
    if (k.down) p.crouch = true;
    else if (p.crouch && !overlapsWall(walls, p.x, p.y, 13, 46)) p.crouch = false;

    p.shield = !!k.shield && p.shdEnergy > 2;
    if (p.shield) p.shdEnergy = Math.max(0, p.shdEnergy - 1.1);
    else p.shdEnergy = Math.min(100, p.shdEnergy + 0.4);

    const ph = p.crouch ? 30 : 46, hw = 14;
    p.a = Number.isFinite(k.angle) ? k.angle : p.a;
    p.facing = Math.cos(p.a) >= 0 ? 1 : -1;

    const mx = Math.max(-1, Math.min(1, Number(k.mx) || 0));
    const accel = p.crouch ? 0.34 : 0.62;
    const maxVx = p.crouch ? 2.1 : 3.7;
    p.vx += mx * accel;
    p.vx = Math.max(-maxVx, Math.min(maxVx, p.vx * 0.82));

    p.jetting = !!k.jet && p.fuel > 1;
    if (p.jetting) {
      p.vy -= 0.56;
      p.fuel = Math.max(0, p.fuel - 0.72);
    } else {
      p.fuel = Math.min(100, p.fuel + (p.onGround ? 0.85 : 0.38));
    }
    p.vy = Math.max(-5.5, Math.min(7.2, p.vy + 0.27));

    p.x += p.vx;
    for (const w of walls) {
      if (p.y > w.y + 2 && p.y - ph < w.y + w.h - 2 && p.x + hw > w.x && p.x - hw < w.x + w.w) {
        if (p.vx > 0) p.x = w.x - hw; else if (p.vx < 0) p.x = w.x + w.w + hw;
        p.vx = 0;
      }
    }
    p.y += p.vy; p.onGround = false;
    for (const w of walls) {
      if (p.x + hw > w.x + 2 && p.x - hw < w.x + w.w - 2 && p.y > w.y && p.y - ph < w.y + w.h) {
        if (p.vy > 0) { p.y = w.y; p.vy = 0; p.onGround = true; }
        else if (p.vy < 0) { p.y = w.y + w.h + ph; p.vy = 0; }
      }
    }

    if (p.fireCd > 0) p.fireCd--;
    if (p.nadeCd > 0) p.nadeCd--;
    if (p.meleeCd > 0) p.meleeCd--;
    if (p.meleeT > 0) p.meleeT--;
    if (p.invuln > 0) p.invuln--;
    p.hurtTimer++;
    if (p.hurtTimer > 210 && p.hp < 100 && room.frame % 5 === 0) p.hp++;

    if (p.reloadT > 0) {
      p.reloadT--;
      if (p.reloadT === 0) p.ammo[p.wepIdx] = WEAPONS[p.weps[p.wepIdx]].clip;
    }
    if (k.reload && p.reloadT === 0 && p.ammo[p.wepIdx] < WEAPONS[p.weps[p.wepIdx]].clip) {
      p.reloadT = WEAPONS[p.weps[p.wepIdx]].rld;
      k.reload = false;
    }
    if (k.swap) {
      p.wepIdx = (p.wepIdx + 1) % p.weps.length;
      p.reloadT = 0;
      k.swap = false;
    }

    // সার্ভার-ভ্যালিডেটেড শুটিং
    if (k.fire && p.fireCd === 0 && p.reloadT === 0) {
      const wKey = p.weps[p.wepIdx], w = WEAPONS[wKey];
      if (p.ammo[p.wepIdx] <= 0) {
        p.reloadT = w.rld;
      } else {
        p.ammo[p.wepIdx]--;
        if (p.ammo[p.wepIdx] === 0) p.reloadT = w.rld;
        p.fireCd = w.cd;
        const cy = p.y - (p.crouch ? 18 : 28);
        const mx = p.x + Math.cos(p.a) * 26, my = cy + Math.sin(p.a) * 26;
        for (let i = 0; i < w.count; i++) {
          const sp = p.crouch ? w.spread * 0.35 : w.spread;
          const ang = p.a + (Math.random() - 0.5) * sp;
          room.bullets.push({
            x: mx, y: my, vx: Math.cos(ang) * w.spd, vy: Math.sin(ang) * w.spd,
            dmg: w.dmg, color: w.color, exp: w.exp, owner: p.id, ownerName: p.name, life: w.range
          });
        }
        room.events.push({ kind: 'shoot', wKey, x: Math.round(mx), y: Math.round(my) });
      }
    }

    if (k.nade && p.nadeCd === 0 && p.nades > 0) {
      p.nadeCd = 50; p.nades--; k.nade = false;
      const cy = p.y - (p.crouch ? 18 : 28);
      room.grenades.push({
        x: p.x + Math.cos(p.a) * 16, y: cy + Math.sin(p.a) * 16,
        vx: Math.cos(p.a) * 8.2, vy: Math.sin(p.a) * 8.2 - 1.5,
        owner: p.id, ownerName: p.name, fuse: 90
      });
    }

    if (k.melee && p.meleeCd === 0) {
      p.meleeCd = 30; p.meleeT = 10; k.melee = false;
      const cy = p.y - (p.crouch ? 18 : 28);
      const hx = p.x + Math.cos(p.a) * 30, hy = cy + Math.sin(p.a) * 30;
      room.events.push({ kind: 'melee', x: Math.round(hx), y: Math.round(hy), ang: +p.a.toFixed(2) });
      for (const t of room.players.values()) {
        if (t.id === p.id || t.dead > 0 || t.invuln > 0) continue;
        if (Math.hypot(t.x - hx, (t.y - 22) - hy) < 44) applyDamage(room, t, 45, Math.cos(p.a) * 6, p.id, p.name);
      }
    }

    // পিকআপস
    for (const pk of room.pickups) {
      if (pk.cd > 0) continue;
      if (Math.hypot(p.x - pk.x, (p.y - 22) - pk.y) < 32) {
        let taken = false;
        if (pk.kind === 'MEDKIT' && p.hp < 100) { p.hp = Math.min(100, p.hp + 50); pk.cd = 450; taken = true; }
        else if (pk.kind === 'ARMOR' && p.armor < 100) { p.armor = Math.min(100, p.armor + 50); pk.cd = 450; taken = true; }
        else if (pk.kind === 'NADE' && p.nades < 5) { p.nades = Math.min(5, p.nades + 2); pk.cd = 400; taken = true; }
        else if (WEAPONS[pk.kind]) {
          p.weps[p.wepIdx] = pk.kind; p.ammo[p.wepIdx] = WEAPONS[pk.kind].clip; p.reloadT = 0; pk.cd = 420; taken = true;
        }
        if (taken) room.events.push({ kind: 'pickup', id: p.id });
      }
    }
  }

  for (const pk of room.pickups) if (pk.cd > 0) pk.cd--;

  for (let i = room.bullets.length - 1; i >= 0; i--) {
    const b = room.bullets[i]; b.life--;
    let remove = b.life <= 0;
    for (let s = 0; s < 2 && !remove; s++) {
      b.x += b.vx * 0.5; b.y += b.vy * 0.5;
      if (overlapsWall(walls, b.x, b.y, 2, 2)) {
        if (b.exp) explode(room, b.x, b.y, 110, b.dmg, b.owner, b.ownerName);
        else room.events.push({ kind: 'spark', x: Math.round(b.x), y: Math.round(b.y), color: b.color });
        remove = true; break;
      }
      for (const t of room.players.values()) {
        if (t.id === b.owner || t.dead > 0 || t.invuln > 0) continue;
        const ph = t.crouch ? 30 : 46;
        if (b.x >= t.x - 14 && b.x <= t.x + 14 && b.y >= t.y - ph && b.y <= t.y) {
          if (b.exp) explode(room, b.x, b.y, 110, b.dmg, b.owner, b.ownerName);
          else applyDamage(room, t, b.dmg, b.vx > 0 ? 2.5 : -2.5, b.owner, b.ownerName);
          remove = true; break;
        }
      }
    }
    if (remove) room.bullets.splice(i, 1);
  }

  for (let i = room.grenades.length - 1; i >= 0; i--) {
    const g = room.grenades[i]; g.vy += 0.25; g.x += g.vx;
    if (overlapsWall(walls, g.x, g.y, 5, 5)) { g.x -= g.vx; g.vx *= -0.55; }
    g.y += g.vy;
    if (overlapsWall(walls, g.x, g.y, 5, 5)) { g.y -= g.vy; g.vy *= -0.45; g.vx *= 0.78; }
    if (--g.fuse <= 0) { explode(room, g.x, g.y, 130, 85, g.owner, g.ownerName); room.grenades.splice(i, 1); }
  }
}

// ৩০Hz সার্ভার টিক (প্রতি টিকে ২টি ৬০Hz ফিজিক্স স্টেপ)
setInterval(() => {
  for (const room of rooms.values()) {
    if (!room.started || room.over) continue;
    stepRoom60Hz(room);
    stepRoom60Hz(room);

    broadcast(room, {
      type: 'snapshot',
      t: room.timer,
      red: room.redScore,
      blue: room.blueScore,
      players: Array.from(room.players.values()).map(p => ({
        id: p.id, name: p.name, avatar: p.avatar, team: p.team,
        x: Math.round(p.x), y: Math.round(p.y), vx: +p.vx.toFixed(2), vy: +p.vy.toFixed(2),
        a: +p.a.toFixed(2), facing: p.facing, hp: p.hp, armor: p.armor, fuel: Math.round(p.fuel),
        shd: Math.round(p.shdEnergy), shield: p.shield, crouch: p.crouch, jet: p.jetting,
        wep: p.weps[p.wepIdx], ammo: p.ammo[p.wepIdx], rld: p.reloadT, nades: p.nades,
        dead: p.dead, inv: p.invuln, k: p.kills, d: p.deaths, sc: p.score
      })),
      bullets: room.bullets.map(b => ({ x: Math.round(b.x), y: Math.round(b.y), vx: +b.vx.toFixed(1), vy: +b.vy.toFixed(1), c: b.color, e: b.exp })),
      grenades: room.grenades.map(g => ({ x: Math.round(g.x), y: Math.round(g.y), f: g.fuse })),
      pickups: room.pickups.map(pk => pk.cd > 0 ? 0 : 1),
      events: room.events
    });
    room.events = [];
  }
}, 1000 / 30);

// ১ সেকেন্ড ম্যাচ টাইমার
setInterval(() => {
  for (const room of rooms.values()) {
    if (!room.started || room.over) continue;
    if (room.timer > 0) room.timer--;
    if (room.timer === 0) {
      room.over = true;
      room.started = false;
      broadcast(room, {
        type: 'match_end',
        red: room.redScore,
        blue: room.blueScore,
        results: Array.from(room.players.values()).sort((a, b) => b.score - a.score).map(p => ({
          id: p.id, name: p.name, team: p.team, k: p.kills, d: p.deaths, sc: p.score
        }))
      });
    }
  }
}, 1000);

wss.on('connection', (ws) => {
  const myId = 'p_' + Math.random().toString(36).slice(2, 8);
  let myRoom = null;

  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }

    if (m.type === 'create_room') {
      const code = makeCode();
      const room = {
        code, hostId: myId, mode: m.mode === 'tdm' ? 'tdm' : 'ffa',
        mapId: MAPS[m.mapId] ? m.mapId : 'military', password: (m.password || '').trim(),
        started: false, over: false, timer: 180, frame: 0, redScore: 0, blueScore: 0,
        players: new Map(), bullets: [], grenades: [], pickups: [], events: []
      };
      const player = {
        id: myId, ws, name: (m.name || 'Sarge').slice(0, 12), avatar: Number(m.avatar) || 0,
        team: room.mode === 'tdm' ? 'red' : 'none', inp: {}
      };
      room.players.set(myId, player);
      rooms.set(code, room);
      myRoom = room;
      send(ws, { type: 'joined', id: myId, code });
      broadcast(room, getLobbyState(room));
    }
    else if (m.type === 'join_room') {
      const code = (m.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) return send(ws, { type: 'err', msg: 'Room code not found!' });
      if (room.players.size >= MAX_PLAYERS) return send(ws, { type: 'err', msg: 'Room is full (Max 8 players)!' });
      if (room.password && room.password !== (m.password || '').trim()) return send(ws, { type: 'err', msg: 'Wrong room password!' });

      let redC = 0, blueC = 0;
      for (const pl of room.players.values()) { if (pl.team === 'red') redC++; else if (pl.team === 'blue') blueC++; }
      const team = room.mode === 'tdm' ? (redC <= blueC ? 'red' : 'blue') : 'none';
      const player = {
        id: myId, ws, name: (m.name || 'Soldier').slice(0, 12), avatar: Number(m.avatar) || 0,
        team, inp: {}
      };
      room.players.set(myId, player);
      myRoom = room;
      if (room.started) resetPlayerForMatch(room, player);

      send(ws, { type: 'joined', id: myId, code });
      broadcast(room, getLobbyState(room));
      if (room.started) send(ws, { type: 'match_start', mapId: room.mapId, mode: room.mode, timer: room.timer });
    }
    else if (myRoom && m.type === 'lobby_cfg' && myRoom.hostId === myId && !myRoom.started) {
      if (m.mode === 'ffa' || m.mode === 'tdm') myRoom.mode = m.mode;
      if (MAPS[m.mapId]) myRoom.mapId = m.mapId;
      let i = 0;
      for (const pl of myRoom.players.values()) {
        pl.team = myRoom.mode === 'tdm' ? (i++ % 2 === 0 ? 'red' : 'blue') : 'none';
      }
      broadcast(myRoom, getLobbyState(myRoom));
    }
    else if (myRoom && m.type === 'switch_team' && myRoom.mode === 'tdm' && !myRoom.started) {
      const pl = myRoom.players.get(myId);
      if (pl) { pl.team = pl.team === 'red' ? 'blue' : 'red'; broadcast(myRoom, getLobbyState(myRoom)); }
    }
    else if (myRoom && m.type === 'start_match' && myRoom.hostId === myId && !myRoom.started) {
      startRoomMatch(myRoom);
    }
    else if (myRoom && m.type === 'input' && myRoom.started) {
      const pl = myRoom.players.get(myId);
      if (pl && m.inp) {
        const prev = pl.inp;
        pl.inp = {
          mx: m.inp.mx, jet: m.inp.jet, down: m.inp.down, angle: m.inp.angle,
          fire: m.inp.fire, shield: m.inp.shield,
          swap: prev.swap || !!m.inp.swap,
          reload: prev.reload || !!m.inp.reload,
          nade: prev.nade || !!m.inp.nade,
          melee: prev.melee || !!m.inp.melee
        };
      }
    }
    else if (myRoom && m.type === 'leave_room') {
      cleanupPlayer();
    }
  });

  function cleanupPlayer() {
    if (!myRoom) return;
    const room = myRoom;
    myRoom = null;
    room.players.delete(myId);
    if (room.players.size === 0) {
      rooms.delete(room.code);
    } else {
      if (room.hostId === myId) room.hostId = room.players.keys().next().value;
      broadcast(room, getLobbyState(room));
    }
  }

  ws.on('close', cleanupPlayer);
});

server.listen(PORT, () => console.log('BATTLE ARENA 8 running on port ' + PORT));