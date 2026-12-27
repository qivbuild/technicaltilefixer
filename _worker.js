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
      const db=await getOrSeed(env);
      return json({ok:true,data:db});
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



function seedData(){
 const now=new Date().toISOString();
 const rec=(id,value)=>({id,value});
 return {
  settings:[rec("main",{companyName:"Technical Tile Fixer",tagline:"Tile Marble Granite Installation",businessType:"Tile Marble Granite Fixing",city:"Lahore",phone:"03430107773",whatsapp:"03430107773",email:"",facebook:"",address:"DHA Phase 8, Lahore, Pakistan",genKeywords:"tile fixer lahore, floor tile fixing, wall tile fixing, marble fixing, granite installation, front elevation tile",subdomain:"technicaltilefixer.pages.dev",customDomain:"",footerAbout:"Professional floor, wall and front elevation tile fixing with clean finishing.",copyright:"\u00a9 2026 Technical Tile Fixer. All rights reserved.",menuItems:[{label:"Home",link:"/"},{label:"Services",link:"/services"},{label:"About",link:"/about"},{label:"Blog",link:"/blog"},{label:"Contact",link:"/contact"}],theme:"navy",updatedAt:now})],
  pages:[
   rec("home",{title:"Home",slug:"home",status:"Published",heroTitle:"Tile Marble Granite Installation in Lahore",heroSub:"Professional floor, wall and front elevation tile fixing with clean finishing.",content:"We provide professional tile, marble and granite installation in Lahore.\n\nFloor tile fixing, wall tile fixing and front elevation tile work with clean finishing and proper leveling.",metaTitle:"Tile Marble Granite Installation in Lahore | Technical Tile Fixer",metaDesc:"Professional floor, wall and front elevation tile fixing in Lahore with clean finishing.",updatedAt:now}),
   rec("services",{title:"Services",slug:"services",status:"Published",heroTitle:"Our Services",heroSub:"Tile, marble and granite fixing services in Lahore.",content:"Floor Tile Fixing\n\nWall Tile Fixing\n\nFront Elevation Tile Fixing\n\nMarble Installation\n\nGranite Installation\n\nBathroom and Kitchen Tile Work",metaTitle:"Tile Fixing Services in Lahore | Technical Tile Fixer",metaDesc:"Floor, wall, front elevation tile, marble and granite fixing services in Lahore.",updatedAt:now}),
   rec("about",{title:"About",slug:"about",status:"Published",heroTitle:"About Technical Tile Fixer",heroSub:"",content:"Technical Tile Fixer provides tile, marble and granite installation services in Lahore with clean finishing, proper leveling and professional workmanship.",metaTitle:"About | Technical Tile Fixer",metaDesc:"About Technical Tile Fixer, tile marble granite installation in Lahore.",updatedAt:now}),
   rec("contact",{title:"Contact",slug:"contact",status:"Published",heroTitle:"Contact Us",heroSub:"Call or WhatsApp for tile fixing work in Lahore.",content:"Phone: 03430107773\n\nWhatsApp: 03430107773\n\nAddress: DHA Phase 8, Lahore, Pakistan",metaTitle:"Contact | Technical Tile Fixer",metaDesc:"Contact Technical Tile Fixer in Lahore for tile, marble and granite fixing.",updatedAt:now})
  ],
  posts:[]
 };
}
async function getOrSeed(env){
 await ensure(env);
 const row=await env.DB.prepare("SELECT json FROM site_data WHERE id=1").first();
 let db=row?JSON.parse(row.json):null;
 const set0=db&&db.settings&&db.settings.length?(db.settings[db.settings.length-1].value||db.settings[db.settings.length-1]):{};const empty=!db||(!set0.companyName&&!((db.pages||[]).length));
 if(empty){db=seedData();await env.DB.prepare("INSERT INTO site_data(id,json,updated_at) VALUES(1,?,datetime('now')) ON CONFLICT(id) DO UPDATE SET json=excluded.json,updated_at=excluded.updated_at").bind(JSON.stringify(db)).run();}
 return db;
}

