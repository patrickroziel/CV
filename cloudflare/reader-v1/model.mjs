// Inputs are already sanitized by renderRich. Never use as an HTML sanitizer.
export function sections(html) {
  return html.replace(/<h2>/gi, '<h2 class="air-part-title">');
}
export function project(row, body) {
  if (!["notes","scope"].includes(row.section)) return body;
  const html = sections(body);
  const notes = new Set((row.readerNotes || []).map(x => x.id));
  const media = new Set((row.readerMedia || []).map(x => x.id));
  for (const [,kind,id] of html.matchAll(/\[\[(NOTE|MEDIA):([\w-]+)\]\]/g)) {
    if (!(kind === "NOTE" ? notes : media).has(id)) throw Error("Unresolved "+kind);
  }
  return html;
}

// Before renderRich only. Never infer headings from short paragraphs or bold type.
export function semantic(raw) {
  const s=String(raw??"").replace(/\r\n?/g,"\n");
  if (/<\/?(?:p|div|h[1-6]|ul|ol|table|blockquote|pre|figure|br)\b/i.test(s)) return s;
  if (!/^#{2,3}[ \t]+/m.test(s) && !s.includes("\n")) return s;
  const blocks=[], lines=[];
  function flush() {
    if(lines.length) blocks.push("<p>"+lines.splice(0).join("<br>")+"</p>");
  }
  for(const line of s.split("\n")){
    const match=/^(#{2,3})[ \t]+(.+)$/.exec(line);
    if(match){
      flush();
      const tag="h"+match[1].length;
      blocks.push("<"+tag+">"+match[2]+"</"+tag+">");
    } else if(!line.trim()) flush();
    else lines.push(line);
  }
  flush();
  return blocks.join("");
}
