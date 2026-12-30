"use client";
import {useEffect,useRef,useState} from "react";
import {appendPart,initialStream} from "@/lib/v2-feed";
import type {SocialPost} from "@/lib/types";

const empty=initialStream();
export function usePublicationStream(section:"notes"|"scope",language:string,editing:boolean,seed:SocialPost[]){
  const lang=language.split("-")[0];
  const enabled=process.env.NEXT_PUBLIC_V2_FEEDS==="1"&&!editing&&/^(en|fr|pl|es)$/.test(lang);
  const end=useRef<HTMLDivElement>(null);
  const key=section+"/"+lang;
  const [result,setResult]=useState(()=>({key,stream:initialStream()}));
  const ids=seed.map(x=>x.id).join(",");
  useEffect(()=>{
    if(!enabled)return;
    const controller=new AbortController();
    const existing=new Set(ids.split(","));
    let stream=initialStream(),loading=false,observer:IntersectionObserver|undefined,restarts=0;
    async function load(){
      if(loading||stream.next===null||controller.signal.aborted)return;
      loading=true;
      observer?.disconnect();
      try{
        const r=await fetch("/api/publications/"+lang+"/feed/"+section+"/"+stream.next,{signal:controller.signal,cache:"no-store",credentials:"omit",redirect:"error"});
        if(!r.ok)throw Error("Feed unavailable");
        stream=appendPart(stream,await r.json(),section,lang,existing);
        if(controller.signal.aborted)return;
        setResult({key,stream});
        if(stream.next!==null&&end.current){
          if(!stream.generation&&++restarts>1)return;
          if(!stream.generation||!observer)queueMicrotask(load);
          else observer.observe(end.current);
        }
      }catch{
        if(!controller.signal.aborted)setResult({key,stream:initialStream()});
      }finally{loading=false}
    }
    if("IntersectionObserver" in window)observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting))void load();
    },{rootMargin:"800px 0px"});
    void load();
    return ()=>{controller.abort();observer?.disconnect()};
  },[key,section,lang,enabled,ids]);
  return {...(enabled&&result.key===key?result.stream:empty),end,enabled};
}
