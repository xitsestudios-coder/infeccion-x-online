const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
const rooms = new Map();
const makeCode = () => { const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s=''; for(let i=0;i<5;i++) s+=chars[Math.floor(Math.random()*chars.length)]; return s; };
app.use(express.static(__dirname));
app.get('/health', (_req,res) => res.json({ok:true,game:'INFECCIÓN X'}));
io.on('connection', socket => {
  socket.on('createRoom', (_data, ack) => {
    if(socket.data.room) leaveRoom(socket);
    let code; do { code=makeCode(); } while(rooms.has(code));
    rooms.set(code,{players:new Set([socket.id]),states:new Map()}); socket.data.room=code; socket.join(code);
    const result={ok:true,code}; socket.emit('roomCreated',result); if(typeof ack==='function')ack(result);
  });
  socket.on('joinRoom', (data, ack) => {
    const code=String(data?.code||'').toUpperCase(), room=rooms.get(code);
    if(!room){const r={ok:false,message:'Ese código no existe.'};if(typeof ack==='function')ack(r);socket.emit('roomError',r);return;}
    if(room.players.size>=2){const r={ok:false,message:'La sala ya está llena (máximo 2 jugadores).'};if(typeof ack==='function')ack(r);socket.emit('roomError',r);return;}
    if(socket.data.room)leaveRoom(socket);
    room.players.add(socket.id);socket.data.room=code;socket.join(code);
    for(const [id,state] of room.states) socket.emit('playerState',state);
    const r={ok:true,code};socket.emit('roomJoined',r);if(typeof ack==='function')ack(r);
    socket.to(code).emit('peerJoined');
  });
  socket.on('playerState', data => {
    const code=socket.data.room,room=rooms.get(code);if(!room||!room.players.has(socket.id))return;
    const clean={id:socket.id,x:clamp(data?.x,-60,60),y:clamp(data?.y,-5,20),z:clamp(data?.z,-60,60),yaw:clamp(data?.yaw,-100,100),hp:clamp(data?.hp,0,100)};
    room.states.set(socket.id,clean);socket.to(code).emit('playerState',clean);
  });
  socket.on('disconnect',()=>leaveRoom(socket));
});
function clamp(v,min,max){v=Number(v);return Number.isFinite(v)?Math.max(min,Math.min(max,v)):0;}
function leaveRoom(socket){const code=socket.data.room;if(!code)return;const room=rooms.get(code);socket.leave(code);socket.data.room=null;if(!room)return;room.players.delete(socket.id);room.states.delete(socket.id);socket.to(code).emit('peerLeft');if(room.players.size===0)rooms.delete(code);}
const PORT=process.env.PORT||3000;
server.listen(PORT,()=>console.log(`INFECCIÓN X online en http://localhost:${PORT}`));
