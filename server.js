const express = require('express');
const http = require('http');
const path = require('path');
const WebSocket = require('ws');
const { WEAPONS_3D, MAP_3D } = require('./public/maps.js');

const PORT = process.env.PORT || 10000;
const app = express();
app.use(express.static(path.join(__dirname, 'public')));

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });
const rooms = new Map();
const MAX_PLAYERS = 8;

function makeCode() {
  const ch = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c = '';
  for (let i = 0; i < 5; i++) c += ch[Math.floor(Math.random() * ch.length)];
  return rooms.has(c) ? makeCode() : c;
}

function send(ws, obj) { if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj)); }
function broadcast(room, obj) {
  const raw = JSON.stringify(obj);
  for (const p of room.players.values()) if (p.ws.readyState === WebSocket.OPEN) p.ws.send(raw);
}

// 3D Ray vs AABB
function rayAABB(ox, oy, oz, dx, dy, dz, minX, maxX, minY, maxY, minZ, maxZ) {
  let tmin = -Infinity, tmax = Infinity;
  const axes = [
    [ox, dx, minX, maxX],
    [oy, dy, minY, maxY],
    [oz, dz, minZ, maxZ]
  ];
  for (const [o, d, bmin, bmax] of axes) {
    if (Math.abs(d) < 1e-8) {
      if (o < bmin || o > bmax) return Infinity;
    } else {
      let t1 = (bmin - o) / d, t2 = (bmax - o) / d;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return Infinity;
    }
  }
  return tmax < 0 ? Infinity : Math.max(0, tmin);
}

function spawnPlayer(room, p, keepGear) {
  const list = p.team === 'blue' ? MAP_3D.spawns.blue : MAP_3D.spawns.red;
  const sp = list[Math.floor(Math.random() * list.length)];
  p.x = sp.x + (Math.random() - 0.5) * 2;
  p.y = 0;
  p.z = sp.z + (Math.random() - 0.5) * 2;
  p.hp = 100; p.dead = false; p.respawnT = 0;
  if (!keepGear) {
    p.armor = 0;
    p.wep = 'PISTOL';
    p.owned = { PISTOL: true };
    p.ammo = { PISTOL: WEAPONS_3D.PISTOL.clip };
  } else {
    p.ammo[p.wep] = WEAPONS_3D[p.wep].clip;
  }
}

function startRound(room) {
  room.phase = room.mode === 'rounds' ? 'buy' : 'fight';
  room.phaseTimer = room.mode === 'rounds' ? 10 : 180;
  room.planted = null; // { siteId, x, z, timer }
  for (const p of room.players.values()) spawnPlayer(room, p, room.round > 1 && !p.dead);
  broadcast(room, { type: 'round_state', round: room.round, phase: room.phase, timer: room.phaseTimer, red: room.redScore, blue: room.blueScore });
}

function getLobby(room) {
  return {
    type: 'lobby_state', code: room.code, hostId: room.hostId, mode: room.mode, started: room.started,
    players: Array.from(room.players.values()).map(p => ({ id: p.id, name: p.name, team: p.team, isHost: p.id === room.hostId }))
  };
}

function checkRoundEnd(room) {
  if (!room.started || room.mode !== 'rounds' || room.phase === 'round_end') return;
  let redAlive = 0, blueAlive = 0, redTotal = 0, blueTotal = 0;
  for (const p of room.players.values()) {
    if (p.team === 'red') { redTotal++; if (!p.dead) redAlive++; }
    if (p.team === 'blue') { blueTotal++; if (!p.dead) blueAlive++; }
  }
  let winner = null, reason = '';
  if (redTotal > 0 && blueTotal > 0) {
    if (blueAlive === 0) { winner = 'red'; reason = 'Defenders Eliminated!'; }
    else if (redAlive === 0 && !room.planted) { winner = 'blue'; reason = 'Attackers Eliminated!'; }
  }
  if (winner) endRound(room, winner, reason);
}

