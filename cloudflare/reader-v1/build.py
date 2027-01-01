"""Generate isolated Worker candidates from unpacked Cloudflare backups."""
from pathlib import Path
import sys,shutil
src,out=map(Path,sys.argv[1:])
out.mkdir(exist_ok=False)
for worker in ['owner','continuity']:
 shutil.copytree(src/worker,out/worker)
 shutil.copy(Path(__file__).with_name('model.mjs'),out/worker)
def patch(file,*pairs):
 p=out/(file+'.mjs')
 s=p.read_text()
 for a,b in pairs:
  if s.count(a)!=1: raise ValueError((file,a))
  s=s.replace(a,b)
 p.write_text(s)
patch('continuity/original-reader',
 ('import {seed}', 'import {project} from "./model.mjs";\nimport {seed}'),
 ('let display=row.readerBody??body;', 'let display=project(row,row.readerBody??body);'),
 ('subtitle:fields(row.subtitle||""),','subtitle:fields(scope?"":row.subtitle||""),...(scope?{articleSubtitle:fields(row.subtitle||"")}:{}),'),
 ('scope&&row.cover?', '(scope||row.section==="notes")&&row.cover?'))
patch('owner/rich',
 ('export function renderRich','import {sections} from "./model.mjs";\nexport function renderRich'),
 ('function readerFields(){','function readerFields(useModel=true){'),
 ('const readerBody=markup(working?.body??edition.description,true,true);','const readerBody=(useModel?sections:x=>x)(markup(working?.body??edition.description,true,true));'),
 ('...(m.type==="text"?{body:', '''...(useModel&&m.type==="carousel"?{title:localized(m.title,lang),items:m.items.map(item=>{
       const url=target(item.url,true);
       if(!url||!["image","video"].includes(item.type))throw Error("Invalid carousel item");
       return {type:item.type,url,caption:localized(item.caption,lang)};
     })}:{}),
     ...(m.type==="text"?{...(useModel?{title:localized(m.title,lang)||localized(m.caption,lang),...(m.format==="rich"?{format:"rich"}:{})}:{}),body:'''))
patch('owner/workspace',
 ('(!releasing||prior?.reader)', '(!releasing||(prior?.reader&&(doc.section==="lights"||prior?.layout===1)))'),
 ('reader:releasing,rich:true','reader:releasing,...(doc.section==="lights"?{}:{layout:1}),rich:true'),
 ('...(releasing?result.readerFields():{})','...(releasing?result.readerFields(doc.section!=="lights"):{})'),
 ('const fragment={title:esc(data.title),html:result.html', '''if(releasing&&["notes","scope"].includes(doc.section)){
           const structure=html=>JSON.stringify(html.match(/<h[23]\\b/gi)?.map(t=>t.toLowerCase())||[]);
           if(structure(data.body)!==structure(french.body))fail("section_structure_changed",409);
           for(const m of french.inlineMedia||[]){
             const t=data.inlineMedia?.find(x=>x.id===m.id);
             if(!t||t.format!==m.format||(m.title&&!t.title?.trim()))fail("media_structure_changed",409);
           }
           const view=result.readerFields();
           if((view.readerBody.match(/<h2 class="air-part-title">/g)||[]).length!==(data.body.match(/<h2\\b/gi)||[]).length)fail("layout_incomplete",409);
         }
         const fragment={title:esc(data.title),html:result.html'''))
patch('owner/index',('instructions:"','instructions:"Notes, Scope et Livre : titres H2 sémantiques, H3 secondaires. Le lecteur v1 applique automatiquement la présentation. Préserver les repères, cartes, notes et médias existants. Vérifier FR EN PL ES, URL localisées, métadonnées et cartes avant publication. '))
patch('owner/v2',('caption:string(1000),body:string(8000)','caption:string(1000),title:string(1000),format:{type:"string",enum:["rich"]},body:string(8000)'))
# Keep only the public reader's known card classes in the display copy.
patch('owner/rich',
 ('function markup(raw,markers,refsOnly=false)', 'function markup(raw,markers,refsOnly=false,layout=false)'),
 ('markup(working?.body??edition.description,true,true)','markup(working?.body??edition.description,true,true,useModel)'),
 ('parts.push("<"+name+">");','''const klass=layout&&["blockquote","span"].includes(name)?(attr(token,"class")||"").split(/\\s+/).filter(c=>/^(?:ghost-link-card|rich-link-card(?:-(?:copy|eyebrow|host|category|title|desc|action))?)$/.test(c)).join(" "):"";
     parts.push("<"+name+(klass?' class="'+klass+'"':"")+">");'''))
patch('owner/workspace',
 ('import {renderRich}', 'import {semantic} from "./model.mjs";\nimport {renderRich}'),
 ('const result=renderEdition(data,language);','''const articleModel=["scope","notes"].includes(doc.section);
         const result=renderEdition(articleModel?{...data,body:semantic(data.body)}:data,language);'''),
 ('structure(data.body)!==structure(french.body)','structure(semantic(data.body))!==structure(semantic(french.body))'),
 ('(data.body.match(/<h2','(semantic(data.body).match(/<h2'))
patch('owner/index',('Notes, Scope et Livre : titres H2 sémantiques, H3 secondaires.', 'Pour toute création, modification et traduction depuis ChatGPT, réutiliser exclusivement les composants et styles historiques de Scope (AirArticle), Notes (EntryReader) et Livre (BookReader). Ne jamais exiger une nouvelle validation graphique. Convertir les intertitres explicites en H2 et les subdivisions en H3, y compris depuis Markdown ou texte brut. Respecter les paragraphes sans inventer de titres, de numéros, de styles ni de média.'))
