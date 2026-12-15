/* KHALAM — tableau des joueurs réels et duel direct. Aucun code ni lien à transmettre. */
(() => {
'use strict';
const BASE='https://atoutvie-multijoueur.onrender.com/game-lobby';
let cfg,secret,rootId='',snapshot={players:[],match:null},working=false,polling=false,timer=null,handled='',connected=false,launchId='',message='',modal=null,seenTerminal='',online=false,lastEvent=0,shown='',lastPaint='';
const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
const write=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const e=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
const validName=()=>{let n=String(cfg?.name()||'').trim();return n&&n!=='Joueur'&&n!=='Hôte'&&n!=='Invité'?n.slice(0,14):''};
const active=m=>m&&['pending','accepted','ready'].includes(m.status);
const busy=()=>!!cfg?.busy()||!!launchId&&!connected;
const button=(label,fn,cls)=>{const b=e('button',label,cls||'kd-button');b.type='button';b.onclick=fn;return b};
function style(){if(document.getElementById('kd-style'))return;const s=e('style');s.id='kd-style';s.textContent=`
.kd-online-dock{display:flex!important;justify-content:center;align-items:center;gap:7px;width:100%;margin:6px 0;min-height:36px;border:1px solid #b9954d77;border-radius:12px;background:#193041;color:#e2f4db;font-size:12px;font-weight:700;cursor:pointer}.kd-online-dock i{width:8px;height:8px;border-radius:50%;background:#64e39a;box-shadow:0 0 8px #64e39a}.kd-online-dock[data-offline=true] i{background:#a7a7a7;box-shadow:none}.kd-panel{padding:12px 8px;color:#f5e6be;text-align:left}.kd-panel h3{font-size:16px;margin:0 0 9px;color:#f5d68a}.kd-panel p{font-size:12px;line-height:1.4;margin:5px 0;color:#cec5d8}.kd-list{max-height:min(39dvh,320px);overflow:auto;overscroll-behavior:contain}.kd-row{display:flex;align-items:center;gap:8px;border-bottom:1px solid #ffffff20;padding:9px 0}.kd-row>div{flex:1;min-width:0;overflow-wrap:anywhere}.kd-row small{display:block;color:#bbb;font-size:11px}.kd-dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#64e39a;box-shadow:0 0 8px #64e39a;flex:none}.kd-row.kd-busy .kd-dot{background:#e5bb58;box-shadow:none}.kd-button{min-height:36px;padding:7px 12px;border:1px solid #c7a75b;border-radius:10px;background:#302c3a;color:#ffe6a2;font-weight:700;cursor:pointer;font-size:13px}.kd-button:disabled{opacity:.5;cursor:default}.kd-status{font-size:12px;min-height:18px;color:#f0d58d;margin-top:5px}.kd-name{width:100%;box-sizing:border-box;min-height:40px;border:1px solid #b9954d;border-radius:9px;background:#16172b;color:#fff;padding:8px;font-size:16px;margin:6px 0}.kd-modal{position:fixed;inset:0;z-index:2147483000;background:#0009;display:grid;place-items:center;padding:18px;box-sizing:border-box}.kd-modal[hidden]{display:none!important}.kd-modal>div{width:min(370px,100%);box-sizing:border-box;padding:22px;border:2px solid #e5ac60;border-radius:18px;background:#192b40;text-align:center;color:#fff0c8;box-shadow:0 0 30px #0009;animation:kdGlow 1.5s infinite}.kd-modal h2{margin:0 0 12px;font-size:22px}.kd-modal p{margin:9px 0;font-size:16px}.kd-modal button{margin:6px}.kd-modal .kd-accept{background:#146c3d;color:white}.kd-modal .kd-reject{background:#932f32;color:white}@keyframes kdGlow{50%{border-color:#67b4ff}}@media(prefers-reduced-motion:reduce){.kd-modal>div{animation:none}}
`;document.head.append(s)}
async function req(action,body={}){
 const r=await fetch(BASE,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:cfg.game,secret,action,name:validName(),busy:busy(),...body}),cache:'no-store',signal:AbortSignal.timeout(15000)});
 const v=await r.json();if(!r.ok)throw Error(v.error||'Connexion indisponible');return v;
}
function schedule(ms){clearTimeout(timer);timer=setTimeout(poll,ms)}
function paint(){
 const named=!!validName(), count=snapshot.players.length;
 for(const dock of document.querySelectorAll('[data-kd-online]')){const label=dock.querySelector('[data-kd-count]');if(label)label.textContent=!named?'Jouer en ligne':!online?'Joueurs en ligne · connexion…':count+' autre'+(count===1?' joueur connecté':'s joueurs connectés');dock.dataset.offline=String(!online);}
 const root=document.getElementById(rootId);if(!root)return;
 if(!validName()){
  lastPaint='';if(root.querySelector('form'))return;root.replaceChildren();root.className='kd-panel';root.append(e('h3','Ton nom de joueur'));const f=e('form'),i=e('input');i.className='kd-name';i.placeholder='Choisis un surnom';i.maxLength=14;i.required=true;i.autocomplete='off';const b=button('Me connecter',()=>{});b.type='submit';f.append(i,b);f.onsubmit=ev=>{ev.preventDefault();const n=i.value.replace(/[^\p{L}\p{N} .'-]/gu,'').trim();if(n.length<2||['Joueur','Hôte','Invité'].includes(n))return;cfg.setName(n);root.replaceChildren();poll()};root.append(f);return;
 }
 root.className='kd-panel';const m=snapshot.match;const signature=JSON.stringify([rootId,validName(),online,snapshot,working,busy(),message]);if(signature===lastPaint&&root.firstChild)return;lastPaint=signature;const scroll=root.querySelector('.kd-list')?.scrollTop||0;root.replaceChildren();
 root.append(e('h3','Adversaires connectés · '+(online?snapshot.players.length:'…')),e('p','Connecté en tant que '+validName()+'. Choisis un joueur pour lancer un duel.'));
 const list=e('div',null,'kd-list');root.append(list);
 if(!online)list.append(e('p',message||'Connexion au tableau…'));
 else if(!snapshot.players.length)list.append(e('p','Aucun autre joueur connecté pour le moment.'));
 else for(const p of snapshot.players){const row=e('div',null,'kd-row'+(p.available?'':' kd-busy')),label=e('div');label.append(e('b',p.name),e('small',p.available?'Disponible':'En partie ou occupé'));const b=button('Jouer',()=>act('challenge',{target:p.id}));b.disabled=working||!p.available||!!active(m)||busy();row.append(e('span',null,'kd-dot'),label,b);list.append(row)}
 list.scrollTop=scroll;
 if(active(m)){root.append(e('p',m.status==='pending'?(m.role==='host'?'En attente de '+m.name+'…':m.name+' souhaite jouer avec toi.'):'Connexion du duel avec '+m.name+'…'));const b=button('Annuler',()=>cancel());b.disabled=working;root.append(b)}
 if(message&&online)root.append(e('div',message,'kd-status'));
}
function hideModal(){if(modal)modal.hidden=true;shown=''}
function showModal(m){
 if(shown===m.id&&modal&&!modal.hidden)return;shown=m.id;
 if(!modal){modal=e('div',null,'kd-modal');modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');document.body.append(modal)}
 modal.replaceChildren();const card=e('div');card.append(e('h2','Duel avec '+m.name),e('p','Ce joueur souhaite jouer avec toi.'));
 card.append(button('Jouer',()=>act('answer',{match:m.id,accept:true}),'kd-button kd-accept'),button('Refuser',()=>act('answer',{match:m.id,accept:false}),'kd-button kd-reject'));modal.append(card);modal.hidden=false;
}
function reconnect(m){
 if(handled===m.id||!m.room)return;handled=m.id;launchId=m.id;connected=false;hideModal();
 const error=()=>{if(launchId!==m.id)return;message='Connexion au duel impossible. Réessaie.';launchId='';connected=false;void act('cancel',{match:m.id},true);try{cfg.abort()}catch{}};
 const ready=()=>{if(launchId===m.id)void act('ready',{match:m.id},true)};
 const joined=()=>{if(launchId!==m.id)return;connected=true;launchId='';void act('done',{match:m.id},true)};
 try{if(m.role==='host')cfg.host(m.room,ready,joined,error);else cfg.guest(m.room,joined,error)}catch{error()}
}
function process(v){
 snapshot=v;online=true;const m=v.match;
 if(m&&m.status==='pending'&&m.role==='guest'&&!busy())showModal(m);else hideModal();
 if(m&&((m.role==='host'&&m.status==='accepted')||(m.role==='guest'&&m.status==='ready')))reconnect(m);
 if(m&&['declined','cancelled'].includes(m.status)&&seenTerminal!==m.id){seenTerminal=m.id;message=m.status==='declined'?m.name+' ne peut pas jouer.':'Le défi est terminé.'}
 if(launchId&&(!m||m.id!==launchId||!active(m))&&!connected){launchId='';try{cfg.abort()}catch{}message='Le défi a pris fin.'}
 paint()
}
async function poll(){
 if(!cfg||polling||working||!validName()){paint();schedule(2500);return}
 if(document.hidden){schedule(2500);return}
 polling=true;try{process(await req('presence'));}catch(err){online=false;message='Tableau indisponible. Reconnexion…';hideModal();paint()}finally{polling=false;schedule(active(snapshot.match)?1500:5000)}
}
async function act(action,body={},internal=false){
 if(working||polling){if(internal){setTimeout(()=>act(action,body,true),250);return}if(polling){setTimeout(()=>act(action,body,false),250);return}return}
 working=true;message='';paint();try{process(await req(action,body))}catch(err){message=err.message;paint();if(internal&&action==='ready'&&launchId===body.match){launchId='';try{cfg.abort()}catch{}}}finally{working=false;paint();schedule(1000)}
}
function cancel(){const m=snapshot.match;if(!active(m))return;const was=launchId;launchId='';connected=false;void act('cancel',{match:m.id},true);if(was)try{cfg.abort()}catch{}}
window.KhalamDuel={
 init(c){cfg=c;style();const key='khalam_duel_secret_'+c.game;secret=read(key);if(!/^[a-f0-9]{64}$/.test(secret||'')){secret=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');write(key,secret)}schedule(0);window.addEventListener('online',()=>poll());document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()})},
 mount(id){rootId=id;lastPaint='';paint();schedule(0)},cancel
};
})();