function endRound(room, winner, reason) {
  room.phase = 'round_end';
  room.phaseTimer = 4;
  if (winner === 'red') room.redScore++;
  else if (winner === 'blue') room.blueScore++;

  for (const p of room.players.values()) {
    p.cash = Math.min(10000, p.cash + (p.team === winner ? 1800 : 1000));
  }
  broadcast(room, { type: 'round_over', winner, reason, red: room.redScore, blue: room.blueScore });

  if (room.redScore >= 5 || room.blueScore >= 5) {
    setTimeout(() => {
      if (!rooms.has(room.code)) return;
      room.started = false;
      broadcast(room, {
        type: 'match_end', red: room.redScore, blue: room.blueScore,
        results: Array.from(room.players.values()).sort((a, b) => b.kills - a.kills).map(p => ({ name: p.name, team: p.team, k: p.kills, d: p.deaths }))
      });
    }, 3000);
  }
}

setInterval(() => {
  for (const room of rooms.values()) {
    if (!room.started) continue;
    if (room.phaseTimer > 0) room.phaseTimer--;

    if (room.mode === 'rounds') {
      if (room.phase === 'buy' && room.phaseTimer === 0) {
        room.phase = 'fight'; room.phaseTimer = 90;
        broadcast(room, { type: 'round_state', round: room.round, phase: 'fight', timer: room.phaseTimer, red: room.redScore, blue: room.blueScore });
      } else if (room.phase === 'fight' && room.phaseTimer === 0 && !room.planted) {
        endRound(room, 'blue', 'Time Up — Defenders Win!');
      } else if (room.phase === 'fight' && room.planted) {
        if (--room.planted.timer <= 0) endRound(room, 'red', 'Machine Activated — Attackers Win!');
      } else if (room.phase === 'round_end' && room.phaseTimer === 0 && room.redScore < 5 && room.blueScore < 5) {
        room.round++;
        startRound(room);
      }
    } else {
      // FFA Respawn & Timer
      for (const p of room.players.values()) {
        if (p.dead && --p.respawnT <= 0) spawnPlayer(room, p, true);
      }
      if (room.phaseTimer === 0) {
        room.started = false;
        broadcast(room, {
          type: 'match_end', red: 0, blue: 0,
          results: Array.from(room.players.values()).sort((a, b) => b.kills - a.kills).map(p => ({ name: p.name, team: p.team, k: p.kills, d: p.deaths }))
        });
      }
    }
    broadcast(room, {
      type: 'tick_info', timer: room.phaseTimer, phase: room.phase,
      planted: room.planted ? { siteId: room.planted.siteId, t: room.planted.timer } : null
    });
  }
}, 1000);

// 20Hz পজিশন ব্রডকাস্ট
setInterval(() => {
  for (const room of rooms.values()) {
    if (!room.started) continue;
    broadcast(room, {
      type: 'world',
      players: Array.from(room.players.values()).map(p => ({
        id: p.id, name: p.name, team: p.team,
        x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2),
        yaw: +p.yaw.toFixed(2), pitch: +p.pitch.toFixed(2), crouch: p.crouch,
        hp: p.hp, armor: p.armor, cash: p.cash, wep: p.wep,
        ammo: p.ammo[p.wep] || 0, dead: p.dead, k: p.kills, d: p.deaths
      }))
    });
  }
}, 50);