function esc(s){return String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function paras(s){return String(s||"").split(/\n{2,}/).map(p=>"<p>"+esc(p).replace(/\n/g,"<br>")+"</p>").join("")}
async function siteData(env){return getOrSeed(env)}
function vals(db,k){return (db[k]||[]).map(r=>r.value||r)}
async function publicSite(request,env,url){
 const db=await siteData(env),settings=vals(db,"settings").slice(-1)[0]||{},pages=vals(db,"pages").filter(p=>p.status!=="Draft"),posts=vals(db,"posts").filter(p=>p.status!=="Draft");
 const name=settings.companyName||"Technical Tile Fixer",tag=settings.tagline||"Tile Marble Granite Installation",phone=settings.phone||"",wa=(settings.whatsapp||phone).replace(/\D/g,"").replace(/^0/,"92");
 const path=url.pathname.replace(/^\/|\/$/g,"");
 let item=null,isBlog=false;
 if(path==="blog")isBlog=true;
 else if(path.startsWith("blog/"))item=posts.find(p=>p.slug===path.slice(5));
 else if(path)item=pages.find(p=>p.slug===path)||posts.find(p=>p.slug===path);
 else item=pages.find(p=>!p.slug||p.slug==="home");
 if(path&&!item&&!isBlog)return new Response("Page not found",{status:404});
 const title=item?(item.metaTitle||item.title+" | "+name):name+" | "+tag;
 const desc=item?(item.metaDesc||""):(settings.footerAbout||tag);
 const menu=(settings.menuItems&&settings.menuItems.length?settings.menuItems:[{label:"Home",link:"/"},{label:"Services",link:"/services"},{label:"About",link:"/about"},{label:"Blog",link:"/blog"},{label:"Contact",link:"/contact"}]);
 let body="";
 if(isBlog){body="<h1>Blog</h1>"+(posts.length?posts.map(p=>`<article class="card"><h2><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></h2>${paras(p.excerpt||p.metaDesc||"")}</article>`).join(""):"<p>No blog posts yet.</p>")}
 else if(item){body=`<h1>${esc(item.heroTitle||item.title)}</h1>`+(item.heroSub?`<p class="sub">${esc(item.heroSub)}</p>`:"")+paras(item.content||item.body||"")+(item.rateText?`<div class="card">${paras(item.rateText)}</div>`:"");
   if(!path&&posts.length)body+="<h2>Latest Blog Posts</h2>"+posts.slice(0,6).map(p=>`<article class="card"><h3><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></h3>${paras(p.excerpt||p.metaDesc||"")}</article>`).join("");}
 else{body=`<h1>${esc(tag)} in ${esc(settings.city||"Lahore")}</h1><p class="sub">${esc(settings.footerAbout||"Professional floor, wall and front elevation tile fixing with clean finishing.")}</p>`+(settings.genKeywords?`<div class="card"><h2>Our Services</h2><p>${esc(settings.genKeywords)}</p></div>`:"")}
 const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}">${settings.gscMeta?`<meta name="google-site-verification" content="${esc(settings.gscMeta)}">`:""}${settings.fbMeta?`<meta name="facebook-domain-verification" content="${esc(settings.fbMeta)}">`:""}<style>body{margin:0;font-family:Arial,sans-serif;color:#16202b;background:#f6f7f9}header{background:#0a1e3c;color:#fff;padding:18px}header .name{font-size:26px;font-weight:800}nav{margin-top:14px;display:flex;gap:18px;flex-wrap:wrap}nav a{color:#fff;text-decoration:none;font-weight:700}.call{background:#ea580c;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:800;display:inline-block;margin-top:14px}main{max-width:900px;margin:auto;padding:28px 18px 50px;line-height:1.7}h1{font-size:38px;line-height:1.2}.sub{font-size:19px;color:#475569}.card{background:#fff;border-radius:16px;padding:20px;margin:18px 0;box-shadow:0 2px 10px #0001}footer{background:#0a1e3c;color:#fff;padding:28px 18px}footer a{color:#fff}.wa{position:fixed;right:16px;bottom:16px;background:#22c55e;color:#fff;padding:14px 20px;border-radius:999px;text-decoration:none;font-weight:800}</style></head><body><header><div class="name">${esc(name)}</div><div>${esc(tag)}</div>${phone?`<a class="call" href="tel:${esc(phone)}">Call Now</a>`:""}<nav>${menu.map(m=>`<a href="${esc(m.link||"/")}">${esc(m.label)}</a>`).join("")}</nav></header><main>${body}</main><footer><b>${esc(name)}</b>${paras(settings.footerAbout||"")}<p>${esc(settings.address||"")}<br>${esc(phone)}</p><p>${esc(settings.copyright||("© 2026 "+name+". All rights reserved."))}</p></footer>${wa?`<a class="wa" href="https://wa.me/${wa}">WhatsApp</a>`:""}</body></html>`;
 return new Response(html,{headers:{"Content-Type":"text/html;charset=utf-8","Cache-Control":"no-store"}});
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      return handleApi(request, env);
    }
    if (url.pathname === "/admin" || url.pathname === "/admin/") {
      return env.ASSETS.fetch(new Request(new URL("/", url), request));
    }
    if (url.pathname.includes(".")) return env.ASSETS.fetch(request);
    return publicSite(request, env, url);
  }
};
