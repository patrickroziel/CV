// An existing URL may only be replaced by its own source, at an exact revision.
export const chapterId="876e4e10-b8a7-4eaf-9d6c-3f9f0b20b36c";
export const chapterPaths=Object.freeze({
 fr:"/fr/notes/chapitre-2-comment-savoir-ce-que-lon-ne-sait-pas-encore",
 en:"/notes/chapter-2-how-can-we-know-what-we-dont-yet-know",
 pl:"/pl/notes/rozdzial-2-skad-wiedziec-to-czego-sie-jeszcze-nie-wie",
 es:"/es/notes/capitulo-2"
});
export function chapter(row){
 return row.id===chapterId&&row.section==="notes"&&row.historical===true&&
 Object.entries(chapterPaths).every(([l,p])=>row.alternates?.[l]===p);
}
export function pinned(env){
 return (env.PUBLICATION_HTML_READY||"").split(",").some(s=>s.startsWith(chapterId+"@")&&/^[1-9]\d*$/.test(s.split("@")[1])&&s.split("@").length===2);
}