wss.on('connection', (ws) => {
  const myId = 'p_' + Math.random().toString(36).slice(2, 8);
  let myRoom = null;

  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }

    if (m.type === 'create_room') {
      const code = makeCode();
      const room = {
        code, hostId: myId, mode: m.mode === 'ffa' ? 'ffa' : 'rounds',
        started: false, round: 1, phase: 'buy', phaseTimer: 10,
        redScore: 0, blueScore: 0, planted: null, players: new Map()
      };
      room.players.set(myId, {
        id: myId, ws, name: (m.name || 'Boss').slice(0, 12), team: 'red',
        x: 0, y: 0, z: 0, yaw: 0, pitch: 0, crouch: false,
        hp: 100, armor: 0, cash: 800, wep: 'PISTOL', owned: { PISTOL: true }, ammo: { PISTOL: 12 },
        lastShot: 0, reloadingUntil: 0, dead: false, respawnT: 0, kills: 0, deaths: 0
      });
      rooms.set(code, room);
      myRoom = room;
      send(ws, { type: 'joined', id: myId, code });
      broadcast(room, getLobby(room));
    }
    else if (m.type === 'join_room') {
      const code = (m.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) return send(ws, { type: 'err', msg: 'Room code not found!' });
      if (room.players.size >= MAX_PLAYERS) return send(ws, { type: 'err', msg: 'Room full (Max 8)!' });
      let rc = 0, bc = 0;
      for (const pl of room.players.values()) if (pl.team === 'red') rc++; else bc++;
      const p = {
        id: myId, ws, name: (m.name || 'Player').slice(0, 12), team: rc <= bc ? 'red' : 'blue',
        x: 0, y: 0, z: 0, yaw: 0, pitch: 0, crouch: false,
        hp: 100, armor: 0, cash: 800, wep: 'PISTOL', owned: { PISTOL: true }, ammo: { PISTOL: 12 },
        lastShot: 0, reloadingUntil: 0, dead: false, respawnT: 0, kills: 0, deaths: 0
      };
      room.players.set(myId, p);
      myRoom = room;
      if (room.started) spawnPlayer(room, p, false);
      send(ws, { type: 'joined', id: myId, code });
      broadcast(room, getLobby(room));
      if (room.started) send(ws, { type: 'match_start', mode: room.mode, round: room.round, phase: room.phase, timer: room.phaseTimer });
    }
    else if (myRoom && m.type === 'switch_team' && !myRoom.started) {
      const p = myRoom.players.get(myId);
      if (p) { p.team = p.team === 'red' ? 'blue' : 'red'; broadcast(myRoom, getLobby(myRoom)); }
    }
    else if (myRoom && m.type === 'start_match' && myRoom.hostId === myId && !myRoom.started) {
      myRoom.started = true; myRoom.round = 1; myRoom.redScore = 0; myRoom.blueScore = 0;
      for (const pl of myRoom.players.values()) { pl.cash = 800; pl.kills = 0; pl.deaths = 0; }
      broadcast(myRoom, { type: 'match_start', mode: myRoom.mode, round: 1, phase: myRoom.mode === 'rounds' ? 'buy' : 'fight', timer: 10 });
      startRound(myRoom);
    }
    else if (myRoom && myRoom.started) {
      const p = myRoom.players.get(myId);
      if (!p) return;

      if (m.type === 'move' && !p.dead) {
        if (myRoom.phase === 'buy') return;
        p.x = Math.max(-36, Math.min(36, Number(m.x) || 0));
        p.y = Math.max(0, Math.min(12, Number(m.y) || 0));
        p.z = Math.max(-36, Math.min(36, Number(m.z) || 0));
        p.yaw = Number(m.yaw) || 0; p.pitch = Number(m.pitch) || 0; p.crouch = !!m.crouch;
      }
      else if (m.type === 'buy' && (myRoom.phase === 'buy' || myRoom.mode === 'ffa') && !p.dead) {
        if (m.item === 'ARMOR' && p.cash >= 600 && p.armor < 100) {
          p.cash -= 600; p.armor = 100;
        } else if (WEAPONS_3D[m.item]) {
          const w = WEAPONS_3D[m.item];
          if (p.cash >= w.cost) {
            p.cash -= w.cost; p.owned[w.id] = true; p.wep = w.id; p.ammo[w.id] = w.clip;
          }
        }
      }
      else if (m.type === 'switch_wep' && p.owned[m.wep]) {
        p.wep = m.wep;
      }
      else if (m.type === 'reload' && !p.dead) {
        const w = WEAPONS_3D[p.wep];
        p.reloadingUntil = Date.now() + w.rld;
        setTimeout(() => { if (myRoom && myRoom.players.has(myId)) p.ammo[p.wep] = w.clip; }, w.rld);
      }
      else if (m.type === 'shoot' && !p.dead && myRoom.phase === 'fight') {
        const now = Date.now(), w = WEAPONS_3D[p.wep];
        if (now - p.lastShot < w.cd - 20 || now < p.reloadingUntil || (p.ammo[p.wep] || 0) <= 0) return;
        p.lastShot = now;
        p.ammo[p.wep]--;

        // 3D রে-কাস্ট (দেয়াল ও শত্রু হেড/বডি চেক)
        const ox = p.x, oy = p.y + (p.crouch ? 1.15 : 1.55), oz = p.z;
        const dx = Number(m.dx), dy = Number(m.dy), dz = Number(m.dz);
        const len = Math.hypot(dx, dy, dz) || 1;
        const ndx = dx / len, ndy = dy / len, ndz = dz / len;

        let wallDist = w.range;
        for (const b of MAP_3D.boxes) {
          const t = rayAABB(ox, oy, oz, ndx, ndy, ndz, b.x - b.w / 2, b.x + b.w / 2, b.y - b.h / 2, b.y + b.h / 2, b.z - b.d / 2, b.z + b.d / 2);
          if (t < wallDist) wallDist = t;
        }

        let bestT = wallDist, hitPlayer = null, isHS = false;
        for (const t of myRoom.players.values()) {
          if (t.id === myId || t.dead || (myRoom.mode === 'rounds' && t.team === p.team)) continue;
          const hTop = t.crouch ? 1.3 : 1.85, hBot = t.crouch ? 0.95 : 1.4;
          const th = rayAABB(ox, oy, oz, ndx, ndy, ndz, t.x - 0.25, t.x + 0.25, t.y + hBot, t.y + hTop, t.z - 0.25, t.z + 0.25);
          if (th < bestT) { bestT = th; hitPlayer = t; isHS = true; }
          const tb = rayAABB(ox, oy, oz, ndx, ndy, ndz, t.x - 0.4, t.x + 0.4, t.y, t.y + hBot, t.z - 0.4, t.z + 0.4);
          if (tb < bestT) { bestT = tb; hitPlayer = t; isHS = false; }
        }

        const hx = ox + ndx * bestT, hy = oy + ndy * bestT, hz = oz + ndz * bestT;
        broadcast(myRoom, { type: 'shot_fx', by: myId, wep: p.wep, ox, oy, oz, hx, hy, hz, hit: !!hitPlayer, hs: isHS });

        if (hitPlayer) {
          let dmg = isHS ? w.hs : w.dmg;
          if (!isHS && hitPlayer.armor > 0) {
            const ab = Math.min(hitPlayer.armor, Math.ceil(dmg * 0.4));
            hitPlayer.armor -= ab; dmg -= ab;
          }
          hitPlayer.hp = Math.max(0, hitPlayer.hp - dmg);
          if (hitPlayer.hp === 0) {
            hitPlayer.dead = true; hitPlayer.deaths++; hitPlayer.respawnT = 4;
            p.kills++; p.cash = Math.min(10000, p.cash + 400);
            broadcast(myRoom, { type: 'kill_msg', by: p.name, victim: hitPlayer.name, hs: isHS, wep: w.name });
            checkRoundEnd(myRoom);
          }
        }
      }
      else if (m.type === 'use_site' && !p.dead && myRoom.mode === 'rounds' && myRoom.phase === 'fight') {
        if (p.team === 'red' && !myRoom.planted) {
          const site = MAP_3D.sites.find(s => Math.hypot(p.x - s.x, p.z - s.z) < s.r);
          if (site) {
            myRoom.planted = { siteId: site.id, timer: 25 };
            broadcast(myRoom, { type: 'site_alert', msg: p.name + ' planted Machine at Site ' + site.id + '!' });
          }
        } else if (p.team === 'blue' && myRoom.planted) {
          const site = MAP_3D.sites.find(s => s.id === myRoom.planted.siteId);
          if (site && Math.hypot(p.x - site.x, p.z - site.z) < site.r) {
            endRound(myRoom, 'blue', p.name + ' Defused the Machine!');
          }
        }
      }
    }
  });

  ws.on('close', () => {
    if (!myRoom) return;
    const room = myRoom; myRoom = null;
    room.players.delete(myId);
    if (room.players.size === 0) rooms.delete(room.code);
    else {
      if (room.hostId === myId) room.hostId = room.players.keys().next().value;
      broadcast(room, getLobby(room));
      checkRoundEnd(room);
    }
  });
});

server.listen(PORT, () => console.log('3D Tactical FPS running on port ' + PORT));