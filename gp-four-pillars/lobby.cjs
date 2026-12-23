'use strict';
const crypto=require('node:crypto');
function fail(message,status=400){throw Object.assign(Error(message),{status})}
function profileId(secret){if(typeof secret!=='string'||! /^[a-f0-9]{64}$/.test(secret))fail('Invalid identity',401);return crypto.createHash('sha256').update(secret).digest('hex').slice(0,24)}
function name(n){return String(n||'').replace(/[^\p{L}\p{N} .'-]/gu,'').slice(0,14).trim()}
const lobbyGames=new Set(['piliers']);
const lobbyOrigins=new Map();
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
   if(lobbyMatches.size>=1000)fail('Trop de défis en cours.',503);
   const m={id:crypto.randomBytes(16).toString('hex'),game,host:key,guest:other.key,hostName:me.name,guestName:other.name,room:crypto.randomBytes(12).toString('hex').toUpperCase(),status:'pending',expiry:now+90000,done:[]};
   lobbyMatches.set(m.id,m);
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


const peers=new Map(), connections=new Map(), roomOwners=new Map();
const TTL=4*60*60*1000;
function clean(now){for(const [id,p] of peers)if(now-p.seen>TTL)peers.delete(id);for(const [id,c] of connections)if(now-c.seen>TTL||!peers.has(c.host)||!peers.has(c.guest))connections.delete(id);for(const [id,r] of roomOwners)if(now-r.seen>TTL)roomOwners.delete(id)}
function peerRoom(id,who){if(!/^EQ4-[A-F0-9]{24}$/.test(id))fail('Invalid room');let r=roomOwners.get(id);if(!r){let m=[...lobbyMatches.values()].find(x=>'EQ4-'+x.room===id&&['accepted','ready','done'].includes(x.status));if(!m)fail('Room not found',404);r={host:m.host,guest:m.guest,seen:Date.now()};roomOwners.set(id,r)}if(![r.host,r.guest].includes(who))fail('Not a participant',403);r.seen=Date.now();return r}
function push(id,event){let p=peers.get(id);if(!p)return;if(p.events.length>=256)fail('Message queue full',429);p.events.push(event)}
function closeConn(c,from){connections.delete(c.id);push(c.host===from?c.guest:c.host,{type:'closed',conn:c.id})}
function relay(b){
 const now=Date.now(),who='piliers:'+profileId(b.secret);clean(now);const id=String(b.id||'');
 if(!/^(EQ4-[A-F0-9]{24}|guest-[a-f0-9-]{36})$/.test(id))fail('Invalid peer');
 if(b.action==='register'){if(id.startsWith('EQ4-')&&peerRoom(id,who).host!==who)fail('Not host',403);const old=peers.get(id);if(old&&old.who!==who)fail('Peer taken',409);if(!old&&peers.size>=2000)fail('Relay full',503);peers.set(id,{who,seen:now,events:old?.events||[]});return {ok:true}}
 const p=peers.get(id);if(!p||p.who!==who)fail('Peer not found',403);p.seen=now;
 if(b.action==='poll')return {events:p.events.splice(0,100)};
 if(b.action==='connect'){const remote=String(b.remote||''),r=peerRoom(remote,who),h=peers.get(remote);if(!h||h.who!==r.host||r.guest!==who||id.startsWith('EQ4-'))fail('Host unavailable',409);if(!/^[a-f0-9-]{36}$/.test(b.conn)||connections.has(b.conn))fail('Invalid connection');let c={id:b.conn,host:remote,guest:id,seen:now};connections.set(c.id,c);push(remote,{type:'connection',conn:c.id,remote:id});push(id,{type:'open',conn:c.id});return {ok:true}}
 if(b.action==='destroy'){for(const c of [...connections.values()])if(c.host===id||c.guest===id)closeConn(c,id);peers.delete(id);return {ok:true}}
 const c=connections.get(b.conn);if(!c||![c.host,c.guest].includes(id))fail('Connection not found',404);c.seen=now;
 if(b.action==='close'){closeConn(c,id);return {ok:true}}
 if(b.action==='send'){if(!b.data||typeof b.data!=='object'||JSON.stringify(b.data).length>65536)fail('Invalid message');push(c.host===id?c.guest:c.host,{type:'data',conn:c.id,data:b.data});return {ok:true}}
 fail('Unknown action');
}
module.exports={gameLobby,relay};
