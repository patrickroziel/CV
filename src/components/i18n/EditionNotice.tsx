import type { EnglishPost } from "@/lib/editions/content";
export function EditionNotice({post,path,locale}:{post:EnglishPost;path:string;locale:"en"|"fr"}){
  if(locale!=="en"||!post.editionState)return null;
  const message = post.editionState==="pending"?"The English edition is in preparation.":post.editionState==="reviewed"?"English edition":"English translation, awaiting editorial review.";
  return <div className="mx-auto mb-2 flex max-w-3xl flex-wrap items-center gap-x-3 px-4 text-xs leading-5 text-zinc-300"><span>{message}</span><a href={"/fr"+path} hrefLang="fr" className="underline underline-offset-4">Read the French original</a></div>;
}
