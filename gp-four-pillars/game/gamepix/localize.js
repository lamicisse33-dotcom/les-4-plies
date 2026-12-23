(()=>{'use strict';
const langs=['fr','en','ar','zh','ko','ja'],labels=['Français','English','العربية','简体中文','한국어','日本語'];
let lang='en';try{lang=localStorage.getItem('piliers_gp_lang')||'en'}catch{}if(!langs.includes(lang))lang='en';
const map=new Map();const fold=s=>s.normalize('NFC').toLocaleLowerCase('fr').replace(/[’]/g,"'").replace(/\s+/g,' ').trim();
for(const row of window.PILIERS_LOCALE_ROWS){if(row.length===6)map.set(fold(row[0]),row);}
const originals=new WeakMap(), attrs=new WeakMap();
const ignore='script,style,noscript,textarea,input,select,[data-no-i18n]';
function t(raw){if(!raw||lang==='fr')return raw;const i=langs.indexOf(lang),s=raw.trim(),key=fold(s);let row=map.get(key);
 if(row){let v=row[i];if(/[A-ZÀ-Ü]/.test(s)&&s===s.toUpperCase()&&/[a-z]/.test(v))v=v.toUpperCase();return raw.replace(s,v)}
 // Preserve tokens and translate patterns used by the changing scoreboard and lobby.
 const patterns=[
 [/^(\d+) pilier(s)?$/i,['$1 pillar$2','$1 ركيزة','$1 个支柱','$1개 기둥','$1本の柱']],
 [/^(\d+) à égalité$/i,['$1 tied','$1 متعادلة','$1 平局','$1 동점','$1 同点']],
 [/^vous · (\d+\/\d+)$/i,['you · $1','أنت · $1','你 · $1','나 · $1','あなた · $1']],
 [/^Jouer (\d+) sur (.+)$/i,['Play $1 on $2','العب $1 على $2','在 $2 出 $1',' $2에 $1 플레이','$2に $1 を出す']],
 [/^Jouer (.+) automatiquement$/i,['Play $1 automatically','العب $1 تلقائياً','自动打出 $1','$1 자동 플레이','$1 を自動で出す']],
 [/^NIVEAU (\d+)$/i,['LEVEL $1','المستوى $1','等级 $1','레벨 $1','レベル $1']],
 [/^Adversaires connectés · (.+)$/i,['Online opponents · $1','الخصوم المتصلون · $1','在线对手 · $1','온라인 상대 · $1','オンラインの相手 · $1']],
 [/^(.+) autre(s)? joueur(s)? connecté(s)?$/i,['$1 other players online','$1 لاعب آخر متصل','$1 名其他在线玩家','다른 사용자 $1명','ほかのオンラインプレイヤー $1人']],
 [/^Duel avec (.+)$/i,['Duel with $1','مبارزة مع $1','与 $1 对战','$1 님과 대결','$1 と対戦']],
 [/^Connecté en tant que (.+)\. Choisis un joueur pour lancer un duel\.$/i,['Connected as $1. Choose a player to duel.','متصل باسم $1. اختر خصماً.','已登录为 $1。选择一名对手。','$1 님으로 연결됨. 상대를 선택하세요.','$1 として接続。対戦相手を選択。']],
 [/^En attente de (.+)…$/i,['Waiting for $1…','بانتظار $1…','等待 $1…','$1 님 대기 중…','$1 を待っています…']],
 [/^Connexion du duel avec (.+)…$/i,['Connecting duel with $1…','جار الاتصال مع $1…','正在连接 $1…','$1 님과 연결 중…','$1 と接続中…']],
 [/^(.+) souhaite jouer avec toi\.$/i,['$1 wants to play with you.','$1 يريد اللعب معك.','$1 想与你对战。','$1 님이 대결을 신청했습니다.','$1 が対戦を希望しています。']],
 ];
 for(const [re,vs] of patterns){const m=s.match(re);if(m){let translation=vs[i-1].replace(/\$(\d)/g,(_,n)=>n==='2'&&re.source.startsWith('^('+'\\d+')?(m[+n]||''):t(m[+n]||''));return raw.replace(s,translation)}}
 // Translate long known phrases occurring as fragments around markup; only use whole words.
 let out=s;
 for(const k of fragmentKeys){const rr=map.get(k);const re=new RegExp('(?<![\\p{L}\\p{N}])'+rr[0].replace(/[.*+?^\x24{}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{N}])','giu');out=out.replace(re,rr[i]);}
 return raw.replace(s,out);
}
const fragmentKeys=[...map.keys()].filter(k=>k.length>=4&&/^(spiritualité|amour|santé|argent|manche|victoire|carte|jouer|rejouer|niveau|adversaire|défi|soin|agonie|duel|équilibre|xp avant|rang ultime|www|les quatre piliers|touche un emblème|cible automatique|à égalité)/i.test(k)).sort((a,b)=>b.length-a.length);
function oneNode(n){
 if(!n.parentElement||n.parentElement.closest(ignore)||n.parentElement.closest('.kd-row b,.kd-modal h2[data-player]'))return;
 let r=originals.get(n);if(!r||n.data!==r.last)r={raw:n.data,last:n.data};
 const v=t(r.raw);r.last=v;originals.set(n,r);if(n.data!==v)n.data=v;
}
function oneEl(el){
 if(!el.matches||el.closest('script,style,noscript,[data-no-i18n]'))return;
 let m=attrs.get(el)||{};for(const a of ['title','aria-label','placeholder']){if(!el.hasAttribute(a))continue;const x=el.getAttribute(a);let r=m[a];if(!r||x!==r.last)r={raw:x,last:x};r.last=t(r.raw);m[a]=r;if(x!==r.last)el.setAttribute(a,r.last)}attrs.set(el,m);
}
function scan(root){if(root.nodeType===3){oneNode(root);return}if(root.nodeType!==1&&root.nodeType!==9)return;if(root.nodeType===1)oneEl(root);const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);let n;while(n=w.nextNode()){if(n.nodeType===3)oneNode(n);else if(n.hasAttribute('title')||n.hasAttribute('aria-label')||n.hasAttribute('placeholder'))oneEl(n)}}
function update(){document.documentElement.lang=lang;document.documentElement.dataset.gpLang=lang;document.title=t('Les Quatre Piliers de Vie')+' — KHALAM';for(const b of document.querySelectorAll('[data-gp-lang]'))b.setAttribute('aria-pressed',String(b.dataset.gpLang===lang));scan(document.body);window.dispatchEvent(new Event('piliers-language'))}
function set(l){if(!langs.includes(l))return;lang=l;try{localStorage.setItem('piliers_gp_lang',l)}catch{}update()}
function mount(){for(const p of document.querySelectorAll('[data-lang-picker]')){p.dataset.noI18n='';p.innerHTML=langs.map((l,i)=>'<button type="button" data-gp-lang="'+l+'" lang="'+l+'">'+labels[i]+'</button>').join('');p.addEventListener('click',e=>{const b=e.target.closest('[data-gp-lang]');if(b)set(b.dataset.gpLang)})}update();const ob=new MutationObserver(ms=>{for(const m of ms){if(m.type==='characterData')oneNode(m.target);else if(m.type==='attributes')oneEl(m.target);else for(const n of m.addedNodes)scan(n)}});ob.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['title','aria-label','placeholder']})}
window.P4L={t,set,get lang(){return lang}};document.documentElement.lang=lang;document.documentElement.dataset.gpLang=lang;
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
