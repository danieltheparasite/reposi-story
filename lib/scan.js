import {gunzipSync} from 'node:zlib';
import {posix} from 'node:path';

export const fail=(status,message)=>Object.assign(Error(message),{status});
export async function gh(path,token){
  const r=await fetch('https://api.github.com/repos/'+path,{headers:{'User-Agent':'reposi-story',...(token&&{Authorization:'Bearer '+token})},signal:AbortSignal.timeout(25000)});
  if(r.ok)return r;
  if(r.status===404)throw fail(404,'Repository not found.');
  if(r.status===403||r.status===429)throw fail(429,'GitHub limit reached. Set GITHUB_TOKEN on the server.');
  throw fail(502,'GitHub error '+r.status);
}
function untar(buf){
  const out=[];let long;
  for(let o=0;o+512<=buf.length&&buf[o];){
    const h=buf.subarray(o,o+512),str=(a,b)=>h.toString('utf8',a,b).replace(/\0.*$/s,'');
    const size=parseInt(str(124,136).trim()||'0',8),type=String.fromCharCode(h[156]||48),data=buf.subarray(o+512,o+512+size);
    o+=512+Math.ceil(size/512)*512;
    if(type==='x'){long=data.toString().match(/\d+ path=(.*)\n/)?.[1];continue}
    if(type==='0'){const name=long||(str(345,500)?str(345,500)+'/':'')+str(0,100);out.push({path:name.slice(name.indexOf('/')+1),data})}
    long=null;
  }
  return out;
}
const SKIP=/(^|\/)(node_modules|vendor|dist|build|target|\.next|coverage|__pycache__)\/|\.(min\.\w+|lock|map|svg)$|-lock\.(json|yaml)$/;
const SECRET=/(^|\/)(\.env(?!\.example)[^\/]*|id_rsa[^\/]*|[^\/]*\.(env|pem|key|p12|pfx)|credentials[^\/]*|secrets?\.(json|ya?ml|toml))$/i;
const SERVER=/\b(express|fastify|koa|hono|flask|Flask|fastapi|Blueprint|APIRouter|gin-gonic|labstack\/echo|go-chi|springframework)\b/;
const TEST=/(^|\/)(tests?|__tests__|spec|examples?)\/|[._](test|spec)\.|(^|\/)test_/;
const LANG={js:'JavaScript',jsx:'JavaScript',mjs:'JavaScript',cjs:'JavaScript',ts:'TypeScript',tsx:'TypeScript',py:'Python',go:'Go',rs:'Rust',java:'Java',kt:'Kotlin',c:'C',h:'C',cpp:'C++',cs:'C#',rb:'Ruby',php:'PHP',swift:'Swift',dart:'Dart',html:'HTML',css:'CSS',vue:'Vue',svelte:'Svelte',tf:'Terraform',sh:'Shell'};
const EXT=['','.js','.ts','.jsx','.tsx','.mjs','.vue','.svelte','.py','.rs','/index.js','/index.ts','/index.tsx','/__init__.py','/mod.rs'];
const IMPORT=/(?:from\s+|require\(\s*|import\(\s*|^\s*import\s+)['"]([^'"\n]+)['"]|^\s*from\s+([.\w]+)\s+import|^\s*import\s+([\w.]+)\s*$|^\s*#include\s+"([^"]+)"|^\s*(?:pub\s+)?mod\s+(\w+);/gm;
const ROUTE=/(?:\b(?:app|router|api|server|bp|fastify|r)\.(get|post|put|patch|delete|route)\(\s*|@(Get|Post|Put|Patch|Delete)Mapping\(\s*)['"`](\/[^'"`\n]*)['"`]/gi;
const ENV=/(?:process\.env\.|process\.env\[['"]|import\.meta\.env\.|os\.getenv\(\s*['"]|os\.environ(?:\.get\(|\[)\s*['"]|os\.Getenv\(")([A-Z][A-Z0-9_]+)/g;
const NOTE=/(?:\/\/|#|\/\*)\s*(TODO|FIXME|HACK|BUG)\b[:\s]+(.{4,90})/g;
const clean=s=>s.replace(/[\[\]<>|`]|\*\//g,'').trim();

function resolve(from,spec,set){
  const dir=posix.dirname(from);let bases=[];
  if(spec.startsWith('@/'))bases=['src/'+spec.slice(2),spec.slice(2)];
  else if(from.endsWith('.py')){
    const dots=spec.match(/^\.*/)[0].length,rest=spec.slice(dots).replace(/\./g,'/');
    let b=dir;for(let i=1;i<dots;i++)b=posix.dirname(b);
    bases=dots?[posix.join(b,rest)]:[rest,posix.join(dir,rest),'src/'+rest];
  }else if(spec.startsWith('.')||/\.(c|h|cpp|rs)$/.test(from))bases=[posix.join(dir,spec)];
  for(const b of bases)for(const p of [...EXT.map(e=>b+e),b.replace(/\.js$/,'.ts')])if(p!==from&&set.has(p))return p;
}

export async function scan(meta,token){
  const start=Date.now(),base=meta.full_name;
  const [ball,issues]=await Promise.all([
    gh(`${base}/tarball/${encodeURIComponent(meta.default_branch)}`,token),
    gh(`${base}/issues?labels=bug&per_page=8`,token).then(r=>r.json()).catch(()=>[])]);
  const chunks=[];let bytes=0;
  for await(const c of ball.body){if((bytes+=c.length)>40e6)throw fail(413,'Repository is over 40 MB compressed.');chunks.push(c)}
  const all=untar(gunzipSync(Buffer.concat(chunks),{maxOutputLength:250e6}));
  const set=new Set(all.map(f=>f.path)),text=new Map(),langs={},env=new Set(),routes=new Set(),todo=[],fix=[],edges=[],docs={},folders={};
  let lines=0;
  for(const {path,data} of all){
    const parts=path.split('/');
    for(let i=1;i<Math.min(parts.length,3);i++){const d=parts.slice(0,i).join('/');folders[d]=(folders[d]||0)+1}
    if(SKIP.test(path)||SECRET.test(path)||data.length>3e5||data.includes(0))continue;
    const t=data.toString(),ext=path.split('.').pop(),test=TEST.test(path);
    text.set(path,t);lines+=t.split('\n').length;
    if(LANG[ext])langs[LANG[ext]]=(langs[LANG[ext]]||0)+data.length;
    if(/\.env\.example$/.test(path))for(const m of t.matchAll(/^([A-Z][A-Z0-9_]+)=/gm))env.add(m[1]);
    if(!LANG[ext]||test)continue;
    for(const m of t.matchAll(ENV))env.add(m[1]);
    const code=t.replace(/(?<!\S)\/\*[\s\S]*?\*\/|"""[\s\S]*?"""|'''[\s\S]*?'''|^\s*(\/\/|#).*$/gm,'');
    if(SERVER.test(code))for(const m of code.matchAll(ROUTE))routes.add(`| ${(m[1]||m[2]).toUpperCase().replace('ROUTE','ANY')} | \`${m[3]}\` | \`${path}\` |`);
    const file=path.match(/^(?:src\/)?(?:pages\/|app\/)?api\/(.+?)(?:\/route)?\.[jt]s$/);
    if(file&&!/(^|\/)_/.test(file[1]))routes.add(`| ANY | \`/api/${file[1]}\` | \`${path}\` |`);
    for(const m of t.matchAll(NOTE))(m[1]==='TODO'?todo:fix).push(`${clean(m[2])} (\`${path}\`)`);
    for(const m of t.matchAll(IMPORT)){const to=resolve(path,m.slice(1).find(Boolean),set);if(to)edges.push([path,to])}
    const d=t.match(/^(?:#!.*\n)?\s*(?:\/\*\*?|\/\/|"""|#(?!include|define|if|pragma))\s*\*?\s*([^\n*"]{15,140})/)?.[1];
    if(d&&!/copyright|license|eslint/i.test(d))docs[path]=clean(d);
  }
  const used={},degree={};
  for(const [a,b] of edges){used[b]=(used[b]||0)+1;degree[a]=(degree[a]||0)+1;degree[b]=(degree[b]||0)+1}
  const top=Object.keys(degree).sort((a,b)=>degree[b]-degree[a]).slice(0,14);
  const entries=[...text.keys()].filter(p=>/(^|\/)(main|index|app|server|cli)\.(js|ts|jsx|tsx|py|go|rs)$/.test(p)&&!TEST.test(p)&&p.split('/').length<4).slice(0,4);
  const graph=[...new Set(edges.filter(([a,b])=>top.includes(a)&&top.includes(b)).map(([a,b])=>`  n${top.indexOf(a)}["${a}"] --> n${top.indexOf(b)}["${b}"]`))];
  const how=[
    entries.length?'Start reading at '+entries.map(p=>`\`${p}\``).join(', ')+'.':'',
    Object.keys(used).length?'**Core modules**\n\n'+Object.keys(used).sort((a,b)=>used[b]-used[a]).slice(0,6).map(p=>`- \`${p}\`, imported by ${used[p]} file(s)${docs[p]?': '+docs[p]:''}`).join('\n'):'',
    graph.length?'```mermaid\nflowchart LR\n'+graph.join('\n')+'\n```':''].filter(Boolean).join('\n\n');

  const files={};
  for(const [p,t] of text)if(/^(package\.json|requirements\.txt|pyproject\.toml)$|\.env\.example$|variables\.tf$/.test(p))files[p]=t.slice(0,20000);
  let deps=[];try{deps=Object.keys(JSON.parse(text.get('package.json')).dependencies||{})}catch{}
  deps.push(...(text.get('requirements.txt')||'').split('\n').map(l=>l.match(/^[A-Za-z][\w.-]*/)?.[0]).filter(Boolean));
  const chips=a=>a.map(x=>`\`${x}\``).join(' ');

  const rank=p=>(/^README|^(package\.json|pyproject\.toml|go\.mod|Cargo\.toml)$/i.test(p)?1000:0)+(entries.includes(p)?500:0)+(degree[p]||0)*10-(TEST.test(p)?100:0);
  const key={};let room=90000;
  for(const p of [...text.keys()].sort((a,b)=>rank(b)-rank(a))){if(room<500)break;key[p]=text.get(p).slice(0,Math.min(8000,room));room-=key[p].length}

  const {name,full_name,html_url,description,default_branch,language,license,owner}=meta;
  return {
    repo:{name,full_name,html_url,description,default_branch,language,license:license&&{name:license.name==='Other'?'a custom license':license.name},owner:{login:owner.login,html_url:owner.html_url},private:meta.private},
    paths:[...set].sort((a,b)=>a.split('/').length-b.split('/').length).slice(0,5000),files,langs,issues:issues.filter(i=>!i.pull_request).map(({title,html_url})=>({title,html_url})),
    extra:{how,
      stack:[chips(Object.keys(langs).sort((a,b)=>langs[b]-langs[a])),chips(deps.slice(0,20))].filter(Boolean).join('\n\n'),
      tree:'```text\n'+Object.keys(folders).sort().slice(0,40).map(d=>(d.includes('/')?'  ':'')+d.split('/').pop()+'/  '+folders[d]+' files').join('\n')+'\n```',
      config:env.size?'Set these environment variables:\n\n'+[...env].sort().map(v=>`- \`${v}\``).join('\n'):'',
      api:routes.size?'| Method | Route | Defined in |\n|---|---|---|\n'+[...routes].slice(0,40).join('\n'):''},
    todos:todo.slice(0,10).map(x=>'- [ ] '+x).join('\n'),
    fixmes:fix.slice(0,10).map(x=>'- '+x).join('\n'),
    stats:{files:text.size,lines,seconds:((Date.now()-start)/1000).toFixed(1)},
    digest:{description,paths:[...set].slice(0,500),routes:[...routes].slice(0,40),imports:edges.slice(0,200),files:key}
  };
}
