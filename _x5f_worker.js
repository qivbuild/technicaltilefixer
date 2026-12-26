// Technical Tile Fixer - Cloudflare Pages Function
// Bindings required: DB (D1), IMAGES (R2)
async function ensure(env){
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS site_data (id INTEGER PRIMARY KEY, json TEXT, updated_at TEXT)").run();
}
function json(obj,status=200){return new Response(JSON.stringify(obj),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}})}
async function handleApi(request,env){
  
  const url=new URL(request.url);
  const action=url.searchParams.get("action")||"health";
  try{
    if(!env.DB) return json({ok:false,error:"DB binding missing"},500);
    if(!env.IMAGES) return json({ok:false,error:"IMAGES binding missing"},500);
    await ensure(env);
    if(action==="health"){
      const row=await env.DB.prepare("SELECT COUNT(*) AS c FROM site_data").first();
      return json({ok:true,d1:true,r2:true,records:row.c,message:"D1 + R2 connected"});
    }
    if(action==="get"){
      const row=await env.DB.prepare("SELECT json,updated_at FROM site_data WHERE id=1").first();
      return json({ok:true,data:row?JSON.parse(row.json):null,updated_at:row?row.updated_at:null});
    }
    if(action==="save"&&request.method==="POST"){
      const body=await request.json();
      if(!body||typeof body!=="object") return json({ok:false,error:"Invalid data"},400);
      await env.DB.prepare("INSERT INTO site_data(id,json,updated_at) VALUES(1,?,datetime('now')) ON CONFLICT(id) DO UPDATE SET json=excluded.json,updated_at=excluded.updated_at").bind(JSON.stringify(body)).run();
      return json({ok:true,saved:true});
    }
    if(action==="upload"&&request.method==="POST"){
      const form=await request.formData();
      const file=form.get("file");
      if(!file||typeof file==="string") return json({ok:false,error:"No file"},400);
      const ext=(file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"");
      const key=Date.now()+"-"+Math.random().toString(36).slice(2,8)+"."+ext;
      await env.IMAGES.put(key,file.stream(),{httpMetadata:{contentType:file.type||"application/octet-stream"}});
      return json({ok:true,key,url:"/api?action=image&key="+encodeURIComponent(key)});
    }
    if(action==="image"){
      const key=url.searchParams.get("key");
      if(!key) return json({ok:false,error:"No key"},400);
      const obj=await env.IMAGES.get(key);
      if(!obj) return new Response("Not found",{status:404});
      const h=new Headers(); obj.writeHttpMetadata(h); h.set("Cache-Control","public, max-age=31536000, immutable");
      return new Response(obj.body,{headers:h});
    }
    return json({ok:false,error:"Unknown action"},400);
  }catch(e){return json({ok:false,error:String(e&&e.message||e)},500)}
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      return handleApi(request, env);
    }
    return env.ASSETS.fetch(request);
  }
};
