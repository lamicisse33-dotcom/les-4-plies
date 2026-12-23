const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({headless:true,args:['--no-sandbox','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
 const errors=[],requests=[];const make=async(opts)=>{let c=await b.newContext(opts),p=await c.newPage();p.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});p.on('requestfailed',r=>{requests.push(r.url());console.log('FAILED',r.url())});p.on('response',r=>{if(r.status()>=400)console.log('HTTP',r.status(),r.url())});await p.goto('http://127.0.0.1:8081/');await p.waitForTimeout(500);return p};
 const d=await make({viewport:{width:1366,height:768}}),m=await make({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const wait=async(p,expr)=>p.waitForFunction(expr,{},{timeout:25000});
 for(const p of [d,m]){
 console.log('ACTIVE',await p.locator('.overlay.on').evaluateAll(es=>es.map(e=>e.id)));if(await p.locator('#tuto').evaluate(e=>e.classList.contains('on')))await p.locator('#tuto .linkbtn').click();
 await p.locator('#splash.on').waitFor();assert.equal(await p.evaluate(()=>P4L.lang),'en');
 // Validate all 48 normal names and all special cards per locale without altering engine keys.
 const cards=await p.evaluate(()=>Object.values(NOMS).flatMap(t=>Object.values(t).flat()));
 assert.equal(cards.length,48);
 for(let lang of ['en','ar','zh','ko','ja','fr']){
 await p.locator('#splash [data-gp-lang="'+lang+'"]').click();assert.equal(await p.evaluate(()=>P4L.lang),lang);
 const res=await p.evaluate(()=>({cards:Object.values(NOMS).flatMap(t=>Object.values(t).flat()).map(k=>[k,P4L.t(k)]),spec:Object.values(SPECS).map(x=>[x.nom,P4L.t(x.nom)]),phx:P4L.t('Phénix')}));
 if(lang!=='fr')assert.ok(res.cards.filter(([x,y])=>x!==y).length>=43,lang);
 console.log('LANG',lang,res.cards.length,res.spec,res.phx);
 assert.equal(await p.locator('#splash').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);
 }
 await p.locator('#splash [data-gp-lang="en"]').click();
 }
 await d.screenshot({path:'piliers-desktop-menu.png'});await m.screenshot({path:'piliers-mobile-menu.png'});
 await d.locator('#splash button.play').click();await d.locator('#playBtn').click();
 await wait(d,()=>!locked&&!fini&&document.querySelectorAll('#main .carte').length===12);
 await d.screenshot({path:'piliers-desktop-solo.png'});
 const play=async(p)=>{const move=await p.evaluate(()=>{if(locked||fini)return null;for(let i=0;i<mainJ.length;i++){const c=mainJ[i],cs=ciblesDe(c,T,1);if(!cs.length)continue;if(estSpec(c)){if(cibleJoker(c,T,1))return {i,s:true};continue}return {i,p:cs[0]}}return null});if(!move)return false;let c=p.locator('#carte-'+move.i);if(move.s)await c.click();else await c.locator('button[data-pilier="'+move.p+'"]').click();return true};
 let count=0;for(let i=0;i<150;i++){if(await d.evaluate(()=>fini))break;if(await play(d))count++;await d.waitForTimeout(350)}
 await wait(d,()=>fini);console.log('SOLO round completed',count,await d.locator('#fintitre').innerText());await d.screenshot({path:'piliers-solo-result.png'});
 // New contexts for real two-person duel. Names are local nicknames, no production server.
 const h=await make({viewport:{width:1366,height:768}}),g=m;
 if(await h.locator('#tuto').evaluate(e=>e.classList.contains('on')))await h.locator('#tuto .linkbtn').click();
 for(const [p,n] of [[h,'QA Alpha'],[g,'QA Beta']]){
 await p.locator('#splash [data-kd-online]').click();await p.locator('#kd-piliers input').fill(n);await p.locator('#kd-piliers form button').click();await p.locator('#kd-piliers .kd-name').waitFor({state:'detached'});console.log('NAMED',n);
 }
 await h.getByText('QA Beta',{exact:true}).waitFor({timeout:20000});await h.locator('.kd-row').filter({hasText:'QA Beta'}).locator('button').click();
 await g.locator('.kd-modal:not([hidden]) .kd-accept').waitFor({timeout:25000});await g.locator('.kd-modal:not([hidden]) .kd-accept').click();
 for(const p of [h,g])await wait(p,()=>JEU==='net'&&NET.enPartie&&NET.connected&&mainJ.length>0);
 console.log('DUEL JOINED',await h.evaluate(()=>NET.code));await g.screenshot({path:'piliers-mobile-duel.png'});
 const snapshot=p=>p.evaluate(()=>({role:NET.role,turn:NET.aQui,locked,fini,paused:GP.paused,hidden:document.hidden,connected:NET.connected,hand:mainJ.length,other:mainIA.length,legal:mainJ.map(c=>ciblesDe(c,T,1)),overlay:[...document.querySelectorAll('.overlay.on')].map(x=>x.id),msg:document.getElementById('msg')?.innerText}));
 let moves=0;for(let i=0;i<100;i++){if(await h.evaluate(()=>fini)&&await g.evaluate(()=>fini))break;for(const p of [h,g])if(await play(p)){moves++;console.log('MOVE',moves,await snapshot(p))}if(i%10===0)console.log('STATE',i,await snapshot(h),await snapshot(g));await h.waitForTimeout(400)}
 console.log('FINAL',moves,await snapshot(h),await snapshot(g));
 await wait(h,()=>fini);await wait(g,()=>fini);
 const a=await h.evaluate(()=>({me:matchMe,other:matchIA,table:T})),z=await g.evaluate(()=>({me:matchMe,other:matchIA,table:T}));
 for(const key of Object.keys(a.table)){assert.equal(a.table[key][1],z.table[key][2]);assert.equal(a.table[key][2],z.table[key][1])}
 console.log('DUEL ROUND COMPLETE, UI moves',moves,'score',a.me,a.other,'guest',z.me,z.other);await h.screenshot({path:'piliers-duel-result.png'});
 assert.equal(errors.length,0,JSON.stringify(errors));console.log('PASS');await b.close();
})().catch(e=>{console.error(e);process.exit(1)})
