const root="patrick-roziel/sandbox/projection-v2/";
const revision="b4cf53e9290f6b236a74762ba3812ac02e57d2d8fff892c2e0a25db3a9d5f50e";
export default {
 async fetch(req,env){
   const deny=()=>new Response(null,{status:404});
   if(req.method!=="GET"||!env.KEY||req.headers.get("Authorization")!=="Bearer "+env.KEY)return deny();
   const id=new URL(req.url).pathname.slice(1);
   if(id!=="manifest-"+revision&&!/^[0-9a-f]{64}$/.test(id))return deny();
   const item=await env.SHADOW.get(root+id);
   if(!item)return deny();
   return new Response(item.body,{headers:{"Content-Type":"application/octet-stream","Cache-Control":"private, no-store","X-Robots-Tag":"noindex"}});
 }
};