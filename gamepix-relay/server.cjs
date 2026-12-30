const http=require('node:http'),crypto=require('node:crypto');
const fail=(msg,status=400)=>{throw Object.assign(Error(msg),{status})};
function name(s){s=String(s||'').trim().slice(0,32);if(!s)fail('Indique ton nom.');return s}
function profileId(secret){if(typeof secret!=='string'||! /^[a-f0-9]{64}$/.test(secret))fail('Identité invalide.',401);return crypto.createHash('sha256').update(secret).digest('hex').slice(0,24)}
const rooms=new Map();
const lobbyGames=new Set(['piliers']);
const lobbyOrigins=new Map([['https://h5.gamepix.com','piliers'],['https://equilibre.khalam.app','piliers']]);
const lobbyProfiles=new Map(),lobbyMatches=new Map();
const lobbyTTL=35000;
function lobbyClean(now=Date.now()){
 for(const [k,p] of lobbyProfiles)if(now-p.seen>120000)lobbyProfiles.delete(k);
 for(const [k,m] of lobbyMatches)if(now>m.expiry||((m.status==='pending'||m.status==='accepted'||m.status==='ready')&&[m.host,m.guest].some(p=>now-(lobbyProfiles.get(p)?.seen||0)>lobbyTTL)))lobbyMatches.delete(k);
}
function lobbyActive(k){return [...lobbyMatches.values()].find(m=>[m.host,m.guest].includes(k)&&['pending','accepted','ready'].includes(m.status))}
function gameLobby(b,origin){
 const now=Date.now(),game=b.game;
 if(!lobbyGames.has(game)||lobbyOrigins.has(origin)&&lobbyOrigins.get(origin)!==game)fail('Jeu invalide.',400);
 const ident=profileId(b.secret),key=game+':'+ident; lobbyClean(now);
 const action=b.action||'presence';
 if(action==='presence'){
  if(!lobbyProfiles.has(key)&&lobbyProfiles.size>=5000)fail('Annuaire temporairement complet.',503);
  const pseudo=name(b.name).replace(/[<>&"'`]/g,'').trim().slice(0,14);if(!pseudo)fail('Indique ton nom.');
  lobbyProfiles.set(key,{key,id:ident,game,name:pseudo,seen:now,busy:!!b.busy});
 }else{
  const me=lobbyProfiles.get(key);if(!me||now-me.seen>=lobbyTTL)fail('Reconnecte-toi au tableau.',409);
  if(action==='challenge'){
   const other=lobbyProfiles.get(game+':'+b.target);
   if(!other||other.key===key||now-other.seen>=lobbyTTL||other.busy||me.busy||lobbyActive(other.key)||lobbyActive(key))fail('Ce joueur n’est plus disponible.',409);
   if(lobbyMatches.size>=1000||rooms.size>=2000)fail('Trop de défis en cours.',503);
   const m={id:crypto.randomBytes(16).toString('hex'),game,host:key,guest:other.key,hostName:me.name,guestName:other.name,room:crypto.randomBytes(12).toString('hex').toUpperCase(),status:'pending',expiry:now+90000,done:[]};
   lobbyMatches.set(m.id,m); rooms.set(m.room,{host:m.host,guest:m.guest,expires:now+7200000,peers:{}});
  }else{
   const m=lobbyMatches.get(b.match);if(!m||![m.host,m.guest].includes(key))fail('Défi terminé.',409);
   if(action==='answer'&&m.guest===key&&m.status==='pending'){m.status=b.accept===true?'accepted':'declined';m.expiry=now+(b.accept===true?90000:20000)}
   else if(action==='ready'&&m.host===key&&['accepted','ready'].includes(m.status)){m.status='ready';m.expiry=now+90000}
   else if(action==='done'&&m.status==='ready'){if(!m.done.includes(key))m.done.push(key);if(m.done.length===2){m.status='done';m.expiry=now+20000}}
   else if(action==='cancel'&&['pending','accepted','ready'].includes(m.status)){m.status='cancelled';m.expiry=now+20000}
   else fail('Action indisponible.',409);
  }
 }
 const players=[...lobbyProfiles.values()].filter(p=>p.game===game&&p.key!==key&&now-p.seen<lobbyTTL).map(p=>({id:p.id,name:p.name,available:!p.busy&&!lobbyActive(p.key)}));
 const match=lobbyActive(key)||[...lobbyMatches.values()].reverse().find(m=>[m.host,m.guest].includes(key)&&m.status!=='done');
 let current=null;if(match){const host=match.host===key;current={id:match.id,role:host?'host':'guest',name:host?match.guestName:match.hostName,status:match.status,expiry:match.expiry,room:((host&&['accepted','ready'].includes(match.status))||(!host&&match.status==='ready'))?match.room:null}}
 return {players,match:current};
}

const other=r=>r==='host'?'guest':'host';
function emit(p,event){if(!p)return;if(p.wait){const w=p.wait;p.wait=null;clearTimeout(w.t);w.send({events:[event]})}else if(p.queue.length<128)p.queue.push(event);}
function disconnect(room,role,p){if(room.peers[role]!==p)return;delete room.peers[role];if(p.wait){clearTimeout(p.wait.t);p.wait.send({events:[{type:'close'}]});p.wait=null;}emit(room.peers[other(role)],{type:'close'});}
function relay(b,send){
 const key='piliers:'+profileId(b.secret);const room=rooms.get(b.room);
 if(!room||room.expires<Date.now())fail('Room expired',404);
 const role=room.host===key?'host':room.guest===key?'guest':null;if(!role)fail('Not a room member',403);
 let p=room.peers[role];
 if(b.action==='register'){
  const match=[...lobbyMatches.values()].find(m=>m.room===b.room);if(match&&!['accepted','ready','done'].includes(match.status))fail('Challenge not accepted',409);
  if(p)disconnect(room,role,p);
  p={session:crypto.randomBytes(16).toString('hex'),seen:Date.now(),queue:[],wait:null};room.peers[role]=p;
  if(role==='guest'&&room.peers.host){emit(room.peers.host,{type:'connection'});emit(p,{type:'open'})}
  if(role==='host'&&room.peers.guest){emit(p,{type:'connection'});emit(room.peers.guest,{type:'open'})}
  room.expires=Date.now()+7200000;return send({session:p.session});
 }
 if(!p||p.session!==b.session)fail('Session expired',409);p.seen=Date.now();
 if(b.action==='poll'){
  if(p.queue.length)return send({events:p.queue.splice(0)});
  if(p.wait){clearTimeout(p.wait.t);p.wait.send({events:[]});}
  const t=setTimeout(()=>{if(p.wait?.t===t){p.wait=null;send({events:[]})}},12000);p.wait={t,send};return;
 }
 if(b.action==='send'){
  if(!b.data||typeof b.data!=='object'||Array.isArray(b.data))fail('Invalid data');
  if(!room.peers[other(role)])fail('Opponent disconnected',409);
  emit(room.peers[other(role)],{type:'data',data:b.data});return send({ok:true});
 }
 if(b.action==='close'){disconnect(room,role,p);return send({ok:true})}
 fail('Unknown action');
}
const server=http.createServer(async(req,res)=>{
 const origin=req.headers.origin;
 const send=(x,status=200)=>{if(!res.writableEnded&&!res.destroyed){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(x))}};
 if(req.url==='/healthz')return send({ok:true,service:'piliers-gamepix-relay'});
 if(!lobbyOrigins.has(origin))return send({error:'Forbidden origin'},403);
 res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');
 if(req.method==='OPTIONS')return send({});
 if(req.method!=='POST'||!['/game-lobby','/relay'].includes(req.url))return send({error:'Not found'},404);
 try{let chunks=[],size=0;for await(const c of req){size+=c.length;if(size>65536)return send({error:'Request too large'},413);chunks.push(c)}const b=JSON.parse(Buffer.concat(chunks));if(req.url==='/game-lobby')return send(gameLobby(b,origin));relay(b,send)}catch(e){send({error:e.status?e.message:'Invalid request'},e.status||400)}
});
setInterval(()=>{const now=Date.now();lobbyClean(now);for(const [id,r] of rooms){for(const role of ['host','guest']){const p=r.peers[role];if(p&&now-p.seen>45000)disconnect(r,role,p)}if(r.expires<now)rooms.delete(id)}},10000).unref();
server.listen(process.env.PORT||3000,'0.0.0.0');
