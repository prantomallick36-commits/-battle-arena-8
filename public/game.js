const socket=io();
const $=id=>document.getElementById(id);
const lobby=$("lobby"), game=$("game"), canvas=$("arena"), ctx=canvas.getContext("2d");
let myId=null, roomCode="", players=[], bullets=[], keys={}, mouse={x:500,y:325}, move={dx:0,dy:0}, joined=false;
socket.on("connect",()=>$("status").textContent="● সার্ভারে সংযুক্ত");
socket.on("disconnect",()=>$("status").textContent="● সংযোগ বিচ্ছিন্ন");
$("join").onclick=()=>{ $("error").textContent=""; socket.emit("join",{name:$("name").value,code:$("room").value}); };
socket.on("joinError",msg=>$("error").textContent=msg);
socket.on("joined",d=>{myId=d.id;roomCode=d.code;joined=true;lobby.hidden=true;game.hidden=false;$("roomLabel").textContent=roomCode;});
socket.on("state",s=>{players=s.players;bullets=s.bullets;$("count").textContent=`খেলোয়াড়: ${players.length}/8`;});
$("copy").onclick=()=>navigator.clipboard?.writeText(roomCode).then(()=>$("copy").textContent="কপি হয়েছে");
window.addEventListener("keydown",e=>{keys[e.key.toLowerCase()]=true;if(e.code==="Space"){e.preventDefault();shoot();}});
window.addEventListener("keyup",e=>keys[e.key.toLowerCase()]=false);
canvas.addEventListener("pointermove",e=>{const r=canvas.getBoundingClientRect();mouse.x=(e.clientX-r.left)*canvas.width/r.width;mouse.y=(e.clientY-r.top)*canvas.height/r.height;});
canvas.addEventListener("pointerdown",e=>{if(e.pointerType==="touch")shoot();});
function shoot(){if(joined)socket.emit("shoot");}
$("fire").addEventListener("pointerdown",e=>{e.preventDefault();shoot();});
document.querySelectorAll("[data-dir]").forEach(b=>{const d=b.dataset.dir;const set=v=>{if(d==="up")move.dy=v?-1:0;if(d==="down")move.dy=v?1:0;if(d==="left")move.dx=v?-1:0;if(d==="right")move.dx=v?1:0;};b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture(e.pointerId);set(true)});b.addEventListener("pointerup",()=>set(false));b.addEventListener("pointercancel",()=>set(false));});
function loop(){
 if(joined){let dx=move.dx+(keys.a||keys.arrowleft?-1:0)+(keys.d||keys.arrowright?1:0);let dy=move.dy+(keys.w||keys.arrowup?-1:0)+(keys.s||keys.arrowdown?1:0);const me=players.find(p=>p.id===myId);let angle=me?Math.atan2(mouse.y-me.y,mouse.x-me.x):0;socket.emit("move",{dx:Math.max(-1,Math.min(1,dx)),dy:Math.max(-1,Math.min(1,dy)),angle});}
 draw();requestAnimationFrame(loop);
}
function draw(){
 ctx.clearRect(0,0,1000,650);ctx.fillStyle="#102437";ctx.fillRect(0,0,1000,650);
 ctx.strokeStyle="#1d3549";ctx.lineWidth=1;for(let x=0;x<1000;x+=50){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,650);ctx.stroke()}for(let y=0;y<650;y+=50){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(1000,y);ctx.stroke()}
 for(const b of bullets){ctx.fillStyle="#ffe082";ctx.beginPath();ctx.arc(b.x,b.y,5,0,Math.PI*2);ctx.fill();}
 for(const p of players){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.fillStyle=p.color;ctx.fillRect(0,-6,29,12);ctx.restore();ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,15,0,Math.PI*2);ctx.fill();ctx.strokeStyle=p.id===myId?"white":"#08121d";ctx.lineWidth=3;ctx.stroke();ctx.fillStyle="white";ctx.font="bold 14px system-ui";ctx.textAlign="center";ctx.fillText(p.name,p.x,p.y-25);ctx.fillStyle="#482b35";ctx.fillRect(p.x-20,p.y+21,40,5);ctx.fillStyle="#62e6a4";ctx.fillRect(p.x-20,p.y+21,40*Math.max(0,p.hp)/100,5);ctx.fillStyle="#d8e6f5";ctx.font="12px system-ui";ctx.fillText("★ "+p.score,p.x,p.y+43);}
 if(!players.length){ctx.fillStyle="#9db1c7";ctx.font="24px system-ui";ctx.textAlign="center";ctx.fillText("বন্ধুদের যোগ দেওয়ার অপেক্ষায়…",500,325);}
}
loop();