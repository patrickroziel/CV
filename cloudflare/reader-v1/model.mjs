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
