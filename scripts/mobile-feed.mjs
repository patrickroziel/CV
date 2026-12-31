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
    // Sample layout and hit-testing before the alert changes compositor state.
    // No article text or URL leaves the device.
    let last=0;
    document.addEventListener("touchstart",ev=>{
      if(ev.touches.length!==2||Date.now()-last<2000)return;
      last=Date.now();
      const report=[];
      for(const [label,sel] of [["Cartes","article"],["Titres","article .entry-title"],["Liens","article a[href]"],["Images liées","main a[href] img"],["Tags",".air-tag-track button"],["Menu",".editorial-universe-switch a"]]){
        const nodes=[...document.querySelectorAll(sel)];
        let screen=0,hit=0;
        for(const n of nodes){
          const r=n.getBoundingClientRect();
          const x=(Math.max(0,r.left)+Math.min(innerWidth,r.right))/2;
          const y=(Math.max(0,r.top)+Math.min(innerHeight,r.bottom))/2;
          if(!r.width||!r.height||x<0||x>=innerWidth||y<0||y>=innerHeight)continue;
          if(!n.checkVisibility?.({opacityProperty:true,visibilityProperty:true})&&n.checkVisibility)continue;
          screen++;
          if(document.elementsFromPoint(x,y).some(e=>n===e||n.contains(e)))hit++;
        }
        report.push(label+" "+nodes.length+"/"+screen+"/"+hit);
      }
      const result="DOM / à l’écran / détectés au point central\n"+report.join("\n")+"\nPosition "+Math.round(scrollY);
      const show=()=>{clearTimeout(timer);if(!moved)alert(result)};
      let moved=false;
      const cancel=()=>{moved=true};
      const cleanup=()=>{window.removeEventListener("touchmove",cancel);window.removeEventListener("touchend",end)};
      const end=()=>{cleanup();setTimeout(show,50)};
      const timer=setTimeout(cleanup,500);
      window.addEventListener("touchmove",cancel,{passive:true});
      window.addEventListener("touchend",end,{once:true});
    },{passive:true,capture:true});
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
