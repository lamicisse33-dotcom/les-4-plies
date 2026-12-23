'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process'),{gameLobby,relay}=require('./lobby.cjs');
const root=path.resolve(__dirname,'game');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.mp3':'audio/mpeg','.json':'application/json'};
const localOnly=!process.argv.includes('--hosted');const port=localOnly?8081:Number(process.env.PORT||8081);
const server=http.createServer(async(req,res)=>{
 const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
 try{
 const url=new URL(req.url,'http://127.0.0.1:8081');const origin=req.headers.origin;const allowed=origin===`http://127.0.0.1:${port}`||origin===`http://localhost:${port}`||(!localOnly&&typeof origin==='string'&&/^https:\/\/(?:[a-z0-9-]+\.)+gamepix\.com$/i.test(origin));if(origin&&!allowed) return send(403,{error:'Origin refused'});if(origin){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin')}
 res.setHeader('Access-Control-Allow-Methods','POST,GET,OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');
 if(req.method==='OPTIONS'){res.writeHead(204);return res.end()}
 if(url.pathname==='/health')return send(200,{ok:true,game:'piliers-gamepix'});
 if(['/game-lobby','/gp-peer'].includes(url.pathname)&&req.method==='POST'){
 let data='';for await(const chunk of req){data+=chunk;if(data.length>80000)throw Object.assign(Error('Request too large'),{status:413})}let b=JSON.parse(data);return send(200,url.pathname==='/game-lobby'?gameLobby(b,origin):relay(b))}
 if(!localOnly)return send(404,{error:'Not found'});
 const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));
 if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end('Not found')}
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
 }catch(e){send(e.status||400,{error:e.status?e.message:'Request failed'})}
});
server.listen(port,localOnly?'127.0.0.1':'0.0.0.0',async()=>{let url='http://127.0.0.1:'+port+'/';console.log('LES QUATRE PILIERS — '+url);
 if(process.argv.includes('--check')){for(const path of ['','health','gamepix/localize.js','gamepix/relay-peer.js']){let r=await fetch(url+path);if(!r.ok)process.exitCode=1;console.log(r.status,path);await r.arrayBuffer()}server.close();return}
 if(localOnly&&!process.argv.includes('--no-open')){let cmd=process.platform==='darwin'?'open':process.platform==='win32'?'explorer':'xdg-open';let c=spawn(cmd,[url],{stdio:'ignore'});c.on('error',()=>{});c.unref()}});
