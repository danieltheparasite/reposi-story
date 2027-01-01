import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {spawn} from 'node:child_process';
import analyze from '../api/analyze.js';
import gifs from '../api/gifs.js';

const tgz=files=>{const out=[];for(const [p,c] of Object.entries(files)){const d=Buffer.from(c),h=Buffer.alloc(512);h.write('r/'+p);h.write(d.length.toString(8).padStart(11,'0'),124);h.write('0',156);out.push(h,d,Buffer.alloc((512-d.length%512)%512))}return gzipSync(Buffer.concat([...out,Buffer.alloc(1024)]))};
const TAR=tgz({'package.json':'{"dependencies":{"express":"5"}}',
  'src/server.js':"const express=require('express')\nrequire('./util')\n// app.get('/comment',h)\napp.get('/health',h)\nprocess.env.API_KEY\n// TODO: add retries\n// FIXME: leaks memory\n",
  'src/util.js':'x','src/client.js':"api.get('/client')",'web.py':'from flask import Flask\n@app.route("/py")\n',
  '.env':'hunter2','.env.local':'hunter2','a.pem':'hunter2','secrets.yml':'hunter2','node_modules/a.js':'hunter2','.env.example':'DB_URL=\n'});
let up,digest;
const reset=()=>{up={status:200,private:false,tar:TAR,ai:'{}',downloads:0};process.env.GEMINI_API_KEY='';process.env.GIPHY_API_KEY='';process.env.ALLOW_PRIVATE=''};
const real=fetch;
globalThis.fetch=async(u,o)=>{u=String(u);
  if(u.startsWith('http://localhost'))return real(u);
  if(u.includes('generativelanguage')){digest=o.body;return typeof up.ai==='number'?Response.json({error:{message:'quota'}},{status:up.ai}):Response.json(up.ai===null?{}:{candidates:[{content:{parts:[{text:up.ai}]}}]})}
  if(u.includes('giphy'))return Response.json({data:[{title:'t',images:{fixed_height:{url:'g.gif'}}}]},{status:up.status});
  if(u.includes('/tarball/')){up.downloads++;return new Response(up.tar)}
  if(u.includes('/issues'))return Response.json([{title:'Crash [now]',html_url:'u'},{title:'a PR',pull_request:{}}]);
  if(up.status!==200)return new Response('',{status:up.status});
  const id=u.split('/repos/')[1];
  return Response.json({full_name:id,name:id.split('/')[1],default_branch:'main',pushed_at:'1',private:up.private,license:{name:'Other'},owner:{login:'o'}});
};
let ip=0;
const call=(handler,query,addr='ip'+ip++)=>new Promise(done=>{const headers={},res={code:200,setHeader:(k,v)=>headers[k]=v,status(c){this.code=c;return this},json(body){done({code:this.code,body,headers})}};handler({query,headers:{'x-forwarded-for':addr},socket:{}},res)});
const get=(repo,extra={},addr)=>call(analyze,{repo,...extra},addr);

test('analysis: routes, env, notes, graph, issues, secrets',async()=>{reset();process.env.GEMINI_API_KEY='k';
  const {body:b}=await get('t/full');
  assert.match(b.extra.api,/health/);assert.match(b.extra.api,/\/py/);assert.doesNotMatch(b.extra.api,/comment|client/);
  assert.match(b.extra.config,/API_KEY[\s\S]*DB_URL/);assert.match(b.todos,/retries/);assert.match(b.fixmes,/leaks/);
  assert.match(b.extra.how,/mermaid/);assert.equal(b.issues.length,1);assert.equal(b.repo.license.name,'a custom license');assert.equal(b.digest,undefined);
  await get('t/full',{ai:'1'});assert.ok(digest.length>100);assert.doesNotMatch(digest,/hunter2/)});
test('rejects bad repo names',async()=>{reset();for(const r of ['','a','a/b/c','../x','a/..','a/.','a b/c'])assert.equal((await get(r)).code,400,r)});
test('accepts a .github repository',async()=>{reset();assert.equal((await get('org/.github')).code,200)});
test('maps GitHub errors',async()=>{reset();for(const [from,to] of [[404,404],[403,429],[500,502]]){up.status=from;assert.equal((await get('t/e'+from)).code,to)}});
test('private repositories are opt-in',async()=>{reset();up.private=true;assert.equal((await get('t/priv')).code,403);process.env.ALLOW_PRIVATE='true';const r=await get('t/priv');assert.equal(r.code,200);assert.equal(r.headers['Cache-Control'],'no-store')});
test('caches the download',async()=>{reset();await get('t/cache');await get('t/cache');assert.equal(up.downloads,1)});
test('size limit',async()=>{reset();up.tar=Buffer.alloc(41e6);assert.equal((await get('t/big')).code,413)});
test('corrupt archive is a clean error',async()=>{reset();up.tar=Buffer.from('nope');assert.equal((await get('t/bad')).code,500)});
test('AI off without a key',async()=>{reset();const r=await get('t/noai',{ai:'1'});assert.deepEqual(r.body,{})});
test('AI output is filtered',async()=>{reset();process.env.GEMINI_API_KEY='k';up.ai='{"about":"A","features":["- a","- b"],"evil":"x","faq":""}';
  assert.deepEqual((await get('t/ai',{ai:'1'})).body,{about:'A',features:'- a\n- b'})});
test('AI failures are clear and retried',async()=>{reset();process.env.GEMINI_API_KEY='k';
  for(const bad of [429,null,'not json']){up.ai=bad;const r=await get('t/aifail',{ai:'1'});assert.equal(r.code,502,String(bad))}
  up.ai='{"about":"ok"}';assert.equal((await get('t/aifail',{ai:'1'})).body.about,'ok')});
test('rate limit',async()=>{reset();let r;for(let i=0;i<31;i++)r=await get('t/rate',{},'same');assert.equal(r.code,429)});
test('GIF search',async()=>{reset();assert.equal((await call(gifs,{})).code,501);process.env.GIPHY_API_KEY='k';
  assert.equal((await call(gifs,{q:'cat'})).body[0].url,'g.gif');up.status=403;assert.equal((await call(gifs,{})).code,502)});
test('local server routes',async t=>{const p=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'3999'}});t.after(()=>p.kill());
  await new Promise(r=>p.stdout.once('data',r));const s=async u=>(await real('http://localhost:3999'+u)).status;
  assert.equal(await s('/'),200);assert.equal(await s('/server.js'),404);assert.equal(await s('/.env'),404);assert.equal(await s('/api/analyze?repo=bad'),400)});
