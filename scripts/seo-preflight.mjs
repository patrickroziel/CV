// Offline preparation only. Generates a candidate from approved route inventory.
const origin="https://patrickroziel.com";
const allowed=/^\/(?:fr\/|pl\/|en\/|es\/)?(?:notes|scope|air|work|lights|g)(?:\/[\w%.-]+)*$/;
function canonical(path){
  if(typeof path!=="string"||(!["/","/fr","/en","/pl","/es"].includes(path)&&!allowed.test(path))||/%(?:2f|5c|25|00)|\.\./i.test(path))throw Error("Unexpected public route");
  const url=new URL(path,origin);
  if(url.origin!==origin||url.pathname!==path)throw Error("Noncanonical URL");
  return url.href;
}
export function candidate({routes,spanish=[],commit},expected){
  if(!expected||commit!==expected||!Array.isArray(routes)||routes.length===0)throw Error("Release mismatch");
  const urls=new Set(routes.map(canonical));
  if(urls.size!==routes.length)throw Error("Duplicate URLs");
  for(const entry of spanish){
    const target=canonical(entry.path);
    if(!urls.has(target)||!entry.title?.trim())throw Error("Unverified Spanish route");
    urls.add(target+"?lang=es");
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+[...urls].sort().map(url=>"<url><loc>"+url+"</loc></url>").join("\n")+"\n</urlset>\n";
}
export function readiness(robots,headers){
  const blocks=[];
  if(/^\s*Disallow:\s*\/\s*(?:#.*)?$/mi.test(robots))blocks.push("robots");
  if(/\b(noindex|none)\b/i.test(headers.get("x-robots-tag")||""))blocks.push("noindex");
  if(headers.get("x-site-mode")==="read-only")blocks.push("read-only");
  return blocks;
}
