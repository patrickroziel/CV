// Frozen reader bridge. Keep the original React tree, CSS and native links.
// No content-visibility, detached images, placeholders or scroll polling.
export function mobileFeed(){
  const hubs=/^\/(?:fr\/)?(?:notes|scope|lights|work)$/;
  // Do not cancel native link activation. Catch before React and Next.
  window.addEventListener("click",event=>{
    const a=event.target.closest?.("a[href]");
    if(!a||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey||
       a.origin!==location.origin||a.target||a.hasAttribute("download"))return;
    if(hubs.test(a.pathname)&&location.pathname!==a.pathname)event.stopImmediatePropagation();
  },true);
  if(!/\/(notes|scope)$/.test(location.pathname)||!window.IntersectionObserver)return;
  const start=()=>{
    const root=document.querySelector(".notes-feed-layout,.scope-feed-layout");
    if(!root)return;
    const mobile=matchMedia("(max-width: 1024px) and (hover: none)");
    const cards=new Set();
    const io=new IntersectionObserver(rows=>{
      for(const row of rows)if(cards.has(row.target))
        row.target.toggleAttribute("data-distant",!row.isIntersecting);
    },{rootMargin:"800px 0px"});
    // Staging only. No URLs, page text or remote collection.
    const host=document.createElement("div");
    host.style.cssText="position:fixed;right:6px;top:calc(58px + env(safe-area-inset-top));z-index:2147483647";
    const shadow=host.attachShadow({mode:"open"});
    shadow.innerHTML='<style>button{float:right;background:#fff;color:#082338;border:2px solid #00647a;border-radius:20px;padding:10px;font: bold 14px system-ui}pre{clear:both;width:min(90vw,390px);max-height:58vh;overflow:auto;white-space:pre-wrap;background:#fff;color:#111;padding:8px;font:13px/1.35 monospace}</style><button type="button" aria-expanded="false">Diagnostic</button><pre hidden></pre>';
    document.body.append(host);
    const button=shadow.querySelector("button"),panel=shadow.querySelector("pre");
    const log=[],key="pr.scroll.1725";
    let last=-1000,timer,errors=0,removed=0;
    window.addEventListener("error",()=>errors++);
    window.addEventListener("unhandledrejection",()=>errors++);
    new MutationObserver(ms=>{
      for(const m of ms)for(const n of m.removedNodes)if(n.nodeType===1)
        removed+=Number(n.matches("article"))+n.querySelectorAll("article").length;
    }).observe(root,{childList:true,subtree:true});
    const save=()=>{try{sessionStorage.setItem(key,log.join("\n\n"))}catch{}};
    function sample(tag){
      if(!panel.hidden)return;
      last=performance.now();
      const list=[...root.querySelectorAll("article")];
      const lines=[tag+" "+Math.round(last)+"ms y="+Math.round(scrollY)+" DOM="+list.length+" retirés="+removed+" erreurs="+errors];
      for(const [i,n] of list.entries()){
        const b=n.getBoundingClientRect();
        if(b.bottom<45||b.top>innerHeight-35)continue;
        const t=n.querySelector(".entry-title"),img=n.querySelector("img");
        const y=(Math.max(45,b.top)+Math.min(innerHeight-35,b.bottom))/2;
        const hit=document.elementsFromPoint(innerWidth/2,y).some(x=>n.contains(x));
        const visible=t&&(t.checkVisibility?t.checkVisibility({opacityProperty:true,visibilityProperty:true}):t.getClientRects().length);
        lines.push("#"+(i+1)+" titre="+(!t?"absent":visible?"présent":"masqué")+" liens="+n.querySelectorAll("a[href]").length+
          " image="+(!img?"–":!img.complete?"attente":img.naturalWidth||"échec")+" point="+Number(hit)+" loin="+Number(n.hasAttribute("data-distant")));
      }
      lines.push("Menu "+document.querySelectorAll(".editorial-universe-switch a").length+" · tags "+root.querySelectorAll(".air-tag-track button").length+" · catégories "+root.querySelectorAll(".notes-mobile-categories button").length);
      log.unshift(lines.join("\n"));log.length=Math.min(24,log.length);
    }
    button.onclick=()=>{
      if(panel.hidden){
        sample("Clic");save();panel.textContent=log.join("\n\n");panel.hidden=false;panel.scrollTop=0;
      }else panel.hidden=true;
      button.textContent=panel.hidden?"Diagnostic":"Fermer";
      button.setAttribute("aria-expanded",String(!panel.hidden));
    };
    addEventListener("scroll",()=>{
      if(performance.now()-last>=350)sample("Défilement");
      clearTimeout(timer);
      timer=setTimeout(()=>{sample("Arrêt");save()},220);
    },{passive:true});
    addEventListener("pagehide",save);
    sample("Ouverture");
    let resume;
    window.addEventListener("scroll",()=>{
      document.documentElement.setAttribute("data-feed-scroll","");
      clearTimeout(resume);
      resume=setTimeout(()=>document.documentElement.removeAttribute("data-feed-scroll"),240);
    },{passive:true});
    const sync=()=>{
      for(const n of cards)if(!mobile.matches||!root.contains(n)){
        io.unobserve(n);cards.delete(n);n.removeAttribute("data-distant");
      }
      if(!mobile.matches)return;
      for(const n of root.querySelectorAll("article"))if(!cards.has(n)){
        cards.add(n);io.observe(n);
      }
    };
    const changes=new MutationObserver(rows=>{
      if(rows.some(m=>[...m.addedNodes,...m.removedNodes].some(n=>n.nodeType===1&&
        (n.matches("article,.air-tag-track")||n.querySelector("article,.air-tag-track")))))sync();
    });
    changes.observe(root,{childList:true,subtree:true});
    mobile.addEventListener("change",sync);
    sync();
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});
  else start();
}
export const style=`<style>
@media(max-width:1024px) and (hover:none){
 html[data-feed-scroll] body>div.fixed :is(.wallpaper-kenburns,.air-wallpaper-breathe,.orb-drift,.orb-drift-slow,.air-cloud){animation-play-state:paused!important}
 html body main :is(.notes-feed-layout,.scope-feed-layout) :is(.glass-card,.air-surface){
    -webkit-backdrop-filter:none!important;backdrop-filter:none!important;
    position:relative;isolation:isolate
 }
 html body main :is(.notes-feed-layout,.scope-feed-layout) .glass-card:before,
 html body main .scope-feed-layout .air-surface:before{
    content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:-1;
    -webkit-backdrop-filter:blur(var(--glass-blur)) saturate(var(--glass-saturate));
    backdrop-filter:blur(var(--glass-blur)) saturate(var(--glass-saturate))
 }
 html body main .scope-feed-layout .air-surface:before{
    -webkit-backdrop-filter:blur(18px) saturate(145%);backdrop-filter:blur(18px) saturate(145%)
 }
 html body main article[data-distant] .glass-card:before,html body main article.air-surface[data-distant]:before,
 html body main article[data-distant],html body main article[data-distant] *{
   -webkit-backdrop-filter:none!important;backdrop-filter:none!important;
   transition:none!important;animation-play-state:paused!important;will-change:auto!important
 }
 html body main article:not([data-distant]) .glass-card{transition-property:border-color,box-shadow,background-color!important}
}
</style>`;
