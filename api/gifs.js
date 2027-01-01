export default async function handler(req,res){
  const key=process.env.GIPHY_API_KEY;
  if(!key)return res.status(501).json({error:'Set GIPHY_API_KEY on the server for GIF search.'});
  const q=encodeURIComponent(String(req.query.q||'coding').slice(0,50));
  const r=await fetch(`https://api.giphy.com/v1/gifs/search?limit=8&rating=g&api_key=${key}&q=${q}`);
  if(!r.ok)return res.status(502).json({error:'GIPHY refused the request.'});
  res.setHeader('Cache-Control','public, s-maxage=3600');
  res.status(200).json((await r.json()).data.map(g=>({url:g.images.fixed_height.url,title:g.title})));
}
