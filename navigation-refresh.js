(()=>{"use strict";
 const backdrop=document.getElementById("navMoreBackdrop");
 if(!backdrop)return;
 const openers=[...document.querySelectorAll("[data-nav-more]")];
 let previousFocus=null,previousOverflow="";
 const focusable=()=>[...backdrop.querySelectorAll('button:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])')].filter(el=>!el.hidden);
 const close=()=>{
  if(backdrop.hidden)return;
  backdrop.hidden=true;
  document.body.style.overflow=previousOverflow;
  openers.forEach(b=>b.setAttribute("aria-expanded","false"));
  if(previousFocus&&previousFocus.isConnected)previousFocus.focus();
 };
 const open=()=>{
  previousFocus=document.activeElement;
  previousOverflow=document.body.style.overflow;
  document.body.style.overflow="hidden";
  backdrop.hidden=false;
  openers.forEach(b=>b.setAttribute("aria-expanded","true"));
  const first=focusable()[0];if(first)first.focus();
 };
 openers.forEach(b=>b.addEventListener("click",()=>backdrop.hidden?open():close()));
 backdrop.addEventListener("click",e=>{if(e.target===backdrop||e.target.closest("[data-nav-more-close]"))close()});
 backdrop.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",close));
 backdrop.addEventListener("keydown",e=>{
  if(e.key==="Escape"){e.preventDefault();close();return}
  if(e.key!=="Tab")return;
  const items=focusable();if(!items.length){e.preventDefault();return}
  const first=items[0],last=items[items.length-1];
  if(e.shiftKey&&(document.activeElement===first||!backdrop.contains(document.activeElement))){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&(document.activeElement===last||!backdrop.contains(document.activeElement))){e.preventDefault();first.focus()}
 });
 document.addEventListener("click",e=>{if(e.target.closest("[data-tab]")&&!backdrop.hidden)close()});
 const extras=new Set(["pomo","calendar","plan","settings"]);
 const sync=()=>{const current=document.querySelector(".tab-view:not([hidden])")?.id?.replace("tab-","");openers.forEach(b=>b.classList.toggle("active",extras.has(current)))};
 const observer=new MutationObserver(sync);
 document.querySelectorAll(".tab-view").forEach(v=>observer.observe(v,{attributes:true,attributeFilter:["hidden"]}));
 sync();
})();