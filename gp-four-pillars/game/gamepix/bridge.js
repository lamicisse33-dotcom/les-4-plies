/* GamePix-specific adapter, never included in the KHALAM production build. */
(()=>{'use strict';
 const nativeSet=window.setTimeout.bind(window),nativeClear=window.clearTimeout.bind(window);
 let sdk=window.GamePix,paused=false,ready=false,readyPromise=null,started=false,adBusy=false,roomKey='',joinHandler=null,pendingInvite=null,seq=0;
 const held=new Map(),media=new Set(),contexts=new Set(),wasPlaying=new Set(),wasRunning=new Set();
 const validCode=x=>typeof x==='string'&&/^(?:[A-Z2-9]{4}|[A-Za-z0-9_-]{12}|[A-F0-9]{24})$/.test(x);
 const safe=fn=>{try{return fn()}catch(e){console.warn('GamePix bridge:',e.message)}};
 function schedule(entry){entry.start=performance.now();entry.native=nativeSet(()=>{held.delete(entry.id);entry.fn(...entry.args)},entry.remaining)}
 function timer(fn,delay=0,...args){const entry={id:++seq,fn,args,remaining:Math.max(0,Number(delay)||0),native:null};held.set(entry.id,entry);if(!paused)schedule(entry);return entry.id}
 function cancel(id){const e=held.get(id);if(e){nativeClear(e.native);held.delete(id)}}
 function pause(){if(paused)return;paused=true;for(const e of held.values()){nativeClear(e.native);e.remaining=Math.max(0,e.remaining-(performance.now()-e.start));e.native=null}for(const a of [...media,...document.querySelectorAll('audio,video')]){if(!a.paused){wasPlaying.add(a);a.pause()}}for(const c of contexts){if(c.state==='running'){wasRunning.add(c);c.suspend().catch(()=>{})}}safe(()=>speechSynthesis.cancel());document.documentElement.classList.add('gp-paused');window.dispatchEvent(new Event('gp-pause'))}
 function resume(){if(!paused)return;paused=false;for(const e of held.values())schedule(e);for(const a of wasPlaying){if(a.loop)a.play().catch(()=>{})}wasPlaying.clear();for(const c of wasRunning)c.resume().catch(()=>{});wasRunning.clear();document.documentElement.classList.remove('gp-paused');window.dispatchEvent(new Event('gp-resume'))}
 if(window.Audio)window.Audio=new Proxy(window.Audio,{construct(T,args){const a=new T(...args);media.add(a);return a}});
 for(const key of ['AudioContext','webkitAudioContext'])if(window[key])window[key]=new Proxy(window[key],{construct(T,args){const c=new T(...args);contexts.add(c);if(paused)c.suspend().catch(()=>{});return c}});
 const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(...a){if(paused)return Promise.resolve();return play.apply(this,a)};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else if(!sdkPaused)resume()});
 let sdkPaused=false;
 const inviteKey='gp_pending_invite';
 try{const c=sessionStorage.getItem(inviteKey);if(validCode(c))pendingInvite=c}catch{}
 const refreshInvite=()=>{const b=document.getElementById('share');if(b)b.hidden=true};
 const incoming=p=>{const c=p?.code||p?.roomId;if(!validCode(c))return;if(joinHandler)joinHandler(c);else {pendingInvite=c;try{sessionStorage.setItem(inviteKey,c)}catch{}}};
 if(sdk){safe(()=>sdk.events.on('pause',()=>{sdkPaused=true;pause()}));safe(()=>sdk.events.on('resume',()=>{sdkPaused=false;if(!document.hidden)resume()}));safe(()=>sdk.lifecycle.loading(0));safe(()=>{if(sdk.multiplayer?.inviteParams)incoming(sdk.multiplayer.inviteParams);sdk.multiplayer?.addJoinRoomListener(incoming)})}
 function loaded(){if(!readyPromise)readyPromise=(async()=>{try{sdk?.lifecycle.loading(100);await sdk?.lifecycle.loaded();ready=true}catch(e){console.warn('GamePix readiness:',e.message)}})();return readyPromise}
 function start(){if(started)return;started=true;loaded().then(()=>{if(ready)safe(()=>sdk?.lifecycle.gameStart())})}
 function room(s){const id=s?.code; if(!validCode(id)){leave();return}const joinable=s.phase==='lobby'&&s.players.length<s.size;const k=id+':'+joinable;if(k===roomKey)return;roomKey=k;safe(()=>sdk?.multiplayer.updateRoom({roomId:id,isJoinable:joinable,inviteParams:{code:id}}))}
 function leave(){if(!roomKey)return;roomKey='';safe(()=>sdk?.multiplayer.leftRoom())}
 async function invite(){if(!sdk?.multiplayer?.showInvite)return false;try{const r=await sdk.multiplayer.showInvite();return r?.success!==false&&r?.status!==401}catch{return false}}
 async function ad(){if(adBusy||!ready||!sdk?.ads?.interstitial)return;adBusy=true;try{await sdk.ads.interstitial()}catch(e){console.warn('GamePix ad:',e.message)}finally{adBusy=false}}
 window.GP={get paused(){return paused},timer,cancel,start,loaded,room,leave,invite,ad,resetStart(){started=false},pending(){return pendingInvite},join(fn){joinHandler=fn;if(pendingInvite){const c=pendingInvite;pendingInvite=null;try{sessionStorage.removeItem(inviteKey)}catch{}fn(c)}}};
 window.addEventListener('DOMContentLoaded',()=>{if(pendingInvite&&location.pathname.endsWith('/accueil.html')){location.replace('online.html?menu=1');return}const overlay=document.createElement('div');overlay.id='gp-pause-overlay';overlay.setAttribute('role','status');overlay.textContent='Paused';document.body.append(overlay);loaded()});
 for(const event of ['click','pointerdown','keydown','touchstart'])document.addEventListener(event,e=>{if(paused){e.preventDefault();e.stopImmediatePropagation()}},true);
})();
