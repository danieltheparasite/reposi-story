import http from 'node:http';
import {readFile} from 'node:fs/promises';
import analyze from './api/analyze.js';
import gifs from './api/gifs.js';
try{process.loadEnvFile()}catch{}
const api={'/api/analyze':analyze,'/api/gifs':gifs},port=process.env.PORT||3000;
http.createServer(async(req,res)=>{
  const u=new URL(req.url,'http://localhost');
  if(api[u.pathname]){
    req.query=Object.fromEntries(u.searchParams);
    res.status=c=>(res.statusCode=c,res);
    res.json=d=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(d))};
    return api[u.pathname](req,res).catch(e=>{console.error(e);res.status(500).json({error:'Server error'})});
  }
  if(u.pathname!=='/'){res.statusCode=404;return res.end('Not found')}
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end(await readFile(new URL('./public/index.html',import.meta.url)));
}).listen(port,()=>console.log('http://localhost:'+port));
