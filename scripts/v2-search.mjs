// Append the V2 handler to the existing, compiled module. Retain the original
// search when the expected exports are missing. Never cache a dynamic index.
function install(){
 const frozen=new Map();
 let previous;
 self.onmessage=async({data:{key,query,filter,language}})=>{
   previous?.abort();
   const controller=previous=new AbortController();
   const lang=language.split("-")[0];
   const fallback=lang==="fr"?"fr":"en";
   if(!["fr","pl","es","en"].includes(lang))return self.postMessage({key,error:true,results:[],partial:true});
   const index=async(url,options)=>{
     const response=await fetch(url,options);
     if(!response.ok)throw Error();
     const rows=await response.json();
     if(!Array.isArray(rows))throw Error();
     return rows;
   };
   if(!frozen.has(fallback))frozen.set(fallback,index("/search-"+fallback+".json").catch(()=>{
     frozen.delete(fallback);return null;
   }));
   const [base,live]=await Promise.all([frozen.get(fallback),index("/api/publications/"+lang+"/search",{
     credentials:"omit",cache:"no-store",redirect:"error",signal:controller.signal
   }).catch(()=>null)]);
   if(controller.signal.aborted)return;
   try{
     const updated=new Set((live||[]).map(r=>r.href));
     const results=rankSearch([...(base||[]).filter(r=>!updated.has(r.href)),...(live||[])],query,filter);
     self.postMessage({key,results,error:!base&&!live,partial:!live||!base||lang!==fallback});
   }catch{self.postMessage({key,error:true,partial:true,results:[]})}
 };
}
export async function searchModule(response){
 if(response.status!==200||!/(java|ecma)script/i.test(response.headers.get("content-type")||""))return response;
 const code=await response.text();
 const h=new Headers(response.headers);
 for(const key of ["content-length","content-encoding","etag","last-modified"])h.delete(key);
 h.set("cache-control","private, no-store");
 const patch=code.includes("export function rankSearch")?"\n;("+install.toString()+")();":"";
 return new Response(code+patch,{headers:h});
}
