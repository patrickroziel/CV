// Input must already be publicPortfolio output. Shadow bucket only.
const prefix = "patrick-roziel/sandbox/modular-v1/";
const languages = ["fr","en","pl","es"];
const localized = (v,l) => typeof v === "string" ? (l==="fr"?v:undefined) : v?.[l];
const allowed = x => x && x.visible !== false && !x.contentHidden && !x.draft && !x.private && (!x.status || x.status==="published");

export function project(data) {
  const files = new Map(), media = [];
  function add(source,id,item,urls,links={}) {
    if (!allowed(item)) return;
    for (const [type,url] of urls) {
      if (typeof url !== "string" || !url.startsWith("https://media.patrickroziel.com/patrick-roziel/")) continue;
      const parsed = new URL(url);
      if (parsed.search || !parsed.pathname.startsWith("/patrick-roziel/")) continue;
      media.push({id:[source,id,url].join("|"),source,originId:id,url,type,links,date:item.date,visible:true});
    }
  }
  for (const [universe,section] of [["notes","notes"],["air","scope"]]) {
    const index = [];
    for (const p of data.socialPosts) {
      if (p.universe!==universe || !allowed(p) || p.visible!==true || !p.id) continue;
      const links = {}, editions = {};
      for (const l of languages) {
        const body = localized(p.description,l);
        if (typeof body !== "string" || !body.trim()) continue;
        const title = localized(p.title,l), subtitle = localized(p.subtitle,l);
        const slug = p.seo?.["slug"+l[0].toUpperCase()+l.slice(1)];
        if (slug) links[l]=(l==="en"?"":"/"+l)+"/"+section+"/"+slug;
        const key = section+"/"+p.id+"/"+l;
        if (files.has(key)) throw Error("Duplicate edition");
        files.set(key,{id:p.id,lang:l,title,subtitle,body,notes:p.explanatoryNotes?.[l],slug});
        editions[l]={key,title,subtitle};
      }
      if (!Object.keys(editions).length) continue;
      index.push({id:p.id,editions,links,category:p.category,date:p.date,pinned:p.pinned,order:p.order,chapterOrder:p.chapterOrder});
      if(p.coverSource!=="wip") add(section,p.id,p,[["image",p.bookCoverUrl],["video",p.coverVideoUrl]],links);
      for(const m of p.inlineMedia||[]) if(["image","video"].includes(m.type)) add(section,p.id,m,[[m.type,m.url]],links);
    }
    files.set(section+"/index",index);
  }
  for(const item of [...data.projects,...data.featureVideos,data.mainShowreel])
    if(allowed(item)) add("work",item.id||"showreel",item,[["video",item.videoUrl],["image",item.image]]);
  for(const n of data.lightNotes) if(n.visible===true) add("lights",n.id,n,[[n.kind,n.url]]);
  const unique=[...new Map(media.map(m=>[m.id,m])).values()];
  for(let i=0;i<unique.length;i+=24) files.set("lights/"+i/24,unique.slice(i,i+24));
  files.set("lights/index",{count:unique.length,pages:Math.ceil(unique.length/24)});
  return files;
}

async function immutable(bucket,value,previous) {
  const json=JSON.stringify(value);
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(json));
  const key=prefix+Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
  if(key!==previous) await bucket.put(key,json,{onlyIf:{etagDoesNotMatch:"*"}});
  return key;
}

export async function publish(bucket,data,revision) {
  if(!Number.isSafeInteger(revision)||revision<0) throw Error("Invalid revision");
  const current=await bucket.get(prefix+"current");
  const old=await current?.json();
  if(old && revision<=old.revision) throw Error("Stale revision");
  const entries={};
  for(const [name,value] of project(data))
    entries[name]=await immutable(bucket,value,old?.entries[name]);
  const manifest={schema:1,revision,entries};
  const version=await immutable(bucket,manifest);
  const result=await bucket.put(prefix+"current",JSON.stringify({...manifest,version}),{
    onlyIf:current?{etagMatches:current.etag}:{etagDoesNotMatch:"*"}
  });
  if(!result) throw Error("Concurrent publish");
  return version;
}

export async function read(bucket,name) {
  const manifest=await (await bucket.get(prefix+"current"))?.json();
  const key=manifest?.entries[name];
  if(typeof key!=="string"||!key.startsWith(prefix))return null;
  const obj=await bucket.get(key);
  if(!obj)throw Error("Missing projection");
  return obj.json();
}
