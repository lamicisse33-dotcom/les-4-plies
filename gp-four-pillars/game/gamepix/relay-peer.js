/* A small room-scoped message transport for this edition, no external PeerJS or TURN. */
(()=>{'use strict';
const api=(window.PILIERS_API_BASE||'')+'/gp-peer';
const secret=()=>localStorage.getItem('khalam_duel_secret_piliers');
const rpc=async body=>{const res=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret:secret(),...body}),cache:'no-store'});if(!res.ok)throw Error('Relay '+res.status);return res.json()};
class Emitter{constructor(){this.events={}}on(n,fn){(this.events[n]||=[]).push(fn);return this}emit(n,...a){for(const fn of this.events[n]||[])try{fn(...a)}catch(e){console.error(e)}}}
class Conn extends Emitter{constructor(peer,id,remote){super();this.peer=peer;this.id=id;this.remote=remote;this.open=false;this.closed=false;this.sendChain=Promise.resolve()}send(data){if(!this.open||this.closed)return;this.sendChain=this.sendChain.then(()=>rpc({action:'send',id:this.peer.id,conn:this.id,data})).catch(()=>{})}close(){if(this.closed)return;this.closed=true;this.open=false;rpc({action:'close',id:this.peer.id,conn:this.id}).catch(()=>{});this.emit('close')}}
class Peer extends Emitter{
 constructor(id,config){super();this.id=typeof id==='string'?id:'guest-'+crypto.randomUUID();this.destroyed=false;this.disconnected=false;this.conns=new Map();this.polling=false;this.register()}
 async register(){try{await rpc({action:'register',id:this.id});if(this.destroyed)return;this.disconnected=false;this.emit('open',this.id);this.poll()}catch(e){this.disconnected=true;this.emit('error',e)}}
 async poll(){if(this.polling||this.destroyed)return;this.polling=true;try{const {events}=await rpc({action:'poll',id:this.id});for(const e of events){if(e.type==='connection'){const c=new Conn(this,e.conn,e.remote);this.conns.set(c.id,c);this.emit('connection',c);c.open=true;c.emit('open')}else{const c=this.conns.get(e.conn);if(!c||c.closed)continue;if(e.type==='open'){c.open=true;c.emit('open')}if(e.type==='data')c.emit('data',e.data);if(e.type==='closed'){c.closed=true;c.open=false;c.emit('close')}}}this.disconnected=false}catch(e){if(!this.disconnected){this.disconnected=true;this.emit('disconnected')}}finally{this.polling=false;if(!this.destroyed)setTimeout(()=>this.poll(),220)}}
 connect(remote){const id=crypto.randomUUID();const c=new Conn(this,id,remote);this.conns.set(id,c);rpc({action:'connect',id:this.id,remote,conn:id}).catch(()=>{if(!c.closed){c.closed=true;c.emit('close')}});return c}
 reconnect(){if(this.destroyed)return;this.register()}
 destroy(){if(this.destroyed)return;this.destroyed=true;for(const c of this.conns.values())c.close();rpc({action:'destroy',id:this.id}).catch(()=>{})}
}
window.Peer=Peer;
})();
