const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;
app.use(express.static("public"));

const rooms = new Map();
const W = 1000, H = 650, MAX = 8;
const cleanName = s => String(s || "Player").replace(/[<>]/g,"").trim().slice(0,16) || "Player";
function roomFor(code) {
  if (!rooms.has(code)) rooms.set(code, { players: new Map(), bullets: [] });
  return rooms.get(code);
}
io.on("connection", socket => {
  socket.on("join", ({code, name}) => {
    code = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,8);
    if (!code) return socket.emit("joinError", "Room code দিন।");
    const room = roomFor(code);
    if (room.players.size >= MAX) return socket.emit("joinError", "এই রুমে ৮ জন পূর্ণ হয়ে গেছে।");
    socket.join(code);
    const colors = ["#40c4ff","#ffca28","#ef5350","#66bb6a","#ab47bc","#ff7043","#26a69a","#ec407a"];
    const p = {id:socket.id, name:cleanName(name), x:120+Math.random()*760, y:100+Math.random()*450, hp:100, score:0, color:colors[room.players.size%colors.length], angle:0, lastShot:0};
    room.players.set(socket.id,p);
    socket.data.room = code;
    socket.emit("joined", {id:socket.id, code, max:MAX});
    io.to(code).emit("state", snapshot(room));
  });
  socket.on("move", data => {
    const code=socket.data.room, room=rooms.get(code), p=room?.players.get(socket.id);
    if (!p || !data) return;
    const dx=Math.max(-1,Math.min(1,Number(data.dx)||0));
    const dy=Math.max(-1,Math.min(1,Number(data.dy)||0));
    p.x=Math.max(24,Math.min(W-24,p.x+dx*4.2));
    p.y=Math.max(24,Math.min(H-24,p.y+dy*4.2));
    if (Number.isFinite(data.angle)) p.angle=data.angle;
  });
  socket.on("shoot", () => {
    const code=socket.data.room, room=rooms.get(code), p=room?.players.get(socket.id);
    if (!p || Date.now()-p.lastShot<350 || p.hp<=0) return;
    p.lastShot=Date.now();
    room.bullets.push({x:p.x+Math.cos(p.angle)*22,y:p.y+Math.sin(p.angle)*22,vx:Math.cos(p.angle)*9,vy:Math.sin(p.angle)*9,owner:p.id,life:90});
  });
  socket.on("disconnect", () => {
    const code=socket.data.room, room=rooms.get(code);
    if (!room) return;
    room.players.delete(socket.id);
    room.bullets=room.bullets.filter(b=>b.owner!==socket.id);
    if (!room.players.size) rooms.delete(code);
    else io.to(code).emit("state",snapshot(room));
  });
});
function snapshot(room){ return {players:[...room.players.values()].map(({id,name,x,y,hp,score,color,angle})=>({id,name,x,y,hp,score,color,angle})), bullets:room.bullets}; }
setInterval(()=>{
  for(const [code,room] of rooms){
    for(const b of room.bullets){
      b.x+=b.vx; b.y+=b.vy; b.life--;
      for(const p of room.players.values()){
        if(p.id!==b.owner && p.hp>0 && Math.hypot(p.x-b.x,p.y-b.y)<19){
          p.hp-=25; b.life=0;
          if(p.hp<=0){ const shooter=room.players.get(b.owner); if(shooter) shooter.score++; p.hp=0; }
          break;
        }
      }
    }
    room.bullets=room.bullets.filter(b=>b.life>0&&b.x>0&&b.x<W&&b.y>0&&b.y<H);
    for(const p of room.players.values()) if(p.hp<=0){ p.respawn=(p.respawn||Date.now()+2200); if(Date.now()>p.respawn){p.hp=100;p.x=80+Math.random()*840;p.y=80+Math.random()*490;p.respawn=0;} }
    io.to(code).emit("state",snapshot(room));
  }
}, 50);
server.listen(PORT,()=>console.log(`Battle Arena 8 running on ${PORT}`));