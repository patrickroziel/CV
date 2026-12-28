import { digest, modules, restore } from "../../../scripts/modular-v2";
import { isDeepStrictEqual } from "node:util";
import type { PortfolioData } from "@/lib/types";

type Manifest={revision:number; entries:Record<string,string>};
type Store={
  current:()=>Promise<{value:Manifest;etag:string}|null>;
  create:(id:string,value:unknown)=>Promise<void>;
  activate:(value:Manifest,etag:string|null)=>Promise<void>;
};

// Private, encrypted shadow only. No public pointer, no invalidation of unrelated modules.
export async function publishShadow(store:Store,data:PortfolioData,revision:number) {
  if(!Number.isSafeInteger(revision)||revision<1)throw Error("Invalid revision");
  const previous=await store.current();
  if(previous && previous.value.revision>=revision)return [];
  const normalized=JSON.parse(JSON.stringify(data));
  const parts=modules(normalized);
  if(!isDeepStrictEqual(restore(parts),normalized))throw Error("Shadow parity failure");
  // Encrypted dependency map only. Never grant access solely on this index.
  const refs=new Map<string,Set<string>>();
  for(const [name,json] of parts){
    if(name==="order"||name.endsWith("/index")||(name.startsWith("lights/")&&name!=="lights/own"))continue;
    for(const [path] of json.matchAll(/\/api\/editorial\/assets\/[0-9a-f-]{36}\/[\w.-]{1,160}/g)){
      const users=refs.get(path)??new Set<string>();
      users.add(name);
      refs.set(path,users);
    }
  }
  parts.set("media/dependencies",JSON.stringify(Object.fromEntries([...refs].sort(([a],[b])=>a.localeCompare(b)).map(([path,users])=>[path,[...users].sort()]))));
  const entries:Record<string,string>={};
  const pending=new Map<string,string>();
  const changed:string[]=[];
  const old=previous?.value.entries??{};
  for(const [key,value] of parts){
    const hash=digest(value);
    entries[key]=hash;
    if(hash!==old[key]){changed.push(key);pending.set(hash,value)}
  }
  for(const key of Object.keys(old))if(!Object.hasOwn(entries,key))changed.push(key);
  const queue=[...pending];
  async function write(){
    for(let pair=queue.pop();pair;pair=queue.pop())await store.create("object-"+pair[0],pair[1]);
  }
  await Promise.all([write(),write(),write(),write()]);
  const next={revision,entries};
  await store.create("manifest-"+digest(JSON.stringify(next)),next);
  await store.activate(next,previous?.etag??null);
  return changed;
}
