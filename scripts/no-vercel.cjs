// Simulate failure of Vercel origins in all child build processes.
const blocked=host=>/(^|\.)(patrickroziel\.com|vercel\.app|vercel\.com)$/i.test(String(host).split(":")[0])&&host!=="media.patrickroziel.com";
const original=globalThis.fetch;
globalThis.fetch=async (input,opts)=>{
 const host=new URL(input.url||input).hostname;
 if(blocked(host))throw Error("Origin offline during sandbox build");
 return original(input,opts);
};
const net=require("node:net");
const connect=net.Socket.prototype.connect;
net.Socket.prototype.connect=function(...args){
 const opts=Array.isArray(args[0])?args[0][0]:args[0];
 if(blocked(opts?.host||opts?.servername||args[1]))throw Error("Origin offline during sandbox build");
 return connect.apply(this,args);
};
