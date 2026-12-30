/* GamePix-only data relay. Retains the original host-authoritative game protocol. */
(()=>{
'use strict';
const BASE='https://piliers-gamepix-relay.onrender.com/relay';
const identityKey='khalam_duel_secret_piliers';
let instanceSecret;try{instanceSecret=sessionStorage.getItem(identityKey)}catch{}
if(!/^[a-f0-9]{64}$/.test(instanceSecret||'')){instanceSecret=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');try{sessionStorage.setItem(identityKey,instanceSecret)}catch{}}
window.EQSharedIdentity=()=>instanceSecret;
let roomSet=new Set();try{roomSet=new Set(JSON.parse(sessionStorage.getItem('eq_shared_rooms')||'[]'))}catch{}
window.EQMarkSharedRoom=code=>{roomSet.add(code);try{sessionStorage.setItem('eq_shared_rooms',JSON.stringify([...roomSet].slice(-32)))}catch{}};
window.EQIsSharedRoom=code=>roomSet.has(code);
const secret=()=>instanceSecret;
class Events{
 constructor(){this.handlers={};}
 on(n,fn){(this.handlers[n]??=[]).push(fn);return this;}
 emit(n,v){for(const fn of this.handlers[n]||[])try{fn(v)}catch(e){console.error('Duel event error',e)}}
}
class Connection extends Events{
 constructor(peer){super();this.peer=peer;this.open=false;}
 send(data){if(!this.open)throw Error('Not connected');this.peer.send(data);}
 close(){if(!this.open)return;this.open=false;this.peer.closeRemote();this.emit('close');}
}
class Peer extends Events{
 constructor(id){super();this.destroyed=false;this.disconnected=false;this.id=typeof id==='string'?id:null;this.room=this.id?.replace(/^EQ4-/,'');this.session=null;this.conn=null;this.generation=0;this.pending=Promise.resolve();this.controller=null;
  setTimeout(()=>{if(this.destroyed)return;if(this.room)this.register(this.room,true);else this.emit('open');},0);}
 async request(action,extra={},signal){const r=await fetch(BASE,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room:this.room,secret:secret(),session:this.session,action,...extra}),signal:signal||AbortSignal.timeout(25000),cache:'no-store'});const j=await r.json();if(!r.ok)throw Error(j.error||'Relay unavailable');return j;}
 async register(room,host){
  const gen=++this.generation;this.controller?.abort();this.controller=new AbortController();this.room=room;this.session=null;this.host=host;
  try{const v=await this.request('register',{},AbortSignal.timeout(60000));if(this.destroyed||gen!==this.generation)return;this.session=v.session;this.disconnected=false;if(host)this.emit('open');void this.poll(gen);}
  catch(e){if(gen===this.generation&&!this.destroyed){this.disconnected=true;this.emit('error',e);}}
 }
 connect(id){const c=new Connection(this);this.conn=c;void this.register(id.replace(/^EQ4-/,''),false);return c;}
 async poll(gen){while(!this.destroyed&&gen===this.generation){try{const v=await this.request('poll',{},this.controller.signal);if(gen!==this.generation||this.destroyed)return;for(const e of v.events||[]){if(e.type==='connection'){const c=new Connection(this);this.conn=c;this.emit('connection',c);c.open=true;c.emit('open');}else if(e.type==='open'){if(this.conn&&!this.conn.open){this.conn.open=true;this.conn.emit('open');}}else if(e.type==='data'){this.conn?.emit('data',e.data);}else if(e.type==='close'){if(this.conn?.open){this.conn.open=false;this.conn.emit('close');}}}}
  catch(e){if(gen!==this.generation||this.destroyed)return;this.disconnected=true;if(this.conn?.open){this.conn.open=false;this.conn.emit('close');}else this.emit('error',e);return;}}
 }
 send(data){
  if(data?.t==='bye'){if(!this.leavePromise)this.leavePromise=this.request('send',{data}).catch(()=>{});return;}
  const gen=this.generation;this.pending=this.pending.catch(()=>{}).then(()=>{if(!this.destroyed&&gen===this.generation)return this.request('send',{data});}).catch(()=>{});
 }
 closeRemote(){
  const session=this.session;
  if(session && this.closingSession!==session){
    this.closingSession=session;
    const close=()=>{if(this.session===session)void this.request('close').catch(()=>{});};
    if(this.leavePromise)void this.leavePromise.then(close,close);else close();
  }
  ++this.generation;this.controller?.abort();
 }
 reconnect(){if(!this.destroyed&&this.room)void this.register(this.room,this.host);}
 destroy(){if(this.destroyed)return;this.closeRemote();this.destroyed=true;this.disconnected=true;}
}
window.EQSharedPeer=Peer;
})();
