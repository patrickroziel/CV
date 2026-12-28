const cache=new Map();
self.onmessage=async({data:{key,query,filter,language}})=>{
  const lang=language==="fr"?"fr":"en";
  try{
    if(!cache.has(lang))cache.set(lang,fetch("/search-"+lang+".json").then(r=>{
      if(!r.ok)throw Error("Search index unavailable");
      return r.json();
    }));
    const results=rankSearch(await cache.get(lang),query,filter);
    self.postMessage({key,results,error:false,partial:language!=="fr"&&language!=="en-US"});
  }catch{
    cache.delete(lang);
    self.postMessage({key,results:[],error:true,partial:false});
  }
};
