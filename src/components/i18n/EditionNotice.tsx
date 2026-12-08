export function EditionNotice({path,locale}:{path:string;locale:"en"|"fr"}){
  if(locale!=="en")return null;
  return <div className="mx-auto mb-2 max-w-3xl px-4 text-[11px] leading-5 text-zinc-300"><a href={"/fr"+path} hrefLang="fr" className="underline underline-offset-4">Read the French original</a></div>;
}
