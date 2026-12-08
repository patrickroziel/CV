"use client";
import {useEditionLanguage} from "./EditionLink";
import phrases from "@/i18n/interface-en.json";
export function englishLabel<T>(value:T):T {
  if(typeof value !== "string")return value;
  const key=value.trim();
  if(!Object.hasOwn(phrases,key))return value;
  return value.replace(key,(phrases as Record<string,string>)[key]) as T;
}
export function useEditionCopy(){
  return useEditionLanguage()==="en-US"?englishLabel:original;
}
function original<T>(value:T):T { return value; }
